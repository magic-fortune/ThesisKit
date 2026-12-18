const test = require('node:test')
const assert = require('node:assert/strict')
const { crc32 } = require('node:zlib')

require('../dist/zip.js')
require('../dist/sample.js')
require('../dist/word.js')
require('../dist/latex.js')
require('../dist/catalog.js')
const { makeZip, makeWord, makeLatex, CATALOG } = globalThis

// Read the ZIP32 directory and local records to catch bad offsets, sizes or UTF-8 flags.
async function checkPackage(files, type = 'application/zip') {
  const blob = makeZip(files, type)
  assert.equal(blob.type, type)
  const zip = Buffer.from(await blob.arrayBuffer())
  const end = zip.length - 22
  assert.equal(zip.readUInt32LE(end), 0x06054b50)
  assert.equal(zip.readUInt16LE(end + 10), Object.keys(files).length)
  let entry = zip.readUInt32LE(end + 16)
  assert.equal(entry + zip.readUInt32LE(end + 12), end)

  const remaining = new Set(Object.keys(files))
  while (entry < end) {
    assert.equal(zip.readUInt32LE(entry), 0x02014b50)
    const nameLen = zip.readUInt16LE(entry + 28)
    const name = zip.toString('utf8', entry + 46, entry + 46 + nameLen)
    assert.ok(remaining.delete(name), name)
    const local = zip.readUInt32LE(entry + 42)
    assert.equal(zip.readUInt32LE(local), 0x04034b50)
    assert.equal(zip.readUInt16LE(local + 6) & 0x800, 0x800)
    assert.equal(zip.readUInt16LE(local + 8), 0) // Stored, no compression.
    assert.deepEqual(zip.subarray(local + 4, local + 30), zip.subarray(entry + 6, entry + 32))
    assert.equal(zip.toString('utf8', local + 30, local + 30 + nameLen), name)
    const start = local + 30 + nameLen
    const data = zip.subarray(start, start + zip.readUInt32LE(entry + 20))
    assert.equal(data.length, zip.readUInt32LE(entry + 24))
    assert.deepEqual(data, Buffer.from(files[name]))
    if (crc32) assert.equal(zip.readUInt32LE(entry + 16), crc32(data))
    entry += 46 + nameLen
  }
  assert.equal(entry, end)
  assert.equal(remaining.size, 0)
}

const sample = {
  school: '示例大学', kind: '硕士学位论文', author: '张三', studentId: '00123',
  title: '研究 <A&B>\u0000', advisor: '\\input{x} #%_$', font: '楷体', size: 10.5, line: 2,
  margins: { top: 20, right: 25, bottom: 30, left: 35 },
  logo: { width: 1, height: 1, bytes: Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64') }
}

test('ZIP 保留中文路径和二进制内容，拒绝非法路径', async () => {
  await checkPackage({ '论文/说明.txt': '毕业设计', '校徽.png': sample.logo.bytes })
  for (const path of ['../x', '/x', 'a\\x', '']) assert.throws(() => makeZip({ [path]: 'x' }))
})

test('Word 文档包含可编辑目录、独立页码、转义后的封面和校徽', async () => {
  const files = makeWord(sample)
  await checkPackage(files, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')
  const doc = files['word/document.xml']
  assert.match(files['[Content_Types].xml'], /wordprocessingml\.document\.main\+xml/)
  assert.match(files['_rels/.rels'], /Target="word\/document.xml"/)
  assert.match(doc, /研究 &lt;A&amp;B&gt;/)
  assert.doesNotMatch(doc, /\u0000/)
  assert.match(doc, /TOC \\o "1-3"/)
  assert.match(doc, /w:fmt="upperRoman" w:start="1"/)
  assert.match(doc, /w:fmt="decimal" w:start="1"/)
  assert.match(files['word/styles.xml'], /w:eastAsia="楷体"/)
  assert.match(doc, /r:embed="rLogo"/)
  assert.match(files['word/_rels/document.xml.rels'], /Target="media\/logo.png"/)
  assert.deepEqual(files['word/media/logo.png'], sample.logo.bytes)
})

test('空白 DOTX 使用模板类型，不引用缺失的校徽', async () => {
  const files = makeWord({}, true)
  await checkPackage(files, 'application/vnd.openxmlformats-officedocument.wordprocessingml.template')
  assert.match(files['[Content_Types].xml'], /wordprocessingml\.template\.main\+xml/)
  assert.match(files['word/document.xml'], /论文题目/)
  assert.doesNotMatch(files['word/_rels/document.xml.rels'], /logo\.png/)
  assert.ok(!files['word/media/logo.png'])
})

test('LaTeX 工程包含全部引用文件，输入内容按纯文本处理', async () => {
  const files = makeLatex(sample)
  await checkPackage(files)
  const main = files['main.tex']
  assert.match(main, /\{ctexbook\}/)
  assert.ok(main.includes('\\kaishu\\fontsize{10.5bp}{21bp}'))
  assert.ok(main.includes('\\textbackslash{}input\\{x\\} \\#\\%\\_\\$'))
  assert.doesNotMatch(main, /\\input\{x\}|\u0000/)
  const inputs = [...main.matchAll(/\\input\{([^}]+)\}/g)]
  assert.ok(inputs.length >= 6)
  for (const [, path] of inputs) assert.ok(files[path + '.tex'], path)
  assert.ok(files['README.md'])
  assert.deepEqual(files['logo.png'], sample.logo.bytes)
  assert.doesNotMatch(makeLatex({})['main.tex'], /logo\.png/)
})

test('学校目录使用不重复的 HTTPS 链接，检索字段齐全', () => {
  assert.ok(CATALOG.length)
  assert.equal(new Set(CATALOG.map(item => item.url)).size, CATALOG.length)
  for (const item of CATALOG) {
    assert.equal(new URL(item.url).protocol, 'https:')
    assert.ok(Array.isArray(item.aliases))
    for (const key of ['school', 'title', 'degree', 'description', 'source', 'format']) {
      assert.ok(item[key]?.trim(), item.url + ' ' + key)
    }
  }
})

test('学校数量按全称去重，来源、格式和地区可筛选', () => {
  assert.ok(new Set(CATALOG.map(x => x.school)).size >= 60)
  for (const item of CATALOG) {
    assert.ok(item.province?.trim())
    assert.ok(['本科', '研究生', '本科 / 研究生'].includes(item.degree))
    assert.ok(['Word', 'LaTeX', 'Word / LaTeX'].includes(item.format))
    const host = new URL(item.url).hostname
    assert.ok(item.source === 'GitHub' ? host === 'github.com' :
      item.source === '学校官网' && host.endsWith('.edu.cn'), item.url)
  }
})

test('DOCX 和 DOTX 的目录、四级标题、插图、公式和引文均可解析', () => {
  for (const asTemplate of [false, true]) {
    const files = makeWord({}, asTemplate)
    const doc = files['word/document.xml']
    const bookmarks = new Set(Array.from(doc.matchAll(/<w:bookmarkStart[^>]* w:name="([^"]+)"/g), m => m[1]))
    for (const [, anchor] of doc.matchAll(/w:anchor="([^"]+)"/g)) assert.ok(bookmarks.has(anchor), anchor)
    for (let level = 1; level <= 4; level++) assert.ok(doc.includes('w:val="Heading' + level + '"'))
    assert.ok(files['word/numbering.xml'].includes('%1.%2.%3.%4'))
    assert.match(doc, /<m:oMath>.*<m:f>/)
    assert.match(doc, /<w:tblBorders>/)
    assert.match(doc, /r:embed="rFigure"/)
    assert.match(doc, /REF FigRate \\h/)
    assert.match(doc, /REF TabSeats \\h/)
    assert.match(doc, /REF EqRate \\h/)
    assert.equal((doc.match(/PAGEREF /g) || []).length, THESIS_SAMPLE.contents.filter(s => s.level <= 3).length)
    assert.deepEqual(files['word/media/seats.png'], THESIS_SAMPLE.png)
    for (let i = 1; i <= 3; i++) assert.ok(doc.includes('w:anchor="Bib' + i + '"'))
  }
})

test('LaTeX 的四级标题、摘要、图表、公式、文献和附录齐全，交叉引用都有目标', () => {
  const files = makeLatex(sample)
  const src = Object.entries(files).filter(([p]) => p.endsWith('.tex')).map(([, data]) => data).join('\n')
  assert.match(src, /\\tableofcontents/)
  assert.match(src, /\\setcounter\{tocdepth\}\{2\}/)
  assert.match(src, /\\subsubsection\{座位使用的判定\}/)
  assert.match(src, /\\begin\{tabular\*\}/)
  assert.match(src, /\\begin\{equation\}/)
  assert.match(src, /\\begin\{figure\}/)
  assert.match(src, /附录 A/)
  assert.deepEqual(files['figures/occupancy.png'], THESIS_SAMPLE.png)
  for (const [, id] of src.matchAll(/\\(?:eq)?ref\{([^}]+)\}/g)) assert.ok(src.includes('\\label{' + id + '}'))
  for (let i = 1; i <= 3; i++) {
    assert.ok(src.includes('\\cite{ref' + i + '}'))
    assert.ok(src.includes('\\bibitem{ref' + i + '}'))
  }
})

test('模拟计数与利用率一致，导出的示例图大小正确', () => {
  const png = Buffer.from(THESIS_SAMPLE.png)
  assert.equal(png.toString('hex', 0, 8), '89504e470d0a1a0a')
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1560, 600])
  for (const [, total, count, rate] of THESIS_SAMPLE.rows.slice(1)) assert.equal(count / total * 100, +rate)
})

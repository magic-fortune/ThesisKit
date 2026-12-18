// Native OOXML parts. The caller supplies PNG bytes and packages the returned files.
(() => {
  'use strict';

  const xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const wp = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const pkg = 'http://schemas.openxmlformats.org/package/2006';
  const drawing = 'http://schemas.openxmlformats.org/drawingml/2006';
  const mime = 'application/vnd.openxmlformats-officedocument.wordprocessingml.';
  const mm = n => Math.round(n * 1440 / 25.4);
  const clean = (s, fallback = '') => String(s ?? '')
    .replace(/[\u0000-\u001f\u007f-\u009f\ud800-\udfff\ufffe\uffff]/gu, ' ').trim() || fallback;
  const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };
  const escape = s => s.replace(/[&<>"']/g, c => entities[c]);
  const chars = s => Array.from(s).reduce((n, c) => n + (c.charCodeAt(0) < 128 ? 0.62 : 1), 0);
  const tag = (key, v) => `<w:${key} w:val="${v}"/>`;
  const center = tag('jc', 'center');
  const props = (font, pt, bold = false) =>
    `<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="${font}" w:cs="Times New Roman"/>` +
    (bold ? '<w:b/><w:bCs/>' : '') + tag('sz', pt * 2) + tag('szCs', pt * 2);
  const space = (before, after, line = 240) =>
    `<w:spacing w:before="${before}" w:after="${after}" w:line="${line}" w:lineRule="auto"/>`;
  const run = (s, format = '') => `<w:r>${format && `<w:rPr>${format}</w:rPr>`}<w:t xml:space="preserve">${escape(s)}</w:t></w:r>`;
  const para = (style, content, options = '') =>
    `<w:p><w:pPr>${tag('pStyle', style)}${options}</w:pPr>${content}</w:p>`;
  const fieldStart = code => '<w:r><w:fldChar w:fldCharType="begin" w:dirty="true"/></w:r>' +
    `<w:r><w:instrText xml:space="preserve"> ${code} </w:instrText></w:r>` +
    '<w:r><w:fldChar w:fldCharType="separate"/></w:r>';
  const fieldEnd = '<w:r><w:fldChar w:fldCharType="end"/></w:r>';
  const footer = cached => `${xml}<w:ftr xmlns:w="${wp}">${para('Footer', fieldStart('PAGE') + run(cached) + fieldEnd)}</w:ftr>`;
  const numPr = (level, id = 1) => `<w:numPr>${tag('ilvl', level)}${tag('numId', id)}</w:numPr>`;

  // A single multilevel list connects all four native heading styles.
  function numbering() {
    const levels = ['第%1章', '%1.%2', '%1.%2.%3', '%1.%2.%3.%4'].map((label, i) =>
      `<w:lvl w:ilvl="${i}">${tag('start', 1)}${tag('numFmt', 'decimal')}${tag('pStyle', 'Heading' + (i + 1))}` +
      `${tag('suff', 'space')}${tag('lvlText', label)}${tag('lvlJc', 'left')}</w:lvl>`).join('');
    return `${xml}<w:numbering xmlns:w="${wp}"><w:abstractNum w:abstractNumId="0">` +
      `${tag('multiLevelType', 'multilevel')}${levels}</w:abstractNum>` +
      '<w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>';
  }

  function styles(font, size, line, width, compact) {
    function style(id, name, p, r = '', next = 'BodyText') {
      const normal = id === 'Normal';
      return `<w:style w:type="paragraph" w:styleId="${id}"${normal ? ' w:default="1"' : ''}>` +
        tag('name', name) + (normal ? '' : tag('basedOn', 'Normal')) + tag('next', next) +
        `<w:qFormat/><w:pPr>${p}</w:pPr><w:rPr>${r}</w:rPr></w:style>`;
    }
    const keep = '<w:keepNext/><w:keepLines/>';
    const tab = `<w:tabs><w:tab w:val="right" w:leader="dot" w:pos="${width - 10}"/></w:tabs>`;
    return `${xml}<w:styles xmlns:w="${wp}">` +
      style('Normal', 'Normal', '<w:widowControl/>' + space(0, 0, line), props(font, size) +
        '<w:lang w:val="en-US" w:eastAsia="zh-CN"/>', 'Normal') +
      style('BodyText', 'Body Text', `<w:ind w:firstLine="${40 * size}" w:firstLineChars="200"/>` + tag('jc', 'both')) +
      style('School', '学校名称', space(0, mm(5)) + center, props('黑体', 24, true)) +
      style('Degree', '论文类别', space(0, 0) + center, props('黑体', 22, true)) +
      style('Title', 'Title', space(0, 0) + center, props('黑体', 22, true)) +
      style('CoverInfo', '封面信息', space(0, 0) + center, props('宋体', 14), 'CoverInfo') +
      style('FrontTitle', '前置页标题', keep + space(180, 460, 300) + center, props('黑体', 18, true)) +
      style('Keywords', '关键词', space(360, 0, line)) +
      [18, 16, 14, 12].map((pt, i) =>
        style('Heading' + (i + 1), 'heading ' + (i + 1), keep + (i ? '' : '<w:pageBreakBefore/>') +
          numPr(i) + space(i ? 200 : 180, i ? 90 : 280, 270) + (i ? '' : center) +
          tag('outlineLvl', i), props('黑体', pt, true))).join('') +
      [1, 2, 3].map(i => style('TOC' + i, 'toc ' + i, tab + space(i === 1 ? 75 : 0, 0, 265) +
        `<w:ind w:left="${(i - 1) * 480}"/>`, props('宋体', 12, i === 1))).join('') +
      style('Caption', 'caption', '<w:keepLines/>' + space(compact ? 65 : 120, compact ? 60 : 100) + center, props('宋体', 10.5, true)) +
      style('Figure', '插图', keep + space(compact ? 40 : 120, 0) + center, '', 'Caption') +
      style('TableText', '表格正文', (compact ? space(24, 24) : space(75, 75)) + center, props('宋体', 10.5), 'TableText') +
      style('Equation', '公式', '<w:keepLines/><w:tabs>' +
        `<w:tab w:val="center" w:pos="${Math.round(width / 2)}"/><w:tab w:val="right" w:pos="${width - 10}"/>` +
        '</w:tabs>' + space(170, 170), props('宋体', 12)) +
      style('Reference', '文献条目', '<w:keepLines/><w:tabs><w:tab w:val="left" w:pos="480"/></w:tabs>' +
        space(0, 120, 320) + '<w:ind w:left="480" w:hanging="480"/>', props('宋体', 11), 'Reference') +
      style('Footer', 'footer', space(0, 0) + center, props('宋体', 10.5), 'Footer') +
      '</w:styles>';
  }

  function image(logo, width, compact) {
    const file = logo ? 'logo.png' : 'seats.png';
    const desc = logo ? '校徽' : globalThis.THESIS_SAMPLE.figureTitle;
    const key = logo ? 'rLogo' : 'rFigure';
    const id = logo ? 1 : 2;
    const dimensions = logo || {width: 2.6, height: 1};
    const scale = logo ? Math.min(95 / logo.width, 26 / logo.height) * 36000
      : Math.min(width * 635 * .92, (compact ? 98 : 135) * 36000) / dimensions.width;
    const extent = `cx="${Math.max(1, Math.round(dimensions.width * scale))}" cy="${Math.max(1, Math.round(dimensions.height * scale))}"`;
    const picture = `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0">
      <wp:extent ${extent}/><wp:docPr id="${id}" name="${escape(desc)}" descr="${escape(desc)}"/>
      <wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr>
      <a:graphic><a:graphicData uri="${drawing}/picture"><pic:pic>
        <pic:nvPicPr><pic:cNvPr id="${id}" name="${file}"/><pic:cNvPicPr><a:picLocks noChangeAspect="1"/></pic:cNvPicPr></pic:nvPicPr>
        <pic:blipFill><a:blip r:embed="${key}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>
        <pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext ${extent}/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>
      </pic:pic></a:graphicData></a:graphic>
    </wp:inline></w:drawing></w:r>`;
    return logo ? para('CoverInfo', picture, space(mm(4), mm(7))) : para('Figure', picture);
  }

  function details(d) {
    const labels = [['学　　院', d.college, '学院名称'], ['专　　业', d.major, '专业名称'],
      ['姓　　名', d.author, '学生姓名'], ['学　　号', d.studentId, '学号'], ['指导教师', d.advisor, '指导教师姓名']];
    const left = mm(30), right = mm(90);
    function cell(text, ruled) {
      const size = Math.min(14, Math.max(9, Math.floor(2 * 246 / chars(text)) / 2));
      const rule = '<w:tcBorders><w:bottom w:val="single" w:sz="6" w:color="000000"/></w:tcBorders>';
      return `<w:tc><w:tcPr><w:tcW w:w="${ruled ? right : left}" w:type="dxa"/>${ruled ? rule : ''}` +
        `<w:vAlign w:val="bottom"/></w:tcPr>${para('CoverInfo', run(text, size < 14 ? props('宋体', size) : ''))}</w:tc>`;
    }
    return `<w:tbl><w:tblPr><w:tblW w:w="${left + right}" w:type="dxa"/>${center}` +
      '<w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="40" w:type="dxa"/>' +
      '<w:bottom w:w="65" w:type="dxa"/><w:right w:w="40" w:type="dxa"/></w:tblCellMar></w:tblPr>' +
      `<w:tblGrid><w:gridCol w:w="${left}"/><w:gridCol w:w="${right}"/></w:tblGrid>` +
      labels.map(([label, value, fallback]) =>
        `<w:tr><w:trPr><w:cantSplit/><w:trHeight w:val="${mm(13)}" w:hRule="atLeast"/></w:trPr>` +
        `${cell(label, false)}${cell(clean(value, fallback), true)}</w:tr>`).join('') + '</w:tbl>';
  }

  function cover(d, logo, width, verticalMargins, section) {
    const school = clean(d.school, '学校名称');
    const title = clean(d.title, '论文题目');
    // Preserve the full title. Trade some inter-block space for additional lines.
    const fit = (s, max, lines, min) => Math.min(max, Math.max(min, Math.floor((width - 120) * lines / (20 * chars(s)))));
    const schoolPt = fit(school, 24, 1, 18);
    // Avoid a single trailing character on line two when 18–22 pt can fit the title.
    const titlePt = chars(title) * 18 * 20 <= width - 160
      ? fit(title, 22, 1, 18) : fit(title, 22, 2, 17);
    const long = chars(school) * schoolPt * 20 > width - 120 || titlePt < 22;
    const wraps = chars(title) * titlePt * 20 > width - 180;
    const extra = Math.max(0, (verticalMargins - mm(50)) / mm(20));
    const compression = long ? 1 : Math.min(1, extra + (wraps ? 0.4 : 0));
    const gap = (normal, compact) => mm(normal - compression * (normal - compact));
    return (logo ? image(logo) : '') +
      para('School', run(school, props('黑体', schoolPt, true)), space(logo ? 0 : gap(43, 36), mm(7))) +
      para('Degree', run(clean(d.kind, '本科毕业论文'))) +
      para('Title', run(title, props('黑体', titlePt, true)), space(gap(27, 13), gap(19, 9))) +
      details(d) + para('CoverInfo', run(clean(d.date, '年　月')), space(gap(26, 16), 0) + section);
  }

  const tabRun = '<w:r><w:tab/></w:r>';
  const field = (code, cached) => fieldStart(code) + run(cached) + fieldEnd;
  const mark = (id, anchor, value) =>
    `<w:bookmarkStart w:id="${id}" w:name="${anchor}"/>${value}<w:bookmarkEnd w:id="${id}"/>`;

  // The header rule and two outer rules are the only visible borders.
  function threeLineTable(rows, width) {
    const tableWidth = Math.floor(width * 0.94);
    const widths = [0.17, 0.30, 0.30, 0.23].map(part => Math.round(tableWidth * part));
    const rule = (edge, size) => `<w:${edge} w:val="single" w:sz="${size}" w:color="000000"/>`;
    const grid = widths.map(size => `<w:gridCol w:w="${size}"/>`).join('');
    return `<w:tbl><w:tblPr><w:tblW w:w="${tableWidth}" w:type="dxa"/>${center}` +
      `<w:tblBorders>${rule('top', 10)}${rule('bottom', 10)}</w:tblBorders>` +
      `<w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>${grid}</w:tblGrid>` +
      rows.map((row, i) => {
        const header = i === 0;
        const inner = header ? `<w:tcBorders>${rule('bottom', 5)}</w:tcBorders>` : '';
        const keep = i < rows.length - 1 ? '<w:keepNext/>' : '';
        return `<w:tr><w:trPr><w:cantSplit/>${header ? '<w:tblHeader/>' : ''}</w:trPr>` +
          row.map((cell, j) =>
            `<w:tc><w:tcPr><w:tcW w:w="${widths[j]}" w:type="dxa"/>${inner}<w:vAlign w:val="center"/></w:tcPr>` +
            para('TableText', run(String(cell), header ? '<w:b/>' : ''), keep) + '</w:tc>'
          ).join('') + '</w:tr>';
      }).join('') + '</w:tbl>';
  }

  // An editable Office Math fraction sits on the centre tab, the number on the right tab.
  function equation() {
    const mathRun = text => `<m:r><m:t>${text}</m:t></m:r>`;
    const fraction = `<m:f><m:num>${mathRun('n')}</m:num><m:den>${mathRun('N')}</m:den></m:f>`;
    const formula = `<m:oMath>${mathRun('R=')}${fraction}${mathRun('×100%')}</m:oMath>`;
    return para('Equation', tabRun + formula + tabRun +
      mark(1001, 'EqRate', run('（2-') + field('SEQ Equation \\s 1', '1') + run('）')));
  }

  function content(frontSection, width, compact) {
    const sample = globalThis.THESIS_SAMPLE;
    const body = text => para('BodyText', run(text));
    const page = '<w:pageBreakBefore/>';
    const subtitles = para('FrontTitle', run('摘　要')) +
      body(sample.abstract) +
      para('Keywords', run('关键词：', '<w:b/>') + run(sample.keywords)) +
      para('FrontTitle', run('ABSTRACT'), page) +
      body(sample.abstractEn) +
      para('Keywords', run('Keywords:', '<w:b/>') + run(' ' + sample.keywordsEn)) +
      para('FrontTitle', run('目　录'), page);

    function block(text) {
      switch (text) {
        case '@figure':
          return image(null, width, compact) + para('Caption',
            mark(1002, 'FigRate', run('图3-') + field('SEQ Figure \\s 1', '1')) + run('　' + sample.figureTitle));
        case '@table':
          return para('Caption',
            mark(1003, 'TabSeats', run('表3-') + field('SEQ Table \\s 1', '1')) + run('　' + sample.tableTitle),
            '<w:keepNext/>') + threeLineTable(sample.rows, width);
        case '@equation':
          return equation();
        case '@references':
          return sample.references.map((ref, i) =>
            para('Reference', mark(1100 + i, 'Bib' + (i + 1), run('[' + (i + 1) + ']')) +
              tabRun + run(ref))).join('');
        default: {
          const refs = {'图3-1': 'FigRate', '表3-1': 'TabSeats', '（2-1）': 'EqRate'};
          const runs = text.split(/(\[\d+\]|图3-1|表3-1|（2-1）)/g).map(part => {
            if (!part) return '';
            const cite = /^\[(\d+)\]$/.exec(part);
            if (cite) return `<w:hyperlink w:anchor="Bib${cite[1]}">` +
              run(part, tag('vertAlign', 'superscript')) + '</w:hyperlink>';
            return refs[part] ? field('REF ' + refs[part] + ' \\h', part) : run(part);
          }).join('');
          return para('BodyText', runs);
        }
      }
    }

    // Cache a clickable outline for viewers that do not refresh Word fields.
    const contents = [];
    let text = '';
    sample.contents.forEach(({level, title, number, page, blocks}, i) => {
      const anchor = '_TocThesis' + (i + 1);
      if (level <= 3) {
        const label = (number ? number + ' ' : '') + title;
        const link = `<w:hyperlink w:anchor="${anchor}">${run(label)}${tabRun}` +
          field('PAGEREF ' + anchor + ' \\h', String(page)) + '</w:hyperlink>';
        contents.push(para('TOC' + level, (!i ? fieldStart('TOC \\o "1-3" \\h \\z \\u') : '') + link));
      }
      const opts = (!i ? tag('pageBreakBefore', 0) : '') + (!number ? numPr(0, 0) : '');
      text += para('Heading' + level, mark(i + 1, anchor, run(title)), opts);
      text += blocks.map(block).join('');
    });
    const hint = run('定稿时，右击目录，选择“更新域”并更新整个目录。', '<w:color w:val="606060"/><w:sz w:val="20"/>');
    // Keep the section break outside the editable TOC result.
    return subtitles + contents.join('') + para('Normal', hint + fieldEnd, space(220, 0)) +
      para('Normal', '', '<w:spacing w:line="20" w:lineRule="exact"/>' + frontSection) + text;
  }

  function relationships(items) {
    return `${xml}<Relationships xmlns="${pkg}/relationships">` + items.map(([id, type, target]) =>
      `<Relationship Id="${id}" Type="${rel}/${type}" Target="${target}"/>`).join('') + '</Relationships>';
  }

  globalThis.makeWord = function makeWord(d, asTemplate = false) {
    const logo = d.logo?.bytes?.length && d.logo.width > 0 && d.logo.height > 0 ? d.logo : null;
    const size = [10.5, 12, 14].includes(+d.size) ? +d.size : 12;
    const line = [1.25, 1.5, 2].includes(+d.line) ? +d.line * 240 : 360;
    const font = ['宋体', '楷体', '黑体'].includes(d.font) ? d.font : '宋体';
    const margin = (key, fallback = 25) => mm(Math.min(40, Math.max(10, +d.margins?.[key] || fallback)));
    const left = margin('left', 30), right = margin('right'), top = margin('top'), bottom = margin('bottom');
    const width = mm(210) - left - right;
    // Wide margins combined with large text can push the last sentence past the figure.
    const compact = size * line >= 24 * 240 && (width < mm(155) || top + bottom > mm(50));
    function section(id, format) {
      return '<w:sectPr>' + (id ? `<w:footerReference w:type="default" r:id="${id}"/>` : '') +
        `<w:type w:val="nextPage"/><w:pgSz w:w="${mm(210)}" w:h="${mm(297)}"/>` +
        `<w:pgMar w:top="${top}" w:right="${right}" w:bottom="${bottom}" w:left="${left}" ` +
        `w:header="${Math.min(mm(12), Math.round(top / 2))}" w:footer="${Math.min(mm(12), Math.round(bottom / 2))}" w:gutter="0"/>` +
        (format ? `<w:pgNumType w:fmt="${format}" w:start="1"/>` : '') + '</w:sectPr>';
    }
    const document = `${xml}<w:document xmlns:w="${wp}" xmlns:r="${rel}" xmlns:wp="${drawing}/wordprocessingDrawing" ` +
      `xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math" xmlns:a="${drawing}/main" xmlns:pic="${drawing}/picture"><w:body>` +
      cover(d, logo, width, top + bottom, section()) + content(section('rFront', 'upperRoman'), width, compact) +
      section('rMain', 'decimal') + '</w:body></w:document>';
    const parts = {
      document: asTemplate ? 'template.main' : 'document.main',
      styles: 'styles', settings: 'settings', numbering: 'numbering',
      footer1: 'footer', footer2: 'footer'
    };
    const links = [['rStyles', 'styles', 'styles.xml'], ['rSettings', 'settings', 'settings.xml'],
      ['rNums', 'numbering', 'numbering.xml'], ['rFront', 'footer', 'footer1.xml'], ['rMain', 'footer', 'footer2.xml'],
      ['rFigure', 'image', 'media/seats.png']];
    if (logo) links.push(['rLogo', 'image', 'media/logo.png']);
    const files = {
      '[Content_Types].xml': `${xml}<Types xmlns="${pkg}/content-types">` +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        '<Default Extension="png" ContentType="image/png"/>' +
        Object.entries(parts).map(([name, type]) =>
          `<Override PartName="/word/${name}.xml" ContentType="${mime}${type}+xml"/>`).join('') + '</Types>',
      '_rels/.rels': relationships([['rMain', 'officeDocument', 'word/document.xml']]),
      'word/_rels/document.xml.rels': relationships(links),
      'word/document.xml': document,
      'word/styles.xml': styles(font, size, line, width, compact),
      'word/numbering.xml': numbering(),
      'word/settings.xml': `${xml}<w:settings xmlns:w="${wp}"><w:updateFields w:val="true"/>` +
        '<w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>',
      'word/media/seats.png': globalThis.THESIS_SAMPLE.png,
      'word/footer1.xml': footer('I'),
      'word/footer2.xml': footer('1')
    };
    if (logo) files['word/media/logo.png'] = logo.bytes;
    return files;
  };
})();

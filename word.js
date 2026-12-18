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

  // A single multilevel list connects all three native heading styles.
  function numbering() {
    const levels = ['第%1章', '%1.%2', '%1.%2.%3'].map((label, i) =>
      `<w:lvl w:ilvl="${i}">${tag('start', 1)}${tag('numFmt', 'decimal')}${tag('pStyle', 'Heading' + (i + 1))}` +
      `${tag('suff', 'space')}${tag('lvlText', label)}${tag('lvlJc', 'left')}</w:lvl>`).join('');
    return `${xml}<w:numbering xmlns:w="${wp}"><w:abstractNum w:abstractNumId="0">` +
      `${tag('multiLevelType', 'multilevel')}${levels}</w:abstractNum>` +
      '<w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>';
  }

  function styles(font, size, line, width) {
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
      [18, 16, 14].map((pt, i) =>
        style('Heading' + (i + 1), 'heading ' + (i + 1), keep + (i ? '' : '<w:pageBreakBefore/>') +
          numPr(i) + space(i ? 300 : 180, i ? 140 : 380, 300) + (i ? '' : center) +
          tag('outlineLvl', i), props('黑体', pt, true))).join('') +
      [1, 2, 3].map(i => style('TOC' + i, 'toc ' + i, tab + space(i === 1 ? 110 : 0, 0, 300) +
        `<w:ind w:left="${(i - 1) * 480}"/>`, props('宋体', 12, i === 1))).join('') +
      style('Reference', '文献条目', space(0, 100, line) + '<w:ind w:left="480" w:hanging="480"/>', '', 'Reference') +
      style('Footer', 'footer', space(0, 0) + center, props('宋体', 10.5), 'Footer') +
      '</w:styles>';
  }

  function image(logo) {
    const scale = Math.min(95 / logo.width, 26 / logo.height) * 36000;
    const extent = `cx="${Math.max(1, Math.round(logo.width * scale))}" cy="${Math.max(1, Math.round(logo.height * scale))}"`;
    const picture = `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0">
      <wp:extent ${extent}/><wp:docPr id="1" name="校徽" descr="学校标志"/>
      <wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr>
      <a:graphic><a:graphicData uri="${drawing}/picture"><pic:pic>
        <pic:nvPicPr><pic:cNvPr id="0" name="logo.png"/><pic:cNvPicPr><a:picLocks noChangeAspect="1"/></pic:cNvPicPr></pic:nvPicPr>
        <pic:blipFill><a:blip r:embed="rLogo"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>
        <pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext ${extent}/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>
      </pic:pic></a:graphicData></a:graphic>
    </wp:inline></w:drawing></w:r>`;
    return para('CoverInfo', picture, space(mm(4), mm(7)));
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

  const chapters = [
    ['绪论', [
      ['研究背景与意义', '说明研究问题出现的背景，以及解决这一问题对理论或实践的意义。'],
      ['国内外研究现状', '比较已有研究的方法与结论，指出仍待解决的问题。'],
      ['研究目标与内容', '列出本文要回答的具体问题，并说明各项研究内容如何回应这些问题。']
    ]],
    ['研究方法', [
      ['研究对象', '界定研究范围，说明研究对象的选取依据及资料来源。'],
      ['研究设计', '说明研究方法、实施步骤与评价标准，交代选择这些方法的理由。']
    ]],
    ['结果与讨论', [
      ['主要结果', '按研究问题依次报告结果。引用图表时，说明读者应关注的趋势或差异。'],
      ['分析与讨论', '解释主要发现，与相关研究进行比较，并讨论其他可能的解释。']
    ]],
    ['结论与展望', [
      ['研究结论', '逐一回答绪论提出的研究问题，说明哪些证据支持这些结论。'],
      ['局限与展望', '指出影响结论适用范围的因素，并提出后续可以检验的问题。']
    ]],
    ['参考文献', null, para('Reference', run('[1] 作者. 文章题名[J]. 期刊名称, 年, 卷(期): 起止页码.')) +
      para('Reference', run('[2] 作者. 书名[M]. 出版地: 出版社, 年.'))],
    ['致谢', null, para('BodyText', run('写明哪些人或机构在研究与写作过程中给予了帮助，并向他们表达谢意。'))]
  ];

  function content(frontSection) {
    const body = text => para('BodyText', run(text));
    const page = '<w:pageBreakBefore/>';
    const subtitles = para('FrontTitle', run('摘　要')) +
      body('简述研究目的、研究方法、主要结果和结论。用具体发现说明研究贡献，使读者无需阅读全文也能了解研究的核心内容。') +
      para('Keywords', run('关键词：', '<w:b/>') + run('关键词一；关键词二；关键词三')) +
      para('FrontTitle', run('ABSTRACT'), page) +
      body('State the research question, describe the methods, and summarize the principal findings and their implications. Keep the English abstract consistent with the Chinese abstract.') +
      para('Keywords', run('Keywords:', '<w:b/>') + run(' keyword one, keyword two, keyword three')) +
      para('FrontTitle', run('目　录'), page);

    // Cache the initial outline for readers that do not refresh fields on open.
    // The edit hint is part of the cached result, so updating the TOC removes it.
    const contents = [];
    let text = '';
    function heading(level, title, prefix, pageNumber, unnumbered) {
      const id = contents.length + 1;
      const anchor = '_TocThesis' + id;
      const link = `<w:hyperlink w:anchor="${anchor}">${run(prefix + title)}<w:r><w:tab/></w:r>${run(String(pageNumber))}</w:hyperlink>`;
      contents.push(para('TOC' + level, (id === 1 ? fieldStart('TOC \\o "1-3" \\h \\z \\u') : '') + link));
      const mark = `<w:bookmarkStart w:id="${id}" w:name="${anchor}"/>${run(title)}<w:bookmarkEnd w:id="${id}"/>`;
      const opts = (id === 1 ? tag('pageBreakBefore', 0) : '') + (unnumbered ? numPr(0, 0) : '');
      text += para('Heading' + level, mark, opts);
    }
    chapters.forEach(([title, sections, end], i) => {
      heading(1, title, sections ? `第${i + 1}章 ` : '', i + 1, !sections);
      if (sections) sections.forEach(([name, prompt], j) => {
        heading(2, name, `${i + 1}.${j + 1} `, i + 1, false);
        text += body(prompt);
      });
      else text += end;
    });
    const hint = run('定稿时，右击目录，选择“更新域”并更新整个目录。', '<w:color w:val="606060"/><w:sz w:val="20"/>');
    // Keep the section break outside the editable TOC result.
    return subtitles + contents.join('') + para('Normal', hint + fieldEnd, space(260, 0)) +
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
    function section(id, format) {
      return '<w:sectPr>' + (id ? `<w:footerReference w:type="default" r:id="${id}"/>` : '') +
        `<w:type w:val="nextPage"/><w:pgSz w:w="${mm(210)}" w:h="${mm(297)}"/>` +
        `<w:pgMar w:top="${top}" w:right="${right}" w:bottom="${bottom}" w:left="${left}" ` +
        `w:header="${Math.min(mm(12), Math.round(top / 2))}" w:footer="${Math.min(mm(12), Math.round(bottom / 2))}" w:gutter="0"/>` +
        (format ? `<w:pgNumType w:fmt="${format}" w:start="1"/>` : '') + '</w:sectPr>';
    }
    const document = `${xml}<w:document xmlns:w="${wp}" xmlns:r="${rel}" xmlns:wp="${drawing}/wordprocessingDrawing" ` +
      `xmlns:a="${drawing}/main" xmlns:pic="${drawing}/picture"><w:body>` +
      cover(d, logo, width, top + bottom, section()) + content(section('rFront', 'upperRoman')) +
      section('rMain', 'decimal') + '</w:body></w:document>';
    const parts = {
      document: asTemplate ? 'template.main' : 'document.main',
      styles: 'styles', settings: 'settings', numbering: 'numbering',
      footer1: 'footer', footer2: 'footer'
    };
    const links = [['rStyles', 'styles', 'styles.xml'], ['rSettings', 'settings', 'settings.xml'],
      ['rNums', 'numbering', 'numbering.xml'], ['rFront', 'footer', 'footer1.xml'], ['rMain', 'footer', 'footer2.xml']];
    if (logo) links.push(['rLogo', 'image', 'media/logo.png']);
    const files = {
      '[Content_Types].xml': `${xml}<Types xmlns="${pkg}/content-types">` +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        (logo ? '<Default Extension="png" ContentType="image/png"/>' : '') +
        Object.entries(parts).map(([name, type]) =>
          `<Override PartName="/word/${name}.xml" ContentType="${mime}${type}+xml"/>`).join('') + '</Types>',
      '_rels/.rels': relationships([['rMain', 'officeDocument', 'word/document.xml']]),
      'word/_rels/document.xml.rels': relationships(links),
      'word/document.xml': document,
      'word/styles.xml': styles(font, size, line, width),
      'word/numbering.xml': numbering(),
      'word/settings.xml': `${xml}<w:settings xmlns:w="${wp}"><w:updateFields w:val="true"/>` +
        '<w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>',
      'word/footer1.xml': footer('I'),
      'word/footer2.xml': footer('1')
    };
    if (logo) files['word/media/logo.png'] = logo.bytes;
    return files;
  };
})();

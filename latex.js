(function () {
  'use strict';

  // Treat all form fields as plain text, even inside a TeX macro argument.
  const special = {
    '\\': '\\textbackslash{}', '^': '\\textasciicircum{}', '~': '\\textasciitilde{}',
    '{': '\\{', '}': '\\}', '$': '\\$', '#': '\\#', '%': '\\%', '&': '\\&', '_': '\\_'
  };

  function escapeText(value, fallback, wrap = false) {
    const text = String(value ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, ' ')
      .replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '').trim() || fallback;
    const escape = str => str.replace(/[\\^~{}$#%&_]/g, c => special[c]);
    // Break very long unspaced Latin text only between complete escaped tokens.
    return wrap ? text.replace(/[!-~]+|[^!-~]+/g, str =>
      /^[!-~]{13}/.test(str) ? str.match(/.{1,12}/g).map(escape).join('\\allowbreak{}') : escape(str)
    ) : escape(text);
  }

  // The downloadable formats and preview share one annotated example.
  function chapters(sample) {
    const tex = String.raw;
    const plain = text => escapeText(text, '');
    function paragraph(text) {
      return plain(text).replace(/\[(\d+)\]|图3-1|表3-1|式（2-1）|\b[nN]\b/g, (mark, id) => {
        if (id) return tex`\cite{ref${id}}`;
        if (mark === 'n' || mark === 'N') return tex`\(${mark}\)`;
        if (mark === '图3-1') return tex`图~\ref{fig:occupancy}`;
        if (mark === '表3-1') return tex`表~\ref{tab:occupancy}`;
        return tex`式~\eqref{eq:occupancy}`;
      });
    }
    const [head, ...rows] = sample.rows;
    const row = cells => cells.map(plain).join(' & ') + tex` \\`;
    const reference = (text, i) => {
      const entry = plain(text).replace(/DOI: (10\.[\d.]+\/[\d\w./-]+)\.$/,
        (_, doi) => tex`DOI: \href{https://doi.org/${doi}}{${doi}}.`);
      return tex`\bibitem{ref${i + 1}} ${entry}`;
    };
    const examples = {
      '@table': tex`% 表题置于表格上方。单位写在列名中，正文使用 \ref{tab:occupancy} 引用。
\begin{table}[!htbp]
  \centering
  \caption{${plain(sample.tableTitle)}}
  \label{tab:occupancy}
  \small
  \renewcommand{\arraystretch}{1.18}
  \begin{tabular*}{.86\linewidth}{@{\extracolsep{\fill}}lccc@{}}
    \toprule
    ${row(head)}
    \midrule
    ${rows.map(row).join('\n    ')}
    \bottomrule
  \end{tabular*}
\end{table}`,
      '@figure': tex`% 替换 figures/occupancy.png 即可换图。图题置于图下。
\begin{figure}[!htbp]
  \centering
  \includegraphics[width=.86\linewidth]{figures/occupancy.png}
  \caption{${plain(sample.figureTitle)}}
  \label{fig:occupancy}
\end{figure}`,
      '@equation': tex`\begin{equation}
  R = \frac{n}{N} \times 100\%
  \label{eq:occupancy}
\end{equation}`,
      '@references': tex`% 按文献在正文中的首次引用顺序排列。请换成实际阅读并引用的文献。
\begin{thebibliography}{99}
\phantomsection
\addcontentsline{toc}{chapter}{\bibname}
\raggedright
${sample.references.map(reference).join('\n\n')}
\end{thebibliography}`
    };
    const sections = ['chapter', 'section', 'subsection', 'subsubsection'];
    const names = ['01-introduction', '02-methods', '03-results', '04-conclusion',
      'references', 'acknowledgements', 'appendix'];
    const files = {};
    let index = -1;
    for (const { level, title, blocks } of sample.contents) {
      if (level === 1) index++;
      const path = 'chapters/' + names[index] + '.tex';
      // thebibliography supplies its own heading.
      const heading = blocks.includes('@references') ? '' :
        '\\' + sections[level - 1] + '{' + plain(title) + '}\n';
      const parts = blocks.map(block => examples[block] ?? paragraph(block));
      files[path] = (files[path] || '') + heading + parts.join('\n\n') + '\n\n';
    }
    return files;
  }

  function makeLatex(d = {}) {
    const tex = String.raw;
    const {top = 25, bottom = 25, left = 30, right = 25} = d.margins || {};
    const mm = n => Number.isFinite(+n) ? Math.min(35, Math.max(15, +n)) : 25;
    const font = ['宋体', '黑体', '楷体'].includes(d.font) ? d.font : '宋体';
    const family = {'宋体': '\\songti', '黑体': '\\heiti', '楷体': '\\kaishu'}[font];
    const size = [10.5, 12, 14].includes(+d.size) ? +d.size : 12;
    const line = [1.25, 1.5, 2].includes(+d.line) ? +d.line : 1.5;
    const logo = d.logo?.bytes?.length ? d.logo.bytes : null;

    const sample = globalThis.THESIS_SAMPLE;
    const files = {
      'main.tex': tex`% !TeX program = xelatex
% UTF-8 | 在本目录连续执行两次 xelatex main.tex
\documentclass[UTF8,a4paper,oneside,openany,fontset=fandol,zihao=-4,linespread=1]{ctexbook}
\usepackage[top=${mm(top)}mm,bottom=${mm(bottom)}mm,left=${mm(left)}mm,right=${mm(right)}mm,footskip=10mm]{geometry}
\usepackage{graphicx,adjustbox,amsmath,lmodern,booktabs,caption}
\captionsetup{font=small,labelsep=quad}
\captionsetup[table]{position=top}
\usepackage[unicode,hidelinks]{hyperref}

% 封面信息。特殊字符需要按 LaTeX 语法转义，如 \&、\% 和 \_。
\newcommand{\SchoolName}{${escapeText(d.school, '学校名称')}}
\newcommand{\ThesisKind}{${escapeText(d.kind, '本科毕业设计（论文）')}}
\newcommand{\ThesisTitle}{${escapeText(d.title, '论文题目', true)}}
\newcommand{\CollegeName}{${escapeText(d.college, '学院名称')}}
\newcommand{\MajorName}{${escapeText(d.major, '专业名称')}}
\newcommand{\StudentName}{${escapeText(d.author, '学生姓名')}}
\newcommand{\StudentNumber}{${escapeText(d.studentId, '学号')}}
\newcommand{\AdvisorName}{${escapeText(d.advisor, '指导教师姓名')}}
\newcommand{\SubmitDate}{${escapeText(d.date, '年　月')}}

% 正文字体和行距。两个参数分别为字号和基线间距，1 bp = 1/72 英寸。
\newcommand{\BodyStyle}{${family}\fontsize{${size}bp}{${size * line}bp}\selectfont}
\ctexset{
  chapter = {
    number = \arabic{chapter}, format = \centering\heiti\bfseries\fontsize{18bp}{26bp}\selectfont,
    beforeskip = 5mm, afterskip = 9mm
  },
  section = {
    format = \raggedright\heiti\bfseries\fontsize{15bp}{22bp}\selectfont,
    beforeskip = 6mm, afterskip = 3mm
  },
  subsection = {
    format = \raggedright\heiti\bfseries\fontsize{14bp}{20bp}\selectfont,
    beforeskip = 5mm, afterskip = 3mm
  },
  subsubsection = {
    format = \raggedright\heiti\bfseries\fontsize{12bp}{18bp}\selectfont,
    beforeskip = 4mm, afterskip = 2mm
  }
}
% 正文编号到四级标题，目录列至三级标题。将 tocdepth 改成 3 可显示第四级。
\setcounter{secnumdepth}{3}
\setcounter{tocdepth}{2}
\renewcommand{\thefigure}{\arabic{chapter}-\arabic{figure}}
\renewcommand{\thetable}{\arabic{chapter}-\arabic{table}}
\renewcommand{\theequation}{\arabic{chapter}-\arabic{equation}}
\pagestyle{plain}
\raggedbottom

% 封面分区的高度随页边距调整。较长的字段按比例缩小。
\newcommand{\CoverSlot}[2]{%
  \nointerlineskip
  \vbox to #1\textheight{\vss\hbox to \linewidth{\hss#2\hss}\vss}%
}
\newcommand{\CoverField}[2]{%
  \CoverSlot{.056}{%
    \makebox[30mm][c]{\makebox[4em][s]{#1}}%
    \underline{\makebox[90mm][c]{\strut\adjustbox{max width=87mm}{#2}}}%
  }%
}
\newcommand{\MakeCover}{%
  \thispagestyle{empty}
  \begingroup
  \songti\fontsize{14bp}{20bp}\selectfont
  ${logo ? tex`\CoverSlot{.15}{\includegraphics[width=95mm,height=26mm,keepaspectratio]{logo.png}}` : tex`\CoverSlot{.15}{}`}
  \CoverSlot{.07}{\adjustbox{max width=\linewidth}{\heiti\bfseries\fontsize{24bp}{32bp}\selectfont\SchoolName}}
  \CoverSlot{.06}{\adjustbox{max width=\linewidth}{\heiti\bfseries\fontsize{22bp}{30bp}\selectfont\ThesisKind}}
  \CoverSlot{.25}{%
    \adjustbox{max totalheight=.21\textheight}{%
      \parbox{.96\linewidth}{\centering\heiti\bfseries\fontsize{22bp}{32bp}\selectfont\ThesisTitle\par}%
    }%
  }
  \CoverField{学\hfill 院}{\CollegeName}
  \CoverField{专\hfill 业}{\MajorName}
  \CoverField{姓\hfill 名}{\StudentName}
  \CoverField{学\hfill 号}{\StudentNumber}
  \CoverField{指导教师}{\AdvisorName}
  \CoverSlot{.18}{\adjustbox{max width=\linewidth}{\SubmitDate}}
  \endgroup
  \clearpage
}

\begin{document}
\hypersetup{pageanchor=false}
\MakeCover
\hypersetup{pageanchor=true}
\frontmatter
\pagenumbering{Roman}
\BodyStyle
\input{chapters/abstract}
{\songti\fontsize{12bp}{17bp}\selectfont\tableofcontents\clearpage}

\mainmatter
\BodyStyle
\input{chapters/01-introduction}
\input{chapters/02-methods}
\input{chapters/03-results}
\input{chapters/04-conclusion}

\backmatter
\input{chapters/references}
\input{chapters/acknowledgements}
\input{chapters/appendix}
\end{document}
`,
      'chapters/abstract.tex': tex`\chapter*{摘要}
${escapeText(sample.abstract, '')}

\medskip
\noindent{\heiti\bfseries 关键词}\quad ${escapeText(sample.keywords, '')}

\chapter*{ABSTRACT}
${escapeText(sample.abstractEn, '')}

\medskip
\noindent\textbf{Keywords}\quad ${escapeText(sample.keywordsEn, '')}
`,
      ...chapters(sample),
      'figures/occupancy.png': sample.png,
      'README.md': tex`# 学位论文 LaTeX 模板

## 生成 PDF

解压后，在包含 main.tex 的目录中运行下面两行命令。建议使用带有中文语言包和 Fandol 字体的完整 TeX Live 或 MacTeX。

    xelatex main.tex
    xelatex main.tex

第二次编译会更新目录、引文和交叉引用。也可以将整个 ZIP 上传为 Overleaf 项目，主文件选 main.tex，编译器选 XeLaTeX。

## 编辑论文

- 在 main.tex 顶部修改封面信息、页边距和正文样式。${logo ? '替换根目录的 logo.png 即可更新校徽，图片会按原比例缩放。' : '封面未插入校徽。若需添加，请在根目录放置 logo.png，将空的校徽分区改为下方命令。'}
- 在 chapters/abstract.tex 中填写中英文摘要和关键词。四个带序号的文件对应正文四章，致谢和附录分别在 chapters/acknowledgements.tex 与 chapters/appendix.tex 中。
- 依次使用 \chapter、\section、\subsection 和 \subsubsection 创建一至四级标题。标题自动编号，目录默认收录前三层。
- 在 chapters/02-methods.tex 修改公式。在 chapters/03-results.tex 修改三线表，替换 figures/occupancy.png 可更新示例图。
- 为每张新图表和公式指定唯一的 \label。正文用 \ref{fig:occupancy}、\ref{tab:occupancy} 和 \eqref{eq:occupancy} 引用。
- 在 chapters/references.tex 中替换参考文献，在正文用 \cite{ref1} 等命令引用对应条目。当前示例可直接用 XeLaTeX 编译，无需另行运行文献管理工具。
- 本模板采用 A4 单面排版，正文使用 Fandol ${font}，字号 ${size} 磅，基线间距为字号的 ${line} 倍。个别生僻字若缺字，请换用包含这些字形的中文字体。
${logo ? '' : tex`
    \CoverSlot{.15}{\includegraphics[width=95mm,height=26mm,keepaspectratio]{logo.png}}
`}
示例正文、图表和文献均用于展示格式。提交前请替换示例内容，并按所在学校或学院的最新要求核对版式。
`
    };
    if (logo) files['logo.png'] = logo;
    return files;
  }

  globalThis.makeLatex = makeLatex;
  if (typeof module !== 'undefined' && module.exports) {
    if (!globalThis.THESIS_SAMPLE) require('./sample.js');
    module.exports = makeLatex;
  }
})();

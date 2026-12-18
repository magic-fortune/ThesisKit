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

  function makeLatex(d = {}) {
    const tex = String.raw;
    const {top = 25, bottom = 25, left = 30, right = 25} = d.margins || {};
    const mm = n => Number.isFinite(+n) ? Math.min(35, Math.max(15, +n)) : 25;
    const font = ['宋体', '黑体', '楷体'].includes(d.font) ? d.font : '宋体';
    const family = {'宋体': '\\songti', '黑体': '\\heiti', '楷体': '\\kaishu'}[font];
    const size = [10.5, 12, 14].includes(+d.size) ? +d.size : 12;
    const line = [1.25, 1.5, 2].includes(+d.line) ? +d.line : 1.5;
    const logo = d.logo?.bytes?.length ? d.logo.bytes : null;

    const files = {
      'main.tex': tex`% !TeX program = xelatex
% UTF-8 | 在本目录连续执行两次 xelatex main.tex
\documentclass[UTF8,a4paper,oneside,openany,fontset=fandol,zihao=-4,linespread=1]{ctexbook}
\usepackage[top=${mm(top)}mm,bottom=${mm(bottom)}mm,left=${mm(left)}mm,right=${mm(right)}mm,footskip=10mm]{geometry}
\usepackage{graphicx,adjustbox,amsmath,lmodern,booktabs}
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
  subsection/format = \raggedright\heiti\bfseries\fontsize{14bp}{20bp}\selectfont
}
\setcounter{tocdepth}{1}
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
\chapter{致谢}
在此感谢为研究设计、资料收集和论文修改提供帮助的个人与机构，具体说明各自的贡献。
\end{document}
`,
      'chapters/abstract.tex': tex`\chapter{摘要}
用一两句话界定研究对象和问题，说明这一问题为何值得研究。随后交代所用材料、方法和比较条件，使读者能够判断结论的适用范围。

概括主要发现，尽量给出关键数据或具体证据。最后说明这些发现如何回答研究问题，并指出结论的限制。

\medskip
\noindent{\heiti\bfseries 关键词}\quad 关键词一；关键词二；关键词三

\chapter{ABSTRACT}
State the research question and explain why it matters. Describe the materials, methods, and conditions of the study.

Report the main findings with specific evidence. Explain how the findings answer the question and identify the limits of the conclusions. Keep the figures and terminology consistent with the Chinese abstract.

\medskip
\noindent\textbf{Keywords}\quad keyword one, keyword two, keyword three
`,
      'chapters/01-introduction.tex': tex`\chapter{绪论}
\section{研究背景与意义}
从一个具体问题引出研究背景，界定关键概念。说明该问题影响哪些人或哪些实践，以及解决它的价值。

\section{国内外研究现状}
按研究主题梳理已有工作，比较不同研究采用的证据和方法。引用他人成果时标明出处，例如文献~\cite{book,article}。指出现有证据尚未解决的问题。

\section{研究目标与内容}
提出本文要回答的核心问题，说明研究范围及各章与研究目标之间的关系。
`,
      'chapters/02-methods.tex': tex`\chapter{研究方法}
\section{研究对象}
交代资料或样本的来源、时间范围和筛选标准。若使用了公开数据集，请注明版本和引用来源。

\section{研究设计}
依次说明研究步骤、比较条件与评价指标。以下以样本均值为公式排版示例，使用时请替换为实际的分析方法。
\begin{equation}
  \bar{x}=\frac{1}{n}\sum_{i=1}^{n} x_i
  \label{eq:mean}
\end{equation}
式~\eqref{eq:mean} 中，$n$ 为样本数量，$x_i$ 为第 $i$ 个观测值。
`,
      'chapters/03-results.tex': tex`\chapter{结果与讨论}
\section{主要结果}
按研究问题依次呈现结果。表~\ref{tab:comparison} 给出了比较两组观测结果的示例，填写时请注明计量单位和样本量。

\begin{table}[htbp]
  \centering
  \caption{两组观测结果比较}
  \label{tab:comparison}
  \begin{tabular*}{.84\linewidth}{@{\extracolsep{\fill}}lccc@{}}
    \toprule
    组别 & 样本量 & 均值 & 标准差 \\
    \midrule
    第一组 & 待填 & 待填 & 待填 \\
    第二组 & 待填 & 待填 & 待填 \\
    \bottomrule
  \end{tabular*}
\end{table}

\section{分析与讨论}
解释关键差异，讨论可能的原因和其他解释。将本文结果与已有研究比较，说明条件变化对结论的影响。
`,
      'chapters/04-conclusion.tex': tex`\chapter{结论与展望}
\section{研究结论}
逐一回应绪论中的研究问题。用正文已经呈现的证据概括主要发现，说明研究结果可以应用的条件。

\section{局限与展望}
指出样本、方法或研究条件带来的局限，并提出下一步可以验证的具体问题。
`,
      'chapters/references.tex': tex`% 下列条目仅演示著录格式。请替换为实际引用的文献，并同步修改正文中的引用键。
\begin{thebibliography}{99}
\addcontentsline{toc}{chapter}{\bibname}
\bibitem{book} 作者姓名. 图书题名[M]. 出版地：出版社，出版年.
\bibitem{article} 作者姓名. 论文题名[J]. 刊名，出版年，卷号（期号）：起止页码.
\end{thebibliography}
`,
      'README.md': tex`# 学位论文 LaTeX 模板

## 生成 PDF

解压后，在包含 main.tex 的目录中运行下面两行命令。建议使用带有中文语言包和 Fandol 字体的完整 TeX Live 或 MacTeX。

    xelatex main.tex
    xelatex main.tex

第二次编译会更新目录、引文和交叉引用。也可以将整个 ZIP 上传为 Overleaf 项目，主文件选 main.tex，编译器选 XeLaTeX。

## 编辑论文

- 在 main.tex 顶部修改封面信息、页边距和正文样式。${logo ? '替换根目录的 logo.png 即可更新校徽，图片会按原比例缩放。' : '封面未插入校徽。若需添加，请在根目录放置 logo.png，将空的校徽分区改为下方命令。'}
- 在 chapters/abstract.tex 中填写中英文摘要和关键词。四个带序号的文件对应正文四章。致谢位于 main.tex 末尾。
- 在 chapters/references.tex 中替换参考文献，在正文用 \cite{book} 等命令引用对应条目。当前示例可直接用 XeLaTeX 编译，无需另行运行文献管理工具。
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
  if (typeof module !== 'undefined' && module.exports) module.exports = makeLatex;
})();

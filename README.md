[![ThesisKit · 毕业论文模板生成器与高校模板库](docs/interface/banner.png)](https://magic-fortune.github.io/ThesisKit/)

<p align="center">
  <a href="https://magic-fortune.github.io/ThesisKit/"><img src="docs/interface/start.png" height="39" alt="在线生成模板"></a>&nbsp;
  <a href="https://magic-fortune.github.io/ThesisKit/#library"><img src="docs/interface/browse.png" height="39" alt="浏览高校模板库"></a>&nbsp;
  <a href="https://magic-fortune.github.io/ThesisKit/example.pdf"><img src="docs/interface/pdf.png" height="39" alt="查看样稿 PDF"></a>&nbsp;
  <a href="https://github.com/magic-fortune/ThesisKit/issues/new?template=school.yml"><img src="docs/interface/contribute.png" height="39" alt="补充学校模板"></a>
</p>

**想直接开始写？** 填入校名，选好论文类型，即可下载 Word 文档或 LaTeX 工程。校徽、题目和作者信息都可以后补，生成过程在浏览器内完成。

**学校有指定格式？** 先去 [高校模板库](https://magic-fortune.github.io/ThesisKit/#library) 查找教务处、研究生院或学院的原文件。生成器提供通用版式，提交前请核对本校当年的要求。

## 看一份完整的毕业论文样稿

[![示例论文第 4、5、7、9 页，依次展示可跳转的目录、四级标题、三线表和插图、参考文献](docs/interface/pages.png)](https://magic-fortune.github.io/ThesisKit/example.pdf)

[打开 11 页 PDF 样稿 ↗](https://magic-fortune.github.io/ThesisKit/example.pdf)　·　以「高校图书馆座位利用率研究」为例，从计数到公式，再到图表与结论。校名、人物和观测数据均为示例，定稿前请替换为自己的材料。

| 页码 | 对照学习 |
| :--- | :--- |
| [01 – 03](https://magic-fortune.github.io/ThesisKit/example.pdf#page=1) | 校徽封面、中英文摘要与关键词，前置页用罗马数字编号 |
| [04 – 05](https://magic-fortune.github.io/ThesisKit/example.pdf#page=4) | 三级目录，正文从 **第 1 章 → 1.1 → 1.1.1 → 1.1.1.1** 逐级展开 |
| [06 – 08](https://magic-fortune.github.io/ThesisKit/example.pdf#page=6) | 带编号的公式、三线表、插图和交叉引用，表题在上，图题在下 |
| [09 – 11](https://magic-fortune.github.io/ThesisKit/example.pdf#page=9) | 与正文引文对应的期刊和图书条目、致谢、附录中的原始记录示例 |

## 定制自己的模板

[![ThesisKit 生成器，左侧调整论文信息，右侧实时查看 A4 排版](docs/interface/editor.png)](https://magic-fortune.github.io/ThesisKit/)

选择本科毕业设计、本科毕业论文、硕士或博士学位论文。支持上传 5 MB 以内的 PNG、JPEG、WebP 校徽。在「作者信息」填写院系和指导教师，在「排版设置」调整字体、字号、行距和页边距。

点击目录跳转章节。电脑上把焦点移到预览按钮后，可以按左右方向键翻页。手机上点击「预览论文」即可跳到样稿。点击预览右下角的放大按钮后，可调整阅读比例，点击百分比恢复原始大小。

| 下载 | 怎样使用 |
| --- | --- |
| **Word 文档** · `.docx` | 直接编辑。沿用「标题 1」至「标题 4」添加小节，定稿后右击目录，选择「更新域」→「更新整个目录」。 |
| **Word 模板** · `.dotx` | 在 Word 下载按钮右侧展开菜单选择。适合用相同版式新建多份文档。 |
| **LaTeX 工程** · `.zip` | 整包导入 Overleaf 并选用 XeLaTeX，或解压后运行两遍 `xelatex main.tex`。正文分章存放，插图在 `figures/` 下。 |

## 查找学校已有模板

[![高校模板库，可筛选地区、学位、格式和来源](docs/interface/school-library.png)](https://magic-fortune.github.io/ThesisKit/#library)

目前收录 **101 所高校**，覆盖 28 个省级地区，共 **40 个学校官网入口**和 **66 个 GitHub 项目**。

- 试试输入「桂林电子科技大学」「桂电」或 `GUET`。可按地区、学位、格式和来源组合筛选，并将常用链接收藏到当前浏览器。
- 点击卡片上的「学校官网」或「GitHub」打开原始资源。「用此校名生成」只会将校名带入通用生成器。
- 未找到学校时，可直接搜索 GitHub 公开项目，也欢迎 [推荐一个模板或报告失效链接](https://github.com/magic-fortune/ThesisKit/issues/new?template=school.yml)。

<details>
<summary><strong>隐私与资源来源</strong></summary>

校徽、姓名、学号和论文信息只用于本机预览和生成文件。网站不保存表单，收藏链接存放在浏览器本地。主动点击「搜索 GitHub」时，搜索词会发送到 GitHub。学校与社区模板由原作者维护，请留意年份、学院和各自的许可条款。

[高校资源清单](dist/catalog.js) · [论文示例数据](dist/sample.js) · [网站图片制作记录](docs/artwork.md)

</details>

<details>
<summary><strong>本地运行、测试与部署</strong></summary>

静态站点位于 `dist/`，无需前端构建。在项目根目录运行以下命令后，访问 [本机预览](http://127.0.0.1:8080/)。

```sh
python3 -m http.server 8080 --directory dist --bind 127.0.0.1
```

用 Node.js 22 或更新版本测试导出结果。如需离线版，第二条命令会在项目根目录生成 `ThesisKit.html`。外部资源、在线搜索和 PDF 链接需要网络。

```sh
node --test tests/*.test.cjs
node tools/offline.cjs
```

主分支保留源码和文档，GitHub Pages 从 `gh-pages` 分支的根目录发布 `dist/` 内容。也可将 `dist/` 直接部署到其他静态托管服务。仓库中的 macOS 发布脚本会使用 GitHub CLI 创建或更新公开仓库，运行前请先阅读脚本并核对目标账号。

</details>

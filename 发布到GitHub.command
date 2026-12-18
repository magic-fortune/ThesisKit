#!/bin/zsh -f
# 首次发布、续传或快进更新。仅使用 GitHub 创建接口返回的仓库 ID。
set -eu
setopt PIPE_FAIL
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
if [[ "$(command -v git)" == /usr/bin/git && -x /opt/homebrew/bin/git ]]; then
  export PATH="/opt/homebrew/bin:$PATH"
fi
export GH_HOST=github.com GH_PAGER=cat GIT_TERMINAL_PROMPT=0
unset GH_DEBUG GIT_TRACE GIT_TRACE_CURL GIT_CURL_VERBOSE GIT_DIR GIT_WORK_TREE GIT_INDEX_FILE

function finish {
  if [[ -t 0 && -t 1 ]]; then
    print
    read -r '?按回车键结束。' || true
  fi
}
trap finish EXIT

function stop {
  print -u2 -r -- "发布已停止。$1"
  exit 1
}

function github {
  gh api --hostname github.com "$@"
}

cd -P -- "${0:A:h}"
for tool in git gh curl; do
  command -v "$tool" >/dev/null || stop "找不到 $tool。请先安装 Git、GitHub CLI 和 curl。"
done
[[ -d .git && "$(git rev-parse --show-toplevel)" == "$PWD" ]] || stop '请在原始 ThesisKit Git 仓库中运行此脚本。'
[[ "$(git symbolic-ref --short HEAD)" == main ]] || stop '请先切换到 main 分支。'
changes=$(git status --porcelain) || stop '读取 Git 状态失败。'
[[ -z "$changes" ]] || stop '当前有未提交的修改，请先检查并提交需要公开的内容。'
main_sha=$(git rev-parse --verify 'refs/heads/main^{commit}') || stop '没有找到可发布的 main 提交。'
git cat-file -e "${main_sha}:dist/index.html" 2>/dev/null || stop '缺少已提交的 dist/index.html。'
if git cat-file -e "${main_sha}:.openai" 2>/dev/null; then
  stop '.openai 已纳入版本控制，请先检查公开内容。'
fi

# 只抽取 dist 的提交历史，重复运行可得到同一 SHA，后续更新可直接快进。
pages_sha=$(git subtree split -q --prefix=dist "$main_sha") || stop '无法生成网站分支，请确认已安装 git subtree。'

print '准备将当前 main 分支及提交历史公开到 GitHub，并将 dist 发布到 GitHub Pages。'
if [[ -z "${GH_TOKEN:-}" && -z "${GITHUB_TOKEN:-}" ]] && ! gh auth status --active --hostname github.com >/dev/null 2>&1; then
  print '请按 GitHub CLI 提示在浏览器中登录 GitHub。'
  gh auth login --hostname github.com --git-protocol https --web || stop 'GitHub 登录未完成。'
fi
owner=$(github user --jq .login) || stop '无法确认登录账号，请检查网络和 GitHub 登录状态。'
[[ "$owner" == [a-zA-Z0-9]* && "$owner" != *[^a-zA-Z0-9-]* ]] || stop 'GitHub 账号无效。'
repo="$owner/ThesisKit"
remote="https://github.com/$repo.git"
print -r -- "发布目标为 https://github.com/$repo"
if rules=$(git config --get-regexp '^url\..*\.(pushinsteadof|insteadof)$'); then
  for rule in "${(@f)rules}"; do
    [[ "$remote" != "${rule#* }"* ]] || stop 'Git 配置会改写推送地址。为保护仓库，已取消发布。'
  done
else
  [[ $? == 1 ]] || stop '无法检查 Git 地址配置。'
fi

key=thesiskit.createdRepo
if marker=$(git config --local --get "$key"); then
  repo_id=${marker##* }
  first_sha=${marker#* }
  first_sha=${first_sha% *}
  [[ "$repo_id" == <1-> && "$marker" == "$repo $first_sha $repo_id" && "$first_sha" =~ '^[0-9a-f]{40}$' ]] &&
    git merge-base --is-ancestor "$first_sha" "$main_sha" || stop '本机发布记录与当前账号或提交不匹配，已取消续传。'
  print '找到本机发布记录，正在核实远程仓库。'
else
  [[ $? == 1 ]] || stop '读取本机发布记录失败。'
  # POST 原子创建，重名即失败。绝不从同名仓库查询结果推断所有权。
  created=$(github user/repos --method POST -f name=ThesisKit -f description="毕业论文模板生成器和高校模板库 | Word · LaTeX" -F private=false -F auto_init=false \
    --jq 'select(.private == false) | "\(.full_name) \(.id)"') || stop '创建新仓库失败。请检查网络和权限。如已存在同名仓库，脚本会保留它的全部内容。'
  repo_id=${created##* }
  [[ "$repo_id" == <1-> && "$created" == "$repo $repo_id" ]] || stop '创建响应缺少可核实的仓库 ID，未推送内容。'
  git config --local "$key" "$repo $main_sha $repo_id" || stop '仓库已创建，但无法保存本机发布记录，未推送内容。'
fi

function verify_repo {
  local identity
  identity=$(github "repos/$repo" --jq 'select(.private == false and .permissions.admin == true) | "\(.full_name) \(.id)"') || stop '无法核实仓库，请稍后重新双击脚本。'
  [[ "$identity" == "$repo $repo_id" ]] || stop '仓库 ID、名称、公开状态或管理权限不匹配。'
}

function push_branch {
  local sha=$1 branch=$2
  verify_repo
  # 只允许新建分支或快进更新，禁止改写历史和推送标签。
  git -c credential.helper= -c 'credential.https://github.com.helper=!gh auth git-credential' \
    -c http.followRedirects=false push --no-follow-tags --recurse-submodules=no \
    --no-force "$remote" "${sha}:refs/heads/$branch" \
    || stop "推送 $branch 失败。若网络中断，请稍后重新双击脚本。"
}

print '正在发布 main 和 gh-pages。'
push_branch "$main_sha" main
push_branch "$pages_sha" gh-pages
verify_repo
endpoint="repos/$repo/pages"
function read_pages {
  github "$endpoint" --jq 'select(.build_type == "legacy" and .source.branch == "gh-pages" and .source.path == "/") | .html_url'
}

if ! site=$(read_pages 2>/dev/null); then
  print '正在启用 GitHub Pages。'
  github "$endpoint" --method POST -f build_type=legacy -f 'source[branch]=gh-pages' -f 'source[path]=/' --silent \
    || stop 'GitHub Pages 未能启用。请检查权限或稍后重新双击脚本。'
  site=$(read_pages) || stop '暂时无法读取 Pages 状态，请稍后重新双击脚本。'
fi
[[ "$site" == https://* ]] || stop 'Pages 的发布来源或网址不符合预期，未更改现有设置。'
print -r -- "仓库 https://github.com/$repo"
print -r -- "网站 $site"
# 首页可能未变，连同目录中的脚本和样式一起比对，避免把上次部署当成新版本。
typeset -a assets
assets=(index.html)
files=$(git ls-tree --name-only "$pages_sha")
for asset in "${(@f)files}"; do
  if [[ "$asset" =~ '^[a-zA-Z0-9_-][a-zA-Z0-9_.-]*[.](js|css)$' ]]; then
    assets+=("$asset")
  fi
done
function site_matches {
  local asset served expected url
  for asset in "${assets[@]}"; do
    expected=$(git rev-parse --verify "${pages_sha}:$asset") || return 1
    url="${site%/}/$asset"
    [[ "$asset" != index.html ]] || url="${site%/}/"
    served=$(curl -q --fail --silent --max-time 10 --proto '=https' "$url" | git hash-object --stdin) || return 1
    [[ "$served" == "$expected" ]] || return 1
  done
}

print '正在等待网站上线并校验首页、脚本和样式。'
for attempt in {1..60}; do
  if site_matches; then
    print '发布成功，线上首页和主要资源均与本地提交一致。'
    exit 0
  fi
  sleep 5
done
stop "等待超时，尚未核实部署内容。请稍后重新双击脚本，或查看 https://github.com/$repo/actions"

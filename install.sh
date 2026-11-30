#!/usr/bin/env bash
# 把 Omarchy 能力 bundle 安装到 DeepSeek Harness 的某个 profile。
#
# 安装、启动（`dsh web`）以及选择 dsh 为默认 agent 都由 Omarchy 负责。
# 本脚本只把 bundle 加入启动器所运行的 profile；不会修改 /usr/share/omarchy 下的任何内容。
#
# 用法：./install.sh [选项]
set -euo pipefail

REPO_DIR="$(cd -- "$(dirname -- "$(readlink -f -- "${BASH_SOURCE[0]}")")" && pwd)"
BUNDLE="dsh-omarchy-agent"
PROFILE="${DSH_OMARCHY_PROFILE:-web}"
HEADLESS_PROFILE="${DSH_OMARCHY_HEADLESS_PROFILE:-headless}"

DRY_RUN=false
ASSUME_YES=false
WANT_HEADLESS=false
WANT_DSH_INSTALL=true
PIN_VERSION=""
DSH_VERSION="${DSH_OMARCHY_DSH_VERSION:-}"

say() { printf '%s\n' "$*"; }
warn() { printf '警告：%s\n' "$*" >&2; }
die() { printf '错误：%s\n' "$*" >&2; exit 1; }
run() {
  if $DRY_RUN; then
    printf '[dry-run] %s\n' "$*"
  else
    "$@"
  fi
}

usage() {
  cat <<'EOF'
用法：./install.sh [选项]

把 dsh-omarchy-agent 加入某个 dsh profile。Omarchy 自带的 dsh 启动器运行 `web`
profile，这也是默认目标。如果缺少 dsh，安装脚本会查询最新已发布版本（含预发布版），
并询问是否用 mise 安装；-y 会自动同意。选择 dsh 为默认 agent 仍由 Omarchy 负责。

选项：
  -y, --yes               不询问；缺少 dsh 时直接安装
  -n, --dry-run           只打印将要做的更改，不实际修改任何内容
      --profile <name>    要安装到的 profile（默认：web）
      --version <version> 把 bundle 固定到该 npm 版本（默认：latest）
      --dsh-version <v>   缺少 dsh 时要安装的版本（默认：最新已发布版本，含预发布版）
      --no-install-dsh    绝不安装 dsh；缺少时直接失败
      --headless          同时安装到一次性的 `headless` profile
  -h, --help              显示本帮助

环境变量：
  DSH_OMARCHY_PROFILE           要安装到的 profile（默认：web）
  DSH_OMARCHY_HEADLESS_PROFILE  一次性 profile 名称（默认：headless）
  DSH_OMARCHY_DSH_VERSION       等同于 --dsh-version
EOF
}

while (($#)); do
  case "$1" in
    -y | --yes) ASSUME_YES=true; shift ;;
    -n | --dry-run) DRY_RUN=true; shift ;;
    --profile) PROFILE=${2:?--profile 需要一个值}; shift 2 ;;
    --version | --pin) PIN_VERSION=${2:?--version 需要一个值}; shift 2 ;;
    --dsh-version) DSH_VERSION=${2:?--dsh-version 需要一个值}; shift 2 ;;
    --no-install-dsh) WANT_DSH_INSTALL=false; shift ;;
    --headless) WANT_HEADLESS=true; shift ;;
    -h | --help) usage; exit 0 ;;
    *) die "未知选项：$1（试试 --help）" ;;
  esac
done

if [[ -n $PIN_VERSION && ! $PIN_VERSION =~ ^[0-9A-Za-z._+-]+$ ]]; then
  die "无效版本：$PIN_VERSION"
fi

if [[ -n $DSH_VERSION && ! $DSH_VERSION =~ ^[0-9A-Za-z._+-]+$ ]]; then
  die "无效的 dsh 版本：$DSH_VERSION"
fi

# Quickshell 服务或 systemd 启动的 shell 可能没有继承 mise 的 shim 目录，
# 因此把 dsh 安装可能落到的两个位置放到 PATH 前面。
prepend_tool_paths() {
  local dir
  for dir in "$HOME/.local/bin" "$HOME/.local/share/mise/shims"; do
    [[ -d $dir ]] || continue
    case ":$PATH:" in
    *":$dir:"*) ;;
    *) PATH="$dir:$PATH" ;;
    esac
  done
  export PATH
}

# dsh 目前仍以预发布形式发行，npm 的 `latest` 标签可能落后于 `next`（镜像上甚至没有）。
# 取两个标签中发布时间较新的那个，若只有一个则回退到存在的那个。
detect_latest_dsh_version() {
  local meta="" latest="" next="" latest_time="" next_time=""
  if command -v npm >/dev/null 2>&1; then
    meta="$(npm view @deepseek-ai/dsh time dist-tags --json --fetch-timeout=15000 --fetch-retries=1 2>/dev/null)" || meta=""
  fi
  if [[ -z $meta ]] && command -v curl >/dev/null 2>&1; then
    meta="$(curl -fsSL --max-time 15 'https://registry.npmjs.org/@deepseek-ai%2fdsh' 2>/dev/null)" || meta=""
  fi
  [[ -n $meta ]] || return 1

  if command -v jq >/dev/null 2>&1; then
    latest="$(jq -r '."dist-tags".latest // empty' <<<"$meta" 2>/dev/null || true)"
    next="$(jq -r '."dist-tags".next // empty' <<<"$meta" 2>/dev/null || true)"
    latest_time="$(jq -r --arg v "$latest" '.time[$v] // empty' <<<"$meta" 2>/dev/null || true)"
    next_time="$(jq -r --arg v "$next" '.time[$v] // empty' <<<"$meta" 2>/dev/null || true)"
  else
    latest="$(printf '%s' "$meta" | sed -nE 's/.*"latest"[[:space:]]*:[[:space:]]*"([^"]+)".*/\1/p' | head -n1)"
    next="$(printf '%s' "$meta" | sed -nE 's/.*"next"[[:space:]]*:[[:space:]]*"([^"]+)".*/\1/p' | head -n1)"
  fi

  if [[ -n $next && -n $latest ]]; then
    if [[ -n $next_time && -n $latest_time ]]; then
      # ISO-8601 UTC 时间戳可直接按字符串比较。
      if [[ $next_time > $latest_time ]]; then
        printf '%s\n' "$next"
      else
        printf '%s\n' "$latest"
      fi
      return 0
    fi
    # 没有 jq 时：`next` 就是 dsh 当前发布所用的预发布通道。
    printf '%s\n' "$next"
    return 0
  fi
  if [[ -n $latest ]]; then
    printf '%s\n' "$latest"
    return 0
  fi
  if [[ -n $next ]]; then
    printf '%s\n' "$next"
    return 0
  fi
  return 1
}

install_dsh() {
  local version="$1" answer=""
  command -v mise >/dev/null 2>&1 ||
    die "未安装 dsh $version，且 PATH 上没有 mise。请手动安装：npm install -g @deepseek-ai/dsh@$version"

  # 演练模式不会修改任何内容，因此无需询问；但仍会打印本应执行的安装命令。
  if ! $ASSUME_YES && ! $DRY_RUN; then
    if [[ ! -t 0 ]]; then
      die "PATH 上找不到 dsh。请带 --yes 重新运行以安装 dsh $version，或手动安装：mise use -g npm:@deepseek-ai/dsh@$version"
    fi
    printf '未安装 dsh。是否用 mise 安装最新已发布版本（%s）？[Y/n] ' "$version" >&2
    read -r answer || answer=""
    case "$answer" in
    "" | y | Y | yes | YES) ;;
    *) die "必须使用 dsh。请安装：mise use -g npm:@deepseek-ai/dsh@$version" ;;
    esac
  fi

  say "• 正在用 mise 安装 dsh $version"
  if $DRY_RUN; then
    printf '[dry-run] mise use -g npm:@deepseek-ai/dsh@%s\n' "$version"
    return 0
  fi
  mise use -g "npm:@deepseek-ai/dsh@$version" || die "无法用 mise 安装 dsh $version"
  mise reshim >/dev/null 2>&1 || true
  prepend_tool_paths
  hash -r 2>/dev/null || true
  command -v dsh >/dev/null 2>&1 ||
    die "dsh $version 已安装，但 PATH 上仍找不到。请打开新终端后重新运行本安装脚本。"
}

require_dsh() {
  prepend_tool_paths
  if command -v dsh >/dev/null 2>&1; then
    say "• 已找到 dsh：$(command -v dsh)"
    return 0
  fi

  if ! $WANT_DSH_INSTALL; then
    die "PATH 上找不到 dsh。请用 'mise use -g npm:@deepseek-ai/dsh@<version>' 安装，或去掉 --no-install-dsh 重新运行。"
  fi

  local version="$DSH_VERSION"
  if [[ -z $version ]]; then
    say "• 未安装 dsh；正在查询最新已发布版本"
    version="$(detect_latest_dsh_version)" || version=""
  fi
  [[ -n $version ]] ||
    die "PATH 上找不到 dsh，也无法检测最新已发布版本（可能离线？）。请手动安装：mise use -g npm:@deepseek-ai/dsh@<version>"

  say "• 最新已发布的 dsh 版本：$version"
  install_dsh "$version"

  if $DRY_RUN; then
    say "• 演练模式：跳过安装后的 dsh 检查"
    return 0
  fi
  prepend_tool_paths
  hash -r 2>/dev/null || true
  command -v dsh >/dev/null 2>&1 ||
    die "安装后 PATH 上仍找不到 dsh。请打开新终端后重新运行本安装脚本。"
  say "• 已找到 dsh：$(command -v dsh)"
}

ensure_pnpm() {
  prepend_tool_paths
  if command -v pnpm >/dev/null 2>&1; then
    say "• 已找到 pnpm：$(pnpm --version)"
    return 0
  fi
  command -v mise >/dev/null 2>&1 || die "PATH 上找不到 pnpm，且未安装 mise。dsh 的插件管理器需要 pnpm。"
  say "• 正在用 mise 安装 pnpm（dsh 的插件管理器需要它）"
  run mise use -g pnpm@latest
  run mise reshim || true
  prepend_tool_paths
}

# git 检出目录会跟踪本地改动；npm 安装的副本则按包名添加，
# 这样 profile 拥有自己的副本，包管理器的 prune 不会破坏链接。
# 检出目录跟踪本地改动；npm 安装的副本使用包名，除非 --version 固定了某个版本。
bundle_spec() {
  if [[ -n $PIN_VERSION ]]; then
    printf '%s@%s\n' "$BUNDLE" "$PIN_VERSION"
    return
  fi
  if [[ -d "$REPO_DIR/.git" ]]; then
    printf '%s\n' "$REPO_DIR"
  else
    printf '%s\n' "$BUNDLE"
  fi
}

install_bundle() {
  local profile="$1" spec
  spec="$(bundle_spec)"
  if [[ -d "$HOME/.dsh/profiles/$profile" ]]; then
    say "• profile '$profile' 已存在"
  else
    say "• dsh 将用自带模板初始化 profile '$profile'"
  fi
  say "• 正在把 $spec 加入 profile '$profile'"
  run dsh plugin --profile "$profile" add "$spec"
}

# 当 Omarchy 原生支持落地时，omarchy-default-agent 会加入 dsh 分支；
# 在那之前，它的用法提示行是可靠的判断依据。
supports_dsh_default_agent() {
  local bin
  bin="$(command -v omarchy-default-agent 2>/dev/null)" || return 1
  grep -qw dsh "$bin" 2>/dev/null
}

main() {
  say "dsh-omarchy-agent 安装脚本"
  say "仓库目录：$REPO_DIR"
  say ""

  require_dsh
  ensure_pnpm
  install_bundle "$PROFILE"
  $WANT_HEADLESS && install_bundle "$HEADLESS_PROFILE"

  say ""
  say "完成。用以下命令启动 DeepSeek Harness：dsh web"
  if supports_dsh_default_agent; then
    say "把它设为默认 agent：  omarchy default agent dsh"
  else
    say "当前 Omarchy 尚未列出 dsh（#14455/#14040）；等它支持后执行："
    say "    omarchy default agent dsh"
  fi
}

main

#!/usr/bin/env bash
# 移除 dsh-omarchy-agent bundle，以及旧版本留下的所有产物。
#
# 现在 bundle 就是整个集成：dsh 启动器、默认 agent 条目和 agents 面板都由 Omarchy 负责。
# 本脚本从安装过它的 profile 中移除 bundle，并清理本项目旧版本写入的 shim、启动器以及
# shell/编辑器中的配置块。
#
# 用法：./uninstall.sh [选项]
set -euo pipefail

BUNDLE="dsh-omarchy-agent"
PROFILES=(
  "${DSH_OMARCHY_PROFILE:-web}"
  "${DSH_OMARCHY_HEADLESS_PROFILE:-headless}"
  omarchy
  omarchy-headless
  tui
)

CONFIG_HOME="${XDG_CONFIG_HOME:-$HOME/.config}"
STATE_HOME="${XDG_STATE_HOME:-$HOME/.local/state}"
AGENT_FILE="$CONFIG_HOME/omarchy/defaults/agent"
MENU_FILE="$CONFIG_HOME/omarchy/extensions/omarchy-menu.jsonc"
ENVD_FILE="$CONFIG_HOME/environment.d/50-dsh-omarchy-agent.conf"
FISH_CONF="$CONFIG_HOME/fish/conf.d/dsh-omarchy-agent.fish"
LAUNCHER_DEST="$HOME/.local/bin/dsh-agent"
SHIM_DIR="$HOME/.local/share/dsh-omarchy-agent/bin"
SHARE_DIR="$HOME/.local/share/dsh-omarchy-agent"
STATE_DIR="$STATE_HOME/dsh-omarchy-agent"
HYPR_BINDINGS="$HOME/.config/hypr/bindings.lua"
BASHRC="$HOME/.bashrc"

SH_BEGIN_MARK="# dsh-omarchy-agent: begin"
SH_END_MARK="# dsh-omarchy-agent: end"
PATH_BEGIN_MARK="# dsh-omarchy-agent path: begin"
PATH_END_MARK="# dsh-omarchy-agent path: end"
LUA_BEGIN_MARK="-- dsh-omarchy-agent: begin"
LUA_END_MARK="-- dsh-omarchy-agent: end"

DRY_RUN=false
ASSUME_YES=false
WANT_DSH=false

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
用法：./uninstall.sh [选项]

从 dsh 的各个 profile 中移除 dsh-omarchy-agent，并删除本项目旧版本写入的产物
（shim、启动器、shell 与 Hyprland 配置块）。

选项：
  -y, --yes        不询问（非交互模式）
  -n, --dry-run    只打印将要做的更改，不实际修改任何内容
      --remove-dsh 同时移除由 mise 安装的 dsh 工具（现在由 Omarchy 负责）
  -h, --help       显示本帮助
EOF
}

while (($#)); do
  case "$1" in
    -y | --yes) ASSUME_YES=true; shift ;;
    -n | --dry-run) DRY_RUN=true; shift ;;
    --remove-dsh) WANT_DSH=true; shift ;;
    -h | --help) usage; exit 0 ;;
    *) die "未知选项：$1（试试 --help）" ;;
  esac
done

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

remove_blocks() {
  local file="$1" begin="$2" end="$3"
  [[ -f $file ]] || return 0
  grep -qF -- "$begin" "$file" || return 0
  if $DRY_RUN; then
    printf '[dry-run] 从 %s 移除标记的配置块\n' "$file"
    return 0
  fi
  awk -v b="$begin" -v e="$end" '
    $0 == b { skip = 1; next }
    $0 == e { skip = 0; next }
    !skip { print }
  ' "$file" >"$file.tmp"
  mv "$file.tmp" "$file"
  say "• 已从 $file 移除配置块"
}

remove_bundle() {
  local name="$1"
  [[ -d "$HOME/.dsh/profiles/$name" ]] || return 0
  prepend_tool_paths
  command -v dsh >/dev/null 2>&1 || {
    warn "PATH 上找不到 dsh；不改动 profile '$name'"
    return 0
  }
  say "• 正在从 profile '$name' 移除 $BUNDLE"
  run dsh plugin --profile "$name" remove "$BUNDLE" || warn "无法更新 profile '$name'"
}

remove_our_backup() {
  local file="$1"
  [[ -f $file ]] || return 0
  grep -qE 'dsh-omarchy-agent|setup\.default\.agent\.dsh' "$file" 2>/dev/null || return 0
  run rm -f "$file"
  $DRY_RUN || say "• 已移除 $file"
}

legacy_cleanup() {
  local file

  for file in "$LAUNCHER_DEST" "$ENVD_FILE" "$FISH_CONF"; do
    if [[ -e $file ]]; then
      run rm -f "$file"
      $DRY_RUN || say "• 已移除 $file"
    fi
  done
  for dir in "$SHARE_DIR" "$STATE_DIR"; do
    if [[ -d $dir ]]; then
      run rm -rf "$dir"
      $DRY_RUN || say "• 已移除 $dir"
    fi
  done

  # 旧安装脚本会在用户的菜单扩展里合并一行。
  if [[ -f $MENU_FILE ]] && grep -q 'setup\.default\.agent\.dsh' "$MENU_FILE"; then
    if $DRY_RUN; then
      printf '[dry-run] 从 %s 移除 dsh 行\n' "$MENU_FILE"
    else
      sed -i '/setup\.default\.agent\.dsh/d' "$MENU_FILE"
      say "• 已从 $MENU_FILE 移除 dsh 行"
    fi
  fi

  remove_blocks "$BASHRC" "$SH_BEGIN_MARK" "$SH_END_MARK"
  remove_blocks "$BASHRC" "$PATH_BEGIN_MARK" "$PATH_END_MARK"
  remove_blocks "$HYPR_BINDINGS" "$LUA_BEGIN_MARK" "$LUA_END_MARK"

  remove_our_backup "$BASHRC.bak"
  remove_our_backup "$HYPR_BINDINGS.bak"
  remove_our_backup "$MENU_FILE.bak"

  # 从当前会话的 PATH 中移除旧的 shim 目录。
  if ! $DRY_RUN && command -v systemctl >/dev/null 2>&1 && systemctl --user show-environment >/dev/null 2>&1; then
    local session_path cleaned
    session_path="$(systemctl --user show-environment | sed -n 's/^PATH=//p')"
    cleaned="$(printf '%s' "$session_path" | tr ':' '\n' | grep -vxF "$SHIM_DIR" | paste -sd: -)"
    systemctl --user set-environment PATH="$cleaned" >/dev/null 2>&1 || true
    if command -v dbus-update-activation-environment >/dev/null 2>&1; then
      PATH="$cleaned" dbus-update-activation-environment --systemd PATH >/dev/null 2>&1 || true
    fi
  fi

  if [[ -f $HYPR_BINDINGS ]] && command -v hyprctl >/dev/null 2>&1 && hyprctl version >/dev/null 2>&1; then
    $DRY_RUN || hyprctl reload >/dev/null 2>&1 || true
  fi
}

remove_dsh() {
  $WANT_DSH || return 0
  command -v mise >/dev/null 2>&1 || {
    warn "未找到 mise；保留 dsh 不动"
    return 0
  }
  if ! mise ls 2>/dev/null | grep -qE '^npm:@deepseek-ai/dsh[[:space:]]'; then
    say "• dsh 不是由 mise 管理的；保留不动"
    return 0
  fi
  warn "Omarchy 把 dsh 声明为惰性工具；移除后下次启动会重新安装它。"
  run mise unuse -g npm:@deepseek-ai/dsh || true
  run mise uninstall npm:@deepseek-ai/dsh || true
  run mise reshim || true
}

main() {
  say "dsh-omarchy-agent 卸载脚本"
  say ""

  for profile in "${PROFILES[@]}"; do
    remove_bundle "$profile"
  done
  legacy_cleanup
  remove_dsh

  # default-agent 文件归 Omarchy 所有。不要动它，只提示对应命令，
  # 让切换 agent 仍然只是一个有文档说明的步骤。
  if [[ -r $AGENT_FILE ]] && [[ "$(head -n1 "$AGENT_FILE")" == dsh ]]; then
    say ""
    say "dsh 仍是 Omarchy 的默认 agent。切换命令：omarchy default agent <name>"
  fi

  say ""
  say "完成。如果它当初是作为 Omarchy 插件安装的，也请移除该插件："
  say "    omarchy plugin remove dsh-omarchy-agent"
}

main

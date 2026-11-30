<p align="center"><img src="https://raw.githubusercontent.com/yorelog/dsh-omarchy-agent/main/docs/banner.png" width="100%" alt="The Dsh Omarchy Agent Banner"></p>

<p align="center"><img src="https://raw.githubusercontent.com/yorelog/dsh-omarchy-agent/main/icon.svg" width="96" height="96" alt="dsh-omarchy-agent icon"></p>

# dsh-omarchy-agent

[![Build](https://github.com/zuelwyw/dsh-omarchy-agent/actions/workflows/ci.yml/badge.svg)](https://github.com/zuelwyw/dsh-omarchy-agent/actions/workflows/ci.yml)

简体中文（zuelwyw fork）| [上游英文原版](https://github.com/yorelog/dsh-omarchy-agent/blob/main/README.md)

> 本 fork 只通过 **GitHub / git** 分发，不发布到 npm。基于上游 `yorelog/dsh-omarchy-agent` 改造：全界面简体中文；点击卡片优先复用已打开的 DSH 窗口，而不是每次新开。

**让 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 真正会用你的 Omarchy 桌面。**

coding agent 很会写代码，却看不见桌面。这个插件把实时桌面、真实的 Omarchy 命令、它们背后的文档与源码，以及一个顶栏面板交给 `dsh`。

## 你会得到

- **它读得懂现场。** 最近的报错、系统负载与内存、你最近用过的程序，以及当前项目，都是实时读取。
- **它找得到真正的命令。** `omarchy_catalog` 搜索 `omarchy commands --json`，用真实存在的路由，而不是编一个。
- **它读得到 Omarchy 的源码。** `omarchy_source` 在文档、agent skill、shell 源码和配置里带行号检索，再用 `read` 打开文件。
- **它把 harness 放在手边。** 顶栏面板显示 dsh web 服务器、CLI 版本、默认 agent、权限模式、工作目录、会话数、DeepSeek 用量，以及上面这些实时信号。
- **面板双向可读。** `omarchy_panel` 把同一组卡片交给 dsh；点卡片会复制上下文，并优先**聚焦已打开的 DSH 浏览器/独立窗口**，没有匹配窗口时才新开一个。
- **它只查看，不接管。** 桌面、插件、agent 和用量的检查都是只读的；安装 dsh、选择默认 agent、启用插件仍由你决定。
- **卡片，不是 JSON。** 工具结果在 dsh web 会话里显示成小的 Omarchy 卡片，文案随 DSH 界面语言（进而随 Omarchy 语言）自动切换。

## 安装（从本 fork 的 git 仓库）

两部分分开安装，缺一不可。

### 1. DSH bundle（工具 + 提示词 + Web 卡片）

```sh
dsh plugin --profile web add https://github.com/zuelwyw/dsh-omarchy-agent
```

安装完成后**重启一次 `dsh web`**，让它加载新的插件模块。若要从原版切换回来，先
`dsh plugin --profile web remove dsh-omarchy-agent`，再装回原版包即可。

### 2. Omarchy 顶栏面板

```sh
omarchy plugin add https://github.com/zuelwyw/dsh-omarchy-agent --enable
omarchy plugin enable dsh-omarchy-agent right   # 放到右侧
```

bar 插件和 dsh bundle 是分开的：启用面板不会安装 bundle，所以两步都要做。
保存插件文件后 Omarchy shell 会自动热重载；必要时运行 `omarchy-shell shell reloadPlugins`。

> 注意：本 fork 与原版使用相同的插件 id（`dsh-omarchy-agent`，bundle 行也是 `omarchy-agent`），
> 因此是**替换关系，不能同时安装**。不要把两个来源的 bundle 同时加进同一个 profile。

## 使用

在 dsh web 里直接问：

```text
现在桌面上什么在报错？
bar 为什么崩了？
Omarchy 换壁纸用哪些命令？
BarIconButton 的文档在哪？
我的默认 agent 是谁？
怎么把 agents 小组件移到右边？
```

或者点顶栏的 DeepSeek Harness 图标：

- **左键** 打开 harness 面板。
- **右键** 打开 dsh web UI。
- **中键** 打开带 dsh CLI 的终端。

面板会开在图标下方。如果端口已经被另一个 `dsh web` 占用，它会显示 **External**（外部），并禁用自己的 Start/Stop，而不是再启动一个服务器。

面板里的卡片都能点。点 **负载**、**错误**、**最近应用**、**项目** 或任意卡片，面板会把该信号的上下文复制到剪贴板，并优先聚焦已经打开的 DSH 浏览器窗口或独立 Web App 窗口；没有匹配窗口时才新开一个。用 `Win+V`（或你的剪贴板快捷键）粘贴，改完再发送。面板不会替你发送，也不会自动新建会话。普通「打开 Web UI」不会碰剪贴板。

## 设置

面板会读取 `shell.json` 里的几个设置：

| 设置 | 默认值 | 作用 |
|---|---|---|
| `port` | `3080` | Web UI 端口。 |
| `permissionMode` | `danger-full-access` | 托管 server 的权限模式。 |
| `workingDirectory` | `~/Work` | 新会话的起始目录。 |
| `refreshIntervalSec` | `10` | 面板打开时的刷新间隔。 |

要改插件配置，编辑 `~/.dsh/profiles/web/cordis.patch.yml`：

```yaml
- id: omarchy-agent
  config:
    privilegedTokens: [sudo, pacman]
```

`privilegedTokens` 默认为空，因为 Omarchy 以 full access 启动 agent。

## 许可证

MIT

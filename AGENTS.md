# AGENTS.md

Guidance for AI coding agents (dsh, pi, Claude Code, etc.) working on this
repository. Follow this before changing code, tests, or release metadata.

## What this repository is

`dsh-omarchy-agent` teaches [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)
(`dsh`) to use an [Omarchy](https://omarchy.org/) desktop. It ships two halves:

1. **A dsh bundle** (Cordis plugin) — `src/` compiled to committed `lib/`,
   registered into a profile by `cordis.patch.yml`. This is what gives dsh the
   Omarchy tools, the safety guard, and the conventions prompt.
2. **An Omarchy bar panel** — `integration/DshPanel.qml` (the widget) plus
   `manifest.json` (Omarchy plugin metadata). Installed separately with
   `omarchy plugin add`.

The bundle is read-only by design: tools inspect the desktop, the guard
protects `/usr/share/omarchy`, and the prompt teaches boundaries. The only
mutating actions are `omarchy_theme set` and `omarchy_hypr reload`.

## Layout

```
src/                      TypeScript source of the dsh bundle
  index.ts                Cordis plugin entry (name, inject, apply)
  config.ts               plugin Config schema (omarchyBin, protectedPath, ...)
  tools.ts                registers the 10 Omarchy tools
  guard.ts                tools/pre-execute gate (package ownership + opt-in approvals)
  prompt.ts               system-prompt conventions section
  source.ts               omarchy_source read-only source search
  inspect.ts              omarchy_agent / omarchy_plugin / omarchy_shell / omarchy_panel
  exec.ts                 run() helper (no shell, bounded outcome)
  client/                 browser half (web cards)
lib/                      COMMITTED build output; must match src/
integration/              Omarchy bar widget
  DshPanel.qml            the bar icon + panel (web/CLI lifecycle, signals)
  DshMark.qml             icon glyph
scripts/                  build + keyless smoke tests + version sync
cordis.patch.yml          bundle patch: inserts `omarchy-agent` into a profile
manifest.json             Omarchy plugin manifest (bar-widget)
install.sh / uninstall.sh installer (adds the bundle to a dsh profile)
.github/workflows/        ci.yml (checks) + publish.yml (staged publish)
```

## Commands

```sh
mise run install      # npm install
mise run build        # tsc + client bundle -> lib/
mise run typecheck    # tsc --noEmit
mise run test         # build + smoke-test + source-test + smoke-client
```

`mise run test` is the gate; run it before committing. The three tests are
keyless — they load the built `lib/` and verify registration, guard decisions,
source search, and client wiring without a model or an installed Omarchy.

## Invariants (CI enforces these; do not break them)

- **`lib/` is committed and must match `src/`.** `ci.yml` runs
  `git diff --exit-code -- lib` after a rebuild. Always run the build and
  commit the regenerated `lib/` with any `src/` change.
- **`package.json` and `manifest.json` versions stay in sync.**
  `scripts/bump-manifest.mjs` (the `version` lifecycle script) copies the
  version, but see the release gotcha below — it is not committed automatically.
- **No service entry point.** The smoke test asserts
  `manifest.kinds === ['bar-widget']` and no `entryPoints.service`; the plugin
  must not mount a service on load.
- **Exactly 10 tools, 1 prompt section, 1 guard.** The smoke test asserts the
  tool list in order: `omarchy_status`, `omarchy_catalog`, `omarchy_theme`,
  `omarchy_hypr`, `omarchy_diagnose`, `omarchy_source`, `omarchy_agent`,
  `omarchy_plugin`, `omarchy_shell`, `omarchy_panel`.

## Safety boundary

Never edit `/usr/share/omarchy/` — it is package-owned and overwritten on
update. The guard denies writes into it (and read-only shell one-liners that
invoke `sed`/`awk`/`python`/`node`/`perl`), routing agents to `omarchy_source`
and the `read` tool. User changes go under `~/.config/omarchy` and
`~/.config/hypr`.

When the request is *end-user Omarchy customization*, load the Omarchy skill
(`/usr/share/omarchy/default/agents/skills/omarchy/`); it is the authoritative
procedure. This repository is the plugin's source, not the Omarchy source.

## The tools (what each contributes)

| Tool | Purpose |
|---|---|
| `omarchy_status` | distro, theme, Hyprland version, monitors/workspaces/activewindow, failed units |
| `omarchy_catalog` | search `omarchy commands --json`; drill into a route's `--help --json` |
| `omarchy_theme` | list / current / set themes |
| `omarchy_hypr` | read Hyprland state as JSON; reload + `hyprctl configerrors` |
| `omarchy_diagnose` | coredumpctl, failed units, and the `omarchy-debug` log |
| `omarchy_source` | search Omarchy docs, skills, and shell source with line numbers |
| `omarchy_agent` | default agent, dsh support/install, usage records |
| `omarchy_plugin` | list / validate shell plugins |
| `omarchy_shell` | shell IPC: plugins, config, bar geometry |
| `omarchy_panel` | the bar panel's signals and clickable cards |

The prompt section (`dsh-omarchy-agent:conventions`) teaches the read-only
boundary, "use the catalog/source before guessing", the package-ownership rule,
and Hyprland reload+validate and unbind-before-rebind.

## Commit and release

This fork publishes only to GitHub Releases and git installs; **do not run
`npm publish` or `npm stage publish`**. The `release.yml` workflow creates a
GitHub Release from a `v*` tag.

Conventional commits: `feat(scope)`, `fix(scope)`, `docs`, `chore(release): X.Y.Z`.

Release steps (version `X.Y.Z`):

```sh
mise run test                       # must pass; rebuilds lib/
npm version X.Y.Z --no-git-tag-version   # updates package.json + package-lock.json only
# Then update manifest.json version to X.Y.Z by hand.
git add -A && git commit -m "chore(release): X.Y.Z"
git tag vX.Y.Z
git push origin main --tags
```

Verify the GitHub Release workflow:

```sh
gh run list --workflow="GitHub Release" --limit 3
```

Installation from this fork is documented in README.md: the bar plugin and the
DSH bundle both come from the git tag/repository, not npm.

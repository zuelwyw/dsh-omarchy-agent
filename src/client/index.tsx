/**
 * dsh-omarchy-agent 的浏览器端：为 Omarchy 工具渲染紧凑卡片。
 *
 * 注册到 dsh web 客户端的 `tool.call.toolview` 插槽。Host 端负责注册并执行工具；
 * 这里只展示已经结束的结果，原始 JSON 收在折叠区域里。
 *
 * 可见文案通过 DSH 的 locale 服务注册 `zh`/`en` 两套字典，随 DSH 界面语言切换；
 * 当前机器所用语言由 Omarchy 决定（QML 面板通过 integration/i18n 跟随同一语言），
 * 因此卡片也会跟随 Omarchy 的语言。若需要接入 Omarchy 独有的语言来源，
 * 扩展点就是下方 `LOCALE_NS` 字典注册处或 Host 工具新增的只读语言方法。
 */
import type { CSSProperties, ReactNode } from 'react'
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type { ToolCallViewProps } from '@deepseek-ai/dsh-client-ui-tool/client'
import type { Translate } from './locale.js'

/**
 * 客户端插件在 `apply` 运行前所需的服务。
 * 注意：locale 由 shell 提供，我们通过 ctx.get 读取，不加入 inject 列表，
 * 以保持 smoke-client 断言的 inject === ['slots'] 不变。
 */
export const inject = ['slots']

const TOOLS = [
  'omarchy_status',
  'omarchy_catalog',
  'omarchy_theme',
  'omarchy_hypr',
  'omarchy_diagnose',
  'omarchy_source',
  'omarchy_agent',
  'omarchy_plugin',
  'omarchy_shell',
  'omarchy_panel',
] as const

/** locale 命名空间；与 DSH 语言设置联动。 */
const LOCALE_NS = 'dsh-omarchy-agent'

type Dict = Record<string, string>

/** 简体中文文案（默认）。 */
const zh: Dict = {
  'label.omarchy_status': 'Omarchy 状态',
  'label.omarchy_catalog': 'Omarchy 命令',
  'label.omarchy_theme': 'Omarchy 主题',
  'label.omarchy_hypr': 'Hyprland',
  'label.omarchy_diagnose': 'Omarchy 诊断',
  'label.omarchy_source': 'Omarchy 源码',
  'label.omarchy_agent': 'Omarchy Agent',
  'label.omarchy_plugin': 'Omarchy 插件',
  'label.omarchy_shell': 'Omarchy Shell',
  'label.omarchy_panel': 'Harness 面板',
  'status.running': '执行中…',
  'status.reading': '正在读取 Omarchy 状态…',
  'status.failed': '失败',
  'status.toolFailed': '工具执行失败。',
  'summary.display_one': '1 个显示器',
  'summary.displays': '{count} 个显示器',
  'summary.command_one': '1 条命令',
  'summary.commands': '{count} 条命令',
  'summary.changed': '已更改',
  'summary.notChanged': '未更改',
  'summary.themes': '{count} 个主题',
  'summary.state': '状态',
  'summary.crash_one': '1 次崩溃',
  'summary.crashes': '{count} 次崩溃',
  'summary.failedUnit_one': '1 个失败单元',
  'summary.failedUnits': '{count} 个失败单元',
  'summary.match_one': '1 条匹配',
  'summary.matches': '{count} 条匹配',
  'summary.file_one': '1 个文件',
  'summary.files': '{count} 个文件',
  'summary.usageRecord_one': '1 条用量记录',
  'summary.usageRecords': '{count} 条用量记录',
  'summary.none': '无',
  'summary.default': '默认：{agent} · dsh {state}',
  'summary.supported': '受支持',
  'summary.notListed': '未列出',
  'summary.valid': '有效',
  'summary.invalid': '无效',
  'summary.plugin_one': '1 个插件',
  'summary.plugins': '{count} 个插件',
  'summary.activate': '激活 {id}',
  'summary.panelSignals': '面板信号',
  'body.noData': '没有结果数据。',
  'body.noCommands': '没有匹配的命令。',
  'body.theme': '主题',
  'body.hyprland': 'Hyprland',
  'body.displays': '显示器',
  'body.workspaces': '工作区',
  'body.activeWindow': '活动窗口',
  'body.failedUserUnits': '失败的用户单元',
  'body.action': '操作',
  'body.changed': '已更改',
  'body.target': '目标',
  'body.entries': '条目',
  'body.crashes': '崩溃',
  'body.failedUnits': '失败单元',
  'body.default': '默认',
  'body.dshListed': 'dsh 已列出',
  'body.dshInstalled': 'dsh 已安装',
  'body.usageCollector': '用量采集器',
  'body.agentsPanel': 'Agents 面板',
  'body.valid': '有效',
  'body.path': '路径',
  'body.enabled': '已启用',
  'body.disabled': '已禁用',
  'body.rawJson': '原始 JSON',
}

/** 英文文案；作为 DSH 英文界面下的回退字典。 */
const en: Dict = {
  'label.omarchy_status': 'Omarchy status',
  'label.omarchy_catalog': 'Omarchy commands',
  'label.omarchy_theme': 'Omarchy theme',
  'label.omarchy_hypr': 'Hyprland',
  'label.omarchy_diagnose': 'Omarchy diagnostics',
  'label.omarchy_source': 'Omarchy source',
  'label.omarchy_agent': 'Omarchy agents',
  'label.omarchy_plugin': 'Omarchy plugins',
  'label.omarchy_shell': 'Omarchy shell',
  'label.omarchy_panel': 'Harness panel',
  'status.running': 'running…',
  'status.reading': 'Reading Omarchy state…',
  'status.failed': 'failed',
  'status.toolFailed': 'The tool failed.',
  'summary.display_one': '1 display',
  'summary.displays': '{count} displays',
  'summary.command_one': '1 command',
  'summary.commands': '{count} commands',
  'summary.changed': 'changed',
  'summary.notChanged': 'not changed',
  'summary.themes': '{count} themes',
  'summary.state': 'state',
  'summary.crash_one': '1 crash',
  'summary.crashes': '{count} crashes',
  'summary.failedUnit_one': '1 failed unit',
  'summary.failedUnits': '{count} failed units',
  'summary.match_one': '1 match',
  'summary.matches': '{count} matches',
  'summary.file_one': '1 file',
  'summary.files': '{count} files',
  'summary.usageRecord_one': '1 usage record',
  'summary.usageRecords': '{count} usage records',
  'summary.none': 'none',
  'summary.default': 'default: {agent} · dsh {state}',
  'summary.supported': 'supported',
  'summary.notListed': 'not listed',
  'summary.valid': 'valid',
  'summary.invalid': 'invalid',
  'summary.plugin_one': '1 plugin',
  'summary.plugins': '{count} plugins',
  'summary.activate': 'activate {id}',
  'summary.panelSignals': 'panel signals',
  'body.noData': 'No result data.',
  'body.noCommands': 'No matching commands.',
  'body.theme': 'Theme',
  'body.hyprland': 'Hyprland',
  'body.displays': 'Displays',
  'body.workspaces': 'Workspaces',
  'body.activeWindow': 'Active window',
  'body.failedUserUnits': 'Failed user units',
  'body.action': 'Action',
  'body.changed': 'Changed',
  'body.target': 'Target',
  'body.entries': 'Entries',
  'body.crashes': 'Crashes',
  'body.failedUnits': 'Failed units',
  'body.default': 'Default',
  'body.dshListed': 'dsh listed',
  'body.dshInstalled': 'dsh installed',
  'body.usageCollector': 'Usage collector',
  'body.agentsPanel': 'Agents panel',
  'body.valid': 'Valid',
  'body.path': 'Path',
  'body.enabled': 'enabled',
  'body.disabled': 'disabled',
  'body.rawJson': 'Raw JSON',
}

/** 未注入 locale 服务时的安全回退，保证卡片始终有中文文案。 */
const fallbackT = (key: string, params?: Record<string, string | number>): string => {
  const template = zh[key] ?? key
  return params ? template.replace(/\{(\w+)\}/g, (_m, name: string) => (name in params ? String(params[name]) : _m)) : template
}

/**
 * 为每个工具名注册一个视图。未注册的名字继续使用通用工具卡片，因此这里是增量式的。
 * 字典通过 locale 服务注册，语言由 DSH（进而由 Omarchy）决定。
 * @param ctx - 带有 `slots` 与 `locale` 的客户端根上下文。
 */
export function apply(ctx: Context): void {
  // locale 是 shell 提供的基础服务：用 ctx.get 读取，避免改变 smoke-client 断言的 inject 列表。
  // 某些精简宿主（含 smoke 测试）没有 get，此时回退到内置的中文常量。
  const locale = typeof ctx.get === 'function' ? (ctx.get('locale') as typeof ctx.locale | undefined) : undefined
  const t: Translate = locale && typeof locale.bind === 'function' ? locale.bind(LOCALE_NS) : fallbackT
  // 已注册字典后不可重复注册同一个 (ns, locale)：用 effect 的 disposer 保证卸载时清理。
  if (locale && typeof ctx.effect === 'function') {
    ctx.effect(() => locale.register(LOCALE_NS, { zh, en }), 'dsh-omarchy-agent: card dictionaries')
  }
  for (const tool of TOOLS) {
    ctx.slots.inject('tool.call.toolview', () =>
      ctx.slots.register({ name: 'tool.call.toolview', key: tool, inject: () => ({ t }) }, (props: ToolCallViewProps & { t?: Translate }) =>
        OmarchyToolRow(props, props.t ?? t),
      ),
    )
  }
}

type Json = Record<string, unknown>

function asRecord(value: unknown): Json | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Json) : undefined
}

function asArray(value: unknown): readonly unknown[] {
  return Array.isArray(value) ? value : []
}

function str(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined
}

function num(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

function parseJson(text: string): unknown {
  if (text.length === 0) return undefined
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

function resultText(content: readonly unknown[]): string {
  const parts: string[] = []
  for (const item of content) {
    const block = asRecord(item)
    if (block?.type === 'text' && typeof block.text === 'string') parts.push(block.text)
  }
  return parts.join('\n').trim()
}

function OmarchyToolRow(props: ToolCallViewProps, t: Translate) {
  const label = t(`label.${props.toolName}`)

  if (props.phase !== 'result') {
    return (
      <Card label={label} summary={t('status.running')}>
        <div style={muted}>{t('status.reading')}</div>
      </Card>
    )
  }

  const block = props.block
  if (block.isError || block.error !== undefined) {
    const reason = block.error?.reason ?? block.error?.name ?? t('status.toolFailed')
    return (
      <Card label={label} summary={block.error?.code ?? t('status.failed')} tone="error">
        <div style={muted}>{reason}</div>
      </Card>
    )
  }

  const text = resultText(block.content)
  const value = parseJson(text)
  return (
    <Card label={label} summary={summaryOf(props.toolName, value, t)}>
      <Body tool={props.toolName} value={value} text={text} t={t} />
    </Card>
  )
}

function countLabel(count: number, oneKey: string, manyKey: string, t: Translate): string {
  return count === 1 ? t(oneKey) : t(manyKey, { count })
}

function summaryOf(tool: string, value: unknown, t: Translate): string | undefined {
  const v = asRecord(value)
  if (v === undefined) return undefined
  switch (tool) {
    case 'omarchy_status': {
      const theme = str(v.theme)
      const monitors = asArray(v.monitors).length
      return [theme, monitors > 0 ? countLabel(monitors, 'summary.display_one', 'summary.displays', t) : undefined]
        .filter((part) => part !== undefined)
        .join(' · ') || undefined
    }
    case 'omarchy_catalog': {
      const count = num(v.count) ?? asArray(v.commands).length
      return countLabel(count, 'summary.command_one', 'summary.commands', t)
    }
    case 'omarchy_theme': {
      if (str(v.action) === 'set') return str(v.theme) ?? (v.changed === true ? t('summary.changed') : t('summary.notChanged'))
      if (str(v.action) === 'list') return t('summary.themes', { count: asArray(v.themes).length })
      return str(v.theme)
    }
    case 'omarchy_hypr': {
      const target = str(v.target) ?? t('summary.state')
      const data = asArray(v.data)
      return data.length > 0 ? `${target} · ${data.length}` : target
    }
    case 'omarchy_diagnose': {
      const crashes = asArray(v.crashes).length
      const failed = asArray(v.systemUnits).length + asArray(v.userUnits).length
      return `${countLabel(crashes, 'summary.crash_one', 'summary.crashes', t)} · ${countLabel(failed, 'summary.failedUnit_one', 'summary.failedUnits', t)}`
    }
    case 'omarchy_source': {
      const matches = asArray(v.matches).length
      if (matches > 0) return countLabel(matches, 'summary.match_one', 'summary.matches', t)
      const files = asArray(v.files).length
      return countLabel(files, 'summary.file_one', 'summary.files', t)
    }
    case 'omarchy_agent': {
      if (str(v.action) === 'usage') {
        const count = num(v.count) ?? asArray(v.records).length
        return countLabel(count, 'summary.usageRecord_one', 'summary.usageRecords', t)
      }
      const agent = str(v.defaultAgent) || t('summary.none')
      return t('summary.default', {
        agent,
        state: v.supportsDsh === true ? t('summary.supported') : t('summary.notListed'),
      })
    }
    case 'omarchy_plugin': {
      if (str(v.action) === 'validate') return v.ok === true ? t('summary.valid') : t('summary.invalid')
      const count = num(v.count) ?? asArray(v.plugins).length
      return countLabel(count, 'summary.plugin_one', 'summary.plugins', t)
    }
    case 'omarchy_shell':
      return str(v.action)
    case 'omarchy_panel': {
      const data = asRecord(v.data)
      if (data !== undefined && data.schemaVersion === 2) {
        const calls = asRecord(asRecord(data.usage)?.dshCalls)
        const count = num(calls?.value && asRecord(calls.value)?.prompts)
        return count === undefined ? t('summary.panelSignals') : countLabel(count, 'summary.usageRecord_one', 'summary.usageRecords', t)
      }
      return str(v.action) === 'activate' ? t('summary.activate', { id: str(v.id) ?? '' }) : t('summary.panelSignals')
    }
    default:
      return undefined
  }
}

function Body({ tool, value, text, t }: { tool: string; value: unknown; text: string; t: Translate }) {
  const v = asRecord(value)
  if (v === undefined) {
    return text.length > 0 ? <pre style={pre}>{text}</pre> : <div style={muted}>{t('body.noData')}</div>
  }

  switch (tool) {
    case 'omarchy_status': {
      const active = asRecord(v.activeWindow)
      const failed = asArray(v.failedUserUnits)
      return (
        <>
          <Rows
            rows={[
              [t('body.theme'), str(v.theme)],
              [t('body.hyprland'), firstLine(str(v.hyprland))],
              [t('body.displays'), asArray(v.monitors).length],
              [t('body.workspaces'), asArray(v.workspaces).length],
              [t('body.activeWindow'), str(active?.title) ?? str(active?.class)],
              [t('body.failedUserUnits'), failed.length],
            ]}
          />
          <Raw value={v} t={t} />
        </>
      )
    }
    case 'omarchy_theme': {
      const themes = asArray(v.themes).map((theme) => str(theme)).filter((theme) => theme !== undefined)
      if (themes.length > 0) {
        return (
          <>
            <div style={chips}>
              {themes.map((theme) => (
                <span key={theme} style={chip}>
                  {theme}
                </span>
              ))}
            </div>
            <Raw value={v} t={t} />
          </>
        )
      }
      return (
        <>
          <Rows rows={[[t('body.action'), str(v.action)], [t('body.theme'), str(v.theme)], [t('body.changed'), v.changed === true]]} />
          <Raw value={v} t={t} />
        </>
      )
    }
    case 'omarchy_catalog': {
      const commands = asArray(v.commands).map(asRecord).filter((command): command is Json => command !== undefined)
      return (
        <>
          {commands.length === 0 ? <div style={muted}>{t('body.noCommands')}</div> : null}
          {commands.slice(0, 8).map((command) => (
            <div key={str(command.route) ?? JSON.stringify(command)} style={row}>
              <code style={code}>{str(command.route) ?? '?'}</code>
              <span style={muted}>{str(command.summary) ?? ''}</span>
            </div>
          ))}
          <Raw value={v} t={t} />
        </>
      )
    }
    case 'omarchy_hypr': {
      const isReload = str(v.action) === 'reload' || v.reloaded !== undefined
      if (isReload) {
        return (
          <>
            <Rows rows={[
              [t('body.action'), str(v.action)],
              [t('body.changed'), v.reloaded === true],
              [t('body.valid'), v.configClean === true],
              [t('body.target'), str(v.configErrors)],
            ]} />
            <Raw value={v} t={t} />
          </>
        )
      }
      const data = v.data
      const entries = Array.isArray(data) ? data.length : data !== null && typeof data === 'object' ? 1 : 0
      return (
        <>
          <Rows rows={[[t('body.target'), str(v.target)], [t('body.entries'), entries]]} />
          <Raw value={v} t={t} />
        </>
      )
    }
    case 'omarchy_diagnose': {
      const crashes = asArray(v.crashes).map((crash) => str(crash)).filter((crash) => crash !== undefined)
      const units = [...asArray(v.systemUnits), ...asArray(v.userUnits)]
        .map((unit) => str(unit))
        .filter((unit) => unit !== undefined)
      return (
        <>
          <Rows rows={[[t('body.crashes'), crashes.length], [t('body.failedUnits'), units.length]]} />
          {crashes.slice(0, 4).map((crash) => (
            <div key={crash} style={muted}>
              {crash}
            </div>
          ))}
          {units.slice(0, 4).map((unit) => (
            <div key={unit} style={muted}>
              <code style={code}>{unit}</code>
            </div>
          ))}
          <Raw value={v} t={t} />
        </>
      )
    }
    case 'omarchy_source': {
      const matches = asArray(v.matches).map(asRecord).filter((match): match is Json => match !== undefined)
      const files = asArray(v.files).map(asRecord).filter((file): file is Json => file !== undefined)
      return (
        <>
          {matches.slice(0, 8).map((match) => (
            <div key={`${str(match.file)}:${num(match.line)}`} style={muted}>
              <code style={code}>
                {str(match.file) ?? '?'}:{num(match.line) ?? 0}
              </code>
            </div>
          ))}
          {files.slice(0, 8).map((file) => (
            <div key={str(file.path) ?? '?'} style={muted}>
              <code style={code}>{str(file.path) ?? '?'}</code>
            </div>
          ))}
          <Raw value={v} t={t} />
        </>
      )
    }
    case 'omarchy_agent': {
      const records = asArray(v.records).map(asRecord).filter((record): record is Json => record !== undefined)
      return (
        <>
          <Rows
            rows={[
              [t('body.default'), str(v.defaultAgent) || t('summary.none')],
              [t('body.dshListed'), v.supportsDsh === true],
              [t('body.dshInstalled'), v.dshInstalled === true],
              [t('body.usageCollector'), v.usageCollector === true],
              [t('body.agentsPanel'), v.agentsPanel === true],
            ]}
          />
          {records.slice(0, 8).map((record) => (
            <div key={str(record.id) ?? '?'} style={row}>
              <code style={code}>{str(record.id) ?? '?'}</code>
              <span style={muted}>{str(record.usageStatusText) || str(record.tierLabel) || ''}</span>
            </div>
          ))}
          <Raw value={v} t={t} />
        </>
      )
    }
    case 'omarchy_plugin': {
      const plugins = asArray(v.plugins).map(asRecord).filter((plugin): plugin is Json => plugin !== undefined)
      return (
        <>
          {str(v.action) === 'validate' ? (
            <Rows rows={[[t('body.valid'), v.ok === true], [t('body.path'), str(v.path)]]} />
          ) : (
            plugins.slice(0, 8).map((plugin) => (
              <div key={str(plugin.id) ?? '?'} style={row}>
                <code style={code}>{str(plugin.id) ?? '?'}</code>
                <span style={muted}>{plugin.enabled === true ? t('body.enabled') : t('body.disabled')}</span>
              </div>
            ))
          )}
          <Raw value={v} t={t} />
        </>
      )
    }
    case 'omarchy_shell': {
      const data = v.data
      return (
        <>
          <Rows
            rows={[
              [t('body.action'), str(v.action)],
              [t('body.entries'), Array.isArray(data) ? data.length : undefined],
            ]}
          />
          <Raw value={v} t={t} />
        </>
      )
    }
    default:
      return <Raw value={v} t={t} />
  }
}

function Rows({ rows }: { rows: Array<[string, unknown]> }) {
  const visible = rows.filter(([, value]) => value !== undefined && value !== '')
  if (visible.length === 0) return null
  return (
    <div style={grid}>
      {visible.map(([name, value]) => (
        <Row key={name} name={name} value={String(value)} />
      ))}
    </div>
  )
}

function Row({ name, value }: { name: string; value: string }) {
  return (
    <div style={row}>
      <span style={muted}>{name}</span>
      <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{value}</span>
    </div>
  )
}

function Raw({ value, t }: { value: unknown; t: Translate }) {
  return (
    <details style={{ marginTop: 6 }}>
      <summary style={summaryStyle}>{t('body.rawJson')}</summary>
      <pre style={pre}>{JSON.stringify(value, null, 2)}</pre>
    </details>
  )
}

function firstLine(value: string | undefined): string | undefined {
  return value?.split('\n')[0]
}

function Card({
  label,
  summary,
  tone,
  children,
}: {
  label: string
  summary?: string | undefined
  tone?: 'error' | undefined
  children: ReactNode
}) {
  return (
    <div style={{ ...card, ...(tone === 'error' ? { borderColor: 'rgba(255, 99, 99, 0.55)' } : {}) }}>
      <div style={header}>
        <span
          style={{
            ...dot,
            background: tone === 'error' ? '#ff6363' : 'currentColor',
            opacity: tone === 'error' ? 1 : 0.55,
          }}
        />
        <span style={{ fontWeight: 600 }}>{label}</span>
        {summary !== undefined && summary.length > 0 ? <span style={muted}>{summary}</span> : null}
      </div>
      {children}
    </div>
  )
}

const card: CSSProperties = {
  border: '1px solid rgba(127, 127, 127, 0.28)',
  borderRadius: 8,
  padding: '8px 10px',
  fontSize: 13,
  lineHeight: 1.45,
  overflow: 'hidden',
}

const header: CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }

const dot: CSSProperties = { width: 7, height: 7, borderRadius: 999, flex: '0 0 auto' }

const muted: CSSProperties = { opacity: 0.7, fontSize: 12 }

const grid: CSSProperties = { display: 'grid', gap: 2 }

const row: CSSProperties = { display: 'flex', gap: 8, minWidth: 0, justifyContent: 'space-between' }

const code: CSSProperties = { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 12 }

const pre: CSSProperties = {
  margin: '6px 0 0',
  padding: 8,
  borderRadius: 6,
  background: 'rgba(127, 127, 127, 0.12)',
  fontSize: 11,
  lineHeight: 1.4,
  overflow: 'auto',
  maxHeight: 240,
}

const summaryStyle: CSSProperties = { cursor: 'pointer', fontSize: 12, opacity: 0.7 }

const chips: CSSProperties = { display: 'flex', flexWrap: 'wrap', gap: 4 }

const chip: CSSProperties = {
  border: '1px solid rgba(127, 127, 127, 0.28)',
  borderRadius: 999,
  padding: '1px 8px',
  fontSize: 12,
}

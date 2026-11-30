import { access, readFile, readdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import { defineTool } from '@deepseek-ai/dsh-tools';
import { parseJson, run } from './exec.js';
const DEFAULT_AGENT_FILE = join(homedir(), '.config', 'omarchy', 'defaults', 'agent');
const USAGE_DIR = join(homedir(), '.local', 'state', 'omarchy', 'agents', 'usage');
function opts(config, exec) {
    return { signal: exec.signal, timeoutMs: config.commandTimeoutMs };
}
function jsonText(value) {
    return JSON.stringify(value, null, 2);
}
function asRecord(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value)
        ? value
        : undefined;
}
function asString(value) {
    return typeof value === 'string' ? value : '';
}
function asNumber(value) {
    return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}
function commandPath(name, config, exec) {
    return run('bash', ['-lc', `command -v ${name} 2>/dev/null`], opts(config, exec)).then((outcome) => outcome.ok ? outcome.stdout.trim() : '');
}
async function accessible(path) {
    try {
        await access(path);
        return true;
    }
    catch {
        return false;
    }
}
function summarize(record, fallbackId) {
    return {
        id: asString(record.id) || fallbackId,
        name: asString(record.name),
        ready: record.ready === true,
        tierLabel: asString(record.tierLabel),
        usageStatusText: asString(record.usageStatusText),
        limitsStale: record.limitsStale === true,
        updatedAt: asString(record.updatedAt),
        balance: record.balance ?? null,
        limits: record.limits ?? null,
        todayPrompts: asNumber(record.todayPrompts),
        todayTotalTokens: asNumber(record.todayTotalTokens),
        totalPrompts: asNumber(record.totalPrompts),
    };
}
/**
 * 读取编程 agent 相关界面而不做任何更改：当前选中的默认 agent、dsh 是否被列出与安装，以及 Omarchy agents 面板使用的记录。此处所有命令都不会选择、安装或启动 agent。
 * @param ctx - 注入了 `tools` 的插件上下文。
 * @param config - 已解析的插件配置。
 */
export function registerInspectTools(ctx, config) {
    ctx.tools.register(defineTool({
        name: 'omarchy_agent',
        description: '读取 Omarchy 编程 agent 相关界面而不做任何更改：当前默认 agent、dsh 是否为已列出的启动器且已安装，以及 agents 面板的用量记录。只读；安装、选择、启动和账户变更均由用户自己决定。',
        parameters: {
            action: {
                type: 'string',
                enum: ['status', 'usage'],
                description: '读取默认/安装状态，或读取 agents 面板的用量记录。默认为 status。',
            },
            agent: { type: 'string', description: '用量模式下，按 id 或名称过滤记录（例如 "deepseek"）。' },
            full: { type: 'boolean', description: '用量模式下，返回完整记录而不是摘要。默认为 false。' },
        },
        output: {
            schema: {
                type: 'object',
                additionalProperties: false,
                properties: {
                    action: { type: 'string' },
                    defaultAgent: { type: 'string' },
                    supportsDsh: { type: 'boolean' },
                    dshInstalled: { type: 'boolean' },
                    usageCollector: { type: 'boolean' },
                    usageRecord: { type: 'boolean' },
                    agentsPanel: { type: 'boolean' },
                    directory: { type: 'string' },
                    count: { type: 'integer' },
                    records: { type: 'json' },
                    errors: { type: 'array', items: { type: 'string' } },
                },
            },
            render: (_args, value) => [{ type: 'text', text: jsonText(value) }],
        },
        async execute(args, exec) {
            const action = args.action ?? 'status';
            const errors = [];
            const usageDir = USAGE_DIR;
            if (action === 'usage') {
                let entries;
                try {
                    entries = await readdir(usageDir, { withFileTypes: true });
                }
                catch (error) {
                    return {
                        action,
                        directory: usageDir,
                        count: 0,
                        records: [],
                        errors: [`${usageDir}: ${error instanceof Error ? error.message : String(error)}`],
                    };
                }
                const target = args.agent?.trim().toLowerCase() ?? '';
                const records = [];
                for (const entry of entries) {
                    if (!entry.isFile() || !entry.name.endsWith('.json'))
                        continue;
                    const file = join(usageDir, entry.name);
                    let parsed;
                    try {
                        parsed = JSON.parse(await readFile(file, 'utf8'));
                    }
                    catch (error) {
                        errors.push(`${file}: ${error instanceof Error ? error.message : String(error)}`);
                        continue;
                    }
                    const record = asRecord(parsed);
                    if (record === undefined) {
                        errors.push(`${file}: not a JSON object`);
                        continue;
                    }
                    const id = asString(record.id) || basename(entry.name, '.json');
                    const name = asString(record.name);
                    if (target !== '' &&
                        id.toLowerCase() !== target &&
                        name.toLowerCase() !== target &&
                        basename(entry.name, '.json').toLowerCase() !== target) {
                        continue;
                    }
                    records.push(args.full === true
                        ? record
                        : summarize(record, id));
                }
                records.sort((left, right) => {
                    const leftId = asString(asRecord(left)?.id);
                    const rightId = asString(asRecord(right)?.id);
                    return leftId.localeCompare(rightId);
                });
                return { action, directory: usageDir, count: records.length, records, errors };
            }
            let defaultAgent = '';
            try {
                defaultAgent = (await readFile(DEFAULT_AGENT_FILE, 'utf8')).trim();
            }
            catch {
                // No selection file: the launcher's own read is the fallback.
            }
            if (defaultAgent === '') {
                const outcome = await run('omarchy-default-agent', [], opts(config, exec));
                if (outcome.ok)
                    defaultAgent = outcome.stdout.trim();
                else
                    errors.push(`omarchy-default-agent: ${outcome.stderr}`);
            }
            const launcher = await commandPath('omarchy-default-agent', config, exec);
            let supportsDsh = false;
            if (launcher !== '') {
                try {
                    supportsDsh = /\bdsh\b/.test(await readFile(launcher, 'utf8'));
                }
                catch (error) {
                    errors.push(`${launcher}: ${error instanceof Error ? error.message : String(error)}`);
                }
            }
            const dsh = await commandPath('dsh', config, exec);
            return {
                action,
                defaultAgent,
                supportsDsh,
                dshInstalled: dsh !== '',
                usageCollector: await accessible(join(config.protectedPath, 'bin', 'omarchy-agent-usage-deepseek')),
                usageRecord: await accessible(join(usageDir, 'deepseek.json')),
                agentsPanel: await accessible(join(config.protectedPath, 'shell', 'plugins', 'agents')),
                errors,
            };
        },
    }));
    ctx.tools.register(defineTool({
        name: 'omarchy_plugin',
        description: '列出已安装的 Omarchy shell 插件，或校验一个插件目录。只读；添加、更新、启用和禁用插件由用户或 omarchy plugin 命令完成。',
        parameters: {
            action: { type: 'string', enum: ['list', 'validate'], required: true, description: '查看还是校验。' },
            path: { type: 'string', description: '当 action 为 "validate" 时，要校验的插件目录。' },
        },
        output: {
            schema: {
                type: 'object',
                additionalProperties: false,
                properties: {
                    action: { type: 'string' },
                    path: { type: 'string' },
                    ok: { type: 'boolean' },
                    count: { type: 'integer' },
                    plugins: { type: 'json' },
                    output: { type: 'string' },
                    error: { type: 'string' },
                },
            },
            render: (_args, value) => [{ type: 'text', text: jsonText(value) }],
        },
        async execute(args, exec) {
            const o = opts(config, exec);
            if (args.action === 'list') {
                const outcome = await run(config.omarchyBin, ['plugin', 'list', '--json'], o);
                if (!outcome.ok)
                    return { action: 'list', ok: false, error: outcome.stderr };
                const parsed = parseJson(outcome.stdout);
                const plugins = Array.isArray(parsed) ? parsed : [];
                return { action: 'list', ok: true, count: plugins.length, plugins };
            }
            const path = args.path?.trim() ?? '';
            if (path === '')
                return { action: 'validate', ok: false, error: 'path is required when action is "validate".' };
            const outcome = await run(config.omarchyBin, ['plugin', 'validate', path], o);
            return {
                action: 'validate',
                path,
                ok: outcome.ok,
                output: outcome.stdout,
                ...(outcome.ok ? {} : { error: outcome.stderr }),
            };
        },
    }));
    const shellActions = {
        plugins: ['shell', 'listPlugins'],
        config: ['shell', 'listShellConfig'],
        barGeometry: ['shell', 'debugBarGeometry'],
    };
    ctx.tools.register(defineTool({
        name: 'omarchy_shell',
        description: '通过 IPC 读取正在运行的 Omarchy shell：已发现的状态栏插件、生效的 shell 配置和状态栏几何信息。只读；召唤、隐藏、重新扫描和启用小组件均由用户操作。',
        parameters: {
            action: {
                type: 'string',
                enum: ['plugins', 'config', 'barGeometry'],
                required: true,
                description: '要获取哪一种只读 shell 视图。',
            },
        },
        output: {
            schema: {
                type: 'object',
                additionalProperties: false,
                properties: {
                    action: { type: 'string' },
                    data: { type: 'json' },
                    error: { type: 'string' },
                },
            },
            render: (_args, value) => [{ type: 'text', text: jsonText(value) }],
        },
        async execute(args, exec) {
            const argv = shellActions[args.action];
            const outcome = await run('omarchy-shell', [...argv], opts(config, exec));
            if (!outcome.ok)
                return { action: args.action, error: outcome.stderr };
            return { action: args.action, data: parseJson(outcome.stdout) ?? outcome.stdout };
        },
    }));
    ctx.tools.register(defineTool({
        name: 'omarchy_panel',
        description: '读取 DeepSeek Harness 状态栏面板的当前信号，或按 id 激活其中一张可点击卡片。信号涵盖服务器、harness、用量、负载、内存、错误、最近使用的应用和项目。激活会打开对应的界面或聚焦最近使用的应用；不会更改 Omarchy 配置。',
        parameters: {
            action: { type: 'string', enum: ['signals', 'activate'], required: true, description: '读取面板还是激活卡片。' },
            id: { type: 'string', description: 'action 为 "activate" 时的卡片 id，例如 web、cli、usage、errors 或 project。' },
        },
        output: {
            schema: {
                type: 'object',
                additionalProperties: false,
                properties: {
                    action: { type: 'string' },
                    id: { type: 'string' },
                    data: { type: 'json' },
                    error: { type: 'string' },
                },
            },
            render: (_args, value) => [{ type: 'text', text: jsonText(value) }],
        },
        async execute(args, exec) {
            const o = opts(config, exec);
            if (args.action === 'activate') {
                const id = args.id?.trim() ?? '';
                if (!/^[a-z-]+$/.test(id)) {
                    return { action: 'activate', id, error: 'id must be a card id such as "web", "errors", or "project".' };
                }
                const outcome = await run('omarchy-shell', ['dsh-omarchy-agent', 'activate', id], o);
                return outcome.ok
                    ? { action: 'activate', id, data: parseJson(outcome.stdout) ?? outcome.stdout }
                    : { action: 'activate', id, error: outcome.stderr };
            }
            const outcome = await run('omarchy-shell', ['dsh-omarchy-agent', 'signals'], o);
            return outcome.ok
                ? { action: 'signals', data: parseJson(outcome.stdout) ?? outcome.stdout }
                : { action: 'signals', error: outcome.stderr };
        },
    }));
}

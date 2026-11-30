import { readFile } from 'node:fs/promises';
import { defineTool } from '@deepseek-ai/dsh-tools';
import { lines, parseJson, run } from './exec.js';
import { registerInspectTools } from './inspect.js';
import { registerSource } from './source.js';
const OS_RELEASE = '/etc/os-release';
function opts(config, exec) {
    return { signal: exec.signal, timeoutMs: config.commandTimeoutMs };
}
function jsonText(value) {
    return JSON.stringify(value, null, 2);
}
function readOsField(text, key) {
    const match = text.match(new RegExp(`^${key}="?([^"\\n]+)"?$`, 'm'));
    return match?.[1]?.trim();
}
/**
 * 在调用方上下文的工具注册表中注册供模型使用的 Omarchy 工具。
 * @param ctx - 注入了 `tools` 的插件上下文。
 * @param config - 已解析的插件配置。
 */
export function applyTools(ctx, config) {
    registerStatus(ctx, config);
    registerCatalog(ctx, config);
    registerTheme(ctx, config);
    registerHypr(ctx, config);
    registerDiagnose(ctx, config);
    registerSource(ctx, config);
    registerInspectTools(ctx, config);
}
function registerStatus(ctx, config) {
    ctx.tools.register(defineTool({
        name: 'omarchy_status',
        description: '读取当前 Omarchy 机器状态：发行版构建、当前主题、Hyprland 版本、显示器、工作区、活动窗口以及失败的用户单元。只读；在提出桌面改动前应先调用。',
        parameters: {},
        output: {
            schema: {
                type: 'object',
                additionalProperties: false,
                properties: {
                    distro: { type: 'string' },
                    build: { type: 'string' },
                    theme: { type: 'string' },
                    hyprland: { type: 'string' },
                    monitors: { type: 'json' },
                    workspaces: { type: 'json' },
                    activeWindow: { type: 'json' },
                    failedUserUnits: { type: 'array', items: { type: 'string' } },
                    errors: { type: 'array', items: { type: 'string' } },
                },
            },
            render: (_args, value) => [{ type: 'text', text: jsonText(value) }],
        },
        async execute(_args, exec) {
            const o = opts(config, exec);
            const [osText, theme, version, monitors, workspaces, activeWindow, failedUnits] = await Promise.all([
                readFile(OS_RELEASE, 'utf8').catch(() => ''),
                run(config.omarchyBin, ['theme', 'current'], o),
                run('hyprctl', ['version'], o),
                run('hyprctl', ['monitors', '-j'], o),
                run('hyprctl', ['workspaces', '-j'], o),
                run('hyprctl', ['activewindow', '-j'], o),
                run('systemctl', ['--user', '--failed', '--no-legend'], o),
            ]);
            const errors = [];
            for (const [label, outcome] of [
                ['theme', theme],
                ['hyprctl version', version],
                ['hyprctl monitors', monitors],
                ['hyprctl workspaces', workspaces],
                ['hyprctl activewindow', activeWindow],
                ['systemctl --user --failed', failedUnits],
            ]) {
                if (!outcome.ok)
                    errors.push(`${label}: ${outcome.stderr}`);
            }
            return {
                distro: readOsField(osText, 'PRETTY_NAME') ?? readOsField(osText, 'NAME') ?? 'unknown',
                build: readOsField(osText, 'BUILD_ID') ?? '',
                theme: theme.ok ? theme.stdout : '',
                hyprland: version.ok ? (version.stdout.split('\n')[0] ?? '') : '',
                monitors: monitors.ok ? (parseJson(monitors.stdout) ?? []) : [],
                workspaces: workspaces.ok ? (parseJson(workspaces.stdout) ?? []) : [],
                activeWindow: activeWindow.ok ? (parseJson(activeWindow.stdout) ?? null) : null,
                failedUserUnits: failedUnits.ok ? lines(failedUnits.stdout) : [],
                errors,
            };
        },
    }));
}
function registerCatalog(ctx, config) {
    ctx.tools.register(defineTool({
        name: 'omarchy_catalog',
        description: '搜索 Omarchy 命令目录。返回匹配的路由及其摘要、参数用法、别名、具体二进制文件以及是否需要 sudo。传入某个路由可获取该命令自身的 --help --json。用它来发现 Omarchy 的一等命令，而不是手工编辑配置。',
        parameters: {
            query: { type: 'string', description: '在路由、摘要和分组中匹配的子串，不区分大小写。' },
            all: { type: 'boolean', description: '是否包含隐藏命令。默认 false。' },
            requiresSudoOnly: { type: 'boolean', description: '只返回声明为需要 sudo 的命令。' },
            route: {
                type: 'string',
                description: '可选：要描述的路由（例如 "theme set" 或 "omarchy agent crash"）。返回该命令的 --help --json，而不是列表。',
            },
        },
        output: {
            schema: {
                type: 'object',
                additionalProperties: false,
                properties: {
                    count: { type: 'integer' },
                    commands: { type: 'json' },
                    help: { type: 'json' },
                    error: { type: 'string' },
                },
            },
            render: (_args, value) => [{ type: 'text', text: jsonText(value) }],
        },
        async execute(args, exec) {
            const o = opts(config, exec);
            if (args.route?.trim()) {
                const parts = args.route.trim().split(/\s+/);
                if (parts[0] === 'omarchy')
                    parts.shift();
                if (parts.length === 0 || parts.some((part) => !/^[a-z0-9-]+$/i.test(part))) {
                    return { count: 0, commands: [], error: `invalid route: ${args.route}` };
                }
                const outcome = await run(config.omarchyBin, [...parts, '--help', '--json'], o);
                if (!outcome.ok)
                    return { count: 0, commands: [], error: outcome.stderr };
                return { count: 0, commands: [], help: parseJson(outcome.stdout) ?? outcome.stdout };
            }
            const argv = ['commands', '--json'];
            if (args.all === true)
                argv.splice(1, 0, '--all');
            const outcome = await run(config.omarchyBin, argv, o);
            const parsed = parseJson(outcome.stdout);
            const source = parsed !== null && typeof parsed === 'object' && Array.isArray(parsed.commands)
                ? parsed.commands
                : [];
            const query = args.query?.toLowerCase();
            const filtered = source.filter((entry) => {
                if (args.requiresSudoOnly === true && entry.requires_sudo !== true)
                    return false;
                if (query === undefined)
                    return true;
                const haystack = `${String(entry.route ?? '')} ${String(entry.summary ?? '')} ${String(entry.group ?? '')}`.toLowerCase();
                return haystack.includes(query);
            });
            const commands = filtered.slice(0, 100).map((entry) => ({
                route: entry.route ?? null,
                summary: entry.summary ?? null,
                args: entry.args ?? null,
                requires_sudo: entry.requires_sudo === true,
                examples: entry.examples ?? null,
                group: entry.group ?? null,
                name: entry.name ?? null,
                binary: entry.binary ?? null,
                aliases: entry.aliases ?? [],
                routes: entry.routes ?? [],
                flags: entry.flags ?? null,
                filename_route: entry.filename_route ?? null,
                hidden: entry.hidden === true,
            }));
            return { count: commands.length, commands };
        },
    }));
}
function registerTheme(ctx, config) {
    ctx.tools.register(defineTool({
        name: 'omarchy_theme',
        description: '列出可用的 Omarchy 主题、读取当前主题，或按显示名称应用主题（例如 "Tokyo Night"）。应用主题会重载桌面；此操作可逆，无需审批。',
        parameters: {
            action: { type: 'string', enum: ['list', 'current', 'set'], required: true, description: '要执行的操作。' },
            name: { type: 'string', description: '当 action 为 "set" 时，要应用的主题显示名称。' },
        },
        output: {
            schema: {
                type: 'object',
                additionalProperties: false,
                properties: {
                    action: { type: 'string' },
                    theme: { type: 'string' },
                    themes: { type: 'array', items: { type: 'string' } },
                    changed: { type: 'boolean' },
                    output: { type: 'string' },
                    error: { type: 'string' },
                },
            },
            render: (_args, value) => [{ type: 'text', text: jsonText(value) }],
        },
        async execute(args, exec) {
            const o = opts(config, exec);
            if (args.action === 'current') {
                const outcome = await run(config.omarchyBin, ['theme', 'current'], o);
                return outcome.ok ? { action: 'current', theme: outcome.stdout } : { action: 'current', error: outcome.stderr };
            }
            if (args.action === 'list') {
                const outcome = await run(config.omarchyBin, ['theme', 'list'], o);
                return outcome.ok ? { action: 'list', themes: lines(outcome.stdout) } : { action: 'list', error: outcome.stderr };
            }
            const name = args.name?.trim();
            if (!name)
                return { action: 'set', error: 'name is required when action is "set".' };
            const listing = await run(config.omarchyBin, ['theme', 'list'], o);
            if (!listing.ok)
                return { action: 'set', error: listing.stderr };
            const available = lines(listing.stdout);
            const match = available.find((entry) => entry.toLowerCase() === name.toLowerCase());
            if (!match)
                return { action: 'set', error: `Unknown theme "${name}".`, themes: available };
            const applied = await run(config.omarchyBin, ['theme', 'set', match], o);
            return applied.ok
                ? { action: 'set', theme: match, changed: true, output: applied.stdout }
                : { action: 'set', theme: match, changed: false, error: applied.stderr };
        },
    }));
}
const HYPR_TARGETS = ['monitors', 'workspaces', 'clients', 'activewindow', 'binds', 'devices', 'layers'];
function registerHypr(ctx, config) {
    ctx.tools.register(defineTool({
        name: 'omarchy_hypr',
        description: '以 JSON 读取 Hyprland 的实时状态（显示器、工作区、客户端、活动窗口、按键绑定、设备、图层），或在编辑 ~/.config/hypr 下的文件后重载 Hyprland 配置。',
        parameters: {
            action: { type: 'string', enum: ['get', 'reload'], required: true, description: '读取状态或重载配置。' },
            target: { type: 'string', enum: [...HYPR_TARGETS], description: '当 action 为 "get" 时要读取的状态。默认为 monitors。' },
        },
        output: {
            schema: {
                type: 'object',
                additionalProperties: false,
                properties: {
                    action: { type: 'string' },
                    target: { type: 'string' },
                    data: { type: 'json' },
                    reloaded: { type: 'boolean' },
                    configClean: { type: 'boolean' },
                    configErrors: { type: 'string' },
                    output: { type: 'string' },
                    error: { type: 'string' },
                },
            },
            render: (_args, value) => [{ type: 'text', text: jsonText(value) }],
        },
        async execute(args, exec) {
            const o = opts(config, exec);
            if (args.action === 'reload') {
                const outcome = await run('hyprctl', ['reload'], o);
                if (!outcome.ok)
                    return { action: 'reload', reloaded: false, error: outcome.stderr };
                const check = await run('hyprctl', ['configerrors'], o);
                const configErrors = check.ok ? check.stdout : check.stderr;
                return {
                    action: 'reload',
                    reloaded: true,
                    output: outcome.stdout,
                    configClean: check.ok && configErrors.trim() === '',
                    configErrors,
                };
            }
            const target = args.target ?? 'monitors';
            const outcome = await run('hyprctl', [target, '-j'], o);
            return outcome.ok
                ? { action: 'get', target, data: parseJson(outcome.stdout) ?? outcome.stdout }
                : { action: 'get', target, error: outcome.stderr };
        },
    }));
}
function registerDiagnose(ctx, config) {
    ctx.tools.register(defineTool({
        name: 'omarchy_diagnose',
        description: '收集 Omarchy 诊断信息：来自 coredumpctl 的最近崩溃记录、失败的系统和用户单元，以及完整的 omarchy-debug 支持日志。只读；当被问及某个应用、状态栏或会话为何异常，或需要准备错误报告时使用。',
        parameters: {
            scope: { type: 'string', enum: ['crashes', 'units', 'debug', 'all'], description: '要收集的诊断范围。默认为 all。' },
            limit: { type: 'integer', description: '返回的最大崩溃记录数。默认为 10。' },
        },
        output: {
            schema: {
                type: 'object',
                additionalProperties: false,
                properties: {
                    scope: { type: 'string' },
                    crashes: { type: 'array', items: { type: 'string' } },
                    systemUnits: { type: 'array', items: { type: 'string' } },
                    userUnits: { type: 'array', items: { type: 'string' } },
                    debug: { type: 'string' },
                    debugLogPath: { type: 'string' },
                    errors: { type: 'array', items: { type: 'string' } },
                },
            },
            render: (_args, value) => [{ type: 'text', text: jsonText(value) }],
        },
        async execute(args, exec) {
            const o = opts(config, exec);
            const scope = args.scope ?? 'all';
            const limit = Math.min(Math.max(args.limit ?? 10, 1), 100);
            const errors = [];
            const crashes = [];
            const systemUnits = [];
            const userUnits = [];
            let debug = '';
            let debugLogPath = '';
            if (scope === 'crashes' || scope === 'all') {
                const outcome = await run('coredumpctl', ['list', '--no-pager', '-n', String(limit)], o);
                if (outcome.ok)
                    crashes.push(...lines(outcome.stdout));
                else
                    errors.push(`coredumpctl: ${outcome.stderr}`);
            }
            if (scope === 'units' || scope === 'all') {
                const systemOutcome = await run('systemctl', ['--failed', '--no-pager', '--no-legend'], o);
                if (systemOutcome.ok)
                    systemUnits.push(...lines(systemOutcome.stdout));
                else
                    errors.push(`systemctl --failed: ${systemOutcome.stderr}`);
                const userOutcome = await run('systemctl', ['--user', '--failed', '--no-pager', '--no-legend'], o);
                if (userOutcome.ok)
                    userUnits.push(...lines(userOutcome.stdout));
                else
                    errors.push(`systemctl --user --failed: ${userOutcome.stderr}`);
            }
            if (scope === 'debug' || scope === 'all') {
                const outcome = await run('omarchy-debug', ['--no-sudo', '--print'], o);
                if (outcome.ok) {
                    debug = outcome.stdout;
                    debugLogPath = '/tmp/omarchy-debug.log';
                }
                else {
                    errors.push(`omarchy-debug: ${outcome.stderr}`);
                }
            }
            return { scope, crashes, systemUnits, userUnits, debug, debugLogPath, errors };
        },
    }));
}

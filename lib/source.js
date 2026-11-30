import { readdir, readFile, realpath, stat } from 'node:fs/promises';
import { basename, extname, isAbsolute, relative, resolve, sep } from 'node:path';
import { defineTool } from '@deepseek-ai/dsh-tools';
/** 调用方未指定目录时默认搜索的目录。 */
const DEFAULT_ROOTS = ['docs', 'agents/skills', 'default/agents/skills', 'shell', 'manual', 'config'];
/** 值得搜索的源码类文件；二进制资源和字体会被跳过。 */
const TEXT_EXTENSIONS = new Set([
    '.md',
    '.mdx',
    '.txt',
    '.qml',
    '.js',
    '.mjs',
    '.ts',
    '.json',
    '.jsonc',
    '.toml',
    '.sh',
    '.bash',
    '.py',
    '.conf',
    '.ini',
    '.yml',
    '.yaml',
    '.css',
    '.html',
]);
/** 对 agent 而言从不包含有用 Omarchy 源码的目录。 */
const SKIP_DIRS = new Set(['node_modules', '.git', '__pycache__', 'dist', 'build', 'target', 'assets', 'fonts']);
const MAX_FILE_BYTES = 512 * 1024;
const MAX_FILES = 5000;
const MAX_DEPTH = 12;
const MAX_EXCERPT = 4000;
const MAX_ERRORS = 10;
const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
function isInside(root, candidate) {
    const rel = relative(root, candidate);
    return rel === '' || (rel !== '..' && !rel.startsWith(`..${sep}`) && !isAbsolute(rel));
}
function isTextFile(name) {
    const extension = extname(name).toLowerCase();
    return extension === '' || TEXT_EXTENSIONS.has(extension);
}
function compileGlob(glob) {
    const escaped = glob.replace(/[.+^${}()|[\]\\]/g, '\\$&');
    const pattern = escaped
        .replace(/\*\*/g, '\u0000')
        .replace(/\*/g, '[^/]*')
        .replace(/\?/g, '[^/]')
        .replace(/\u0000/g, '.*');
    return new RegExp(`^${pattern}$`);
}
function globMatches(glob, file) {
    return glob.test(file) || glob.test(basename(file));
}
function pushError(errors, message) {
    if (errors.length < MAX_ERRORS)
        errors.push(message);
}
async function* walkFiles(dir, depth, state) {
    if (depth > MAX_DEPTH || state.filesSeen >= MAX_FILES) {
        state.truncated = true;
        return;
    }
    let entries;
    try {
        entries = await readdir(dir, { withFileTypes: true });
    }
    catch (error) {
        pushError(state.errors, `${dir}: ${error instanceof Error ? error.message : String(error)}`);
        return;
    }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
        if (state.signal?.aborted)
            return;
        if (entry.isSymbolicLink())
            continue;
        const full = resolve(dir, entry.name);
        if (entry.isDirectory()) {
            if (SKIP_DIRS.has(entry.name))
                continue;
            yield* walkFiles(full, depth + 1, state);
            continue;
        }
        if (!entry.isFile() || !isTextFile(entry.name))
            continue;
        let info;
        try {
            info = await stat(full);
        }
        catch (error) {
            pushError(state.errors, `${full}: ${error instanceof Error ? error.message : String(error)}`);
            continue;
        }
        if (info.size > MAX_FILE_BYTES)
            continue;
        state.filesSeen += 1;
        if (state.filesSeen > MAX_FILES) {
            state.truncated = true;
            return;
        }
        yield { path: full, size: info.size };
    }
}
/**
 * 搜索 Omarchy 包管理的文档、skill 和 shell 源码，不执行任何内容。路径都解析在 `root` 之下，跳过符号链接，只读取较小的文本文件。
 * @param options - 根目录、可选的路径/查询/glob 以及结果数量限制。
 * @returns 匹配结果（未给出查询时为文件列表）以及可能产生的错误。
 */
export async function searchSource(options) {
    const result = {
        root: options.root,
        path: options.path ?? '',
        query: options.query ?? '',
        glob: options.glob ?? '',
        files: [],
        matches: [],
        scanned: 0,
        truncated: false,
        errors: [],
    };
    const context = clamp(options.context ?? 1, 0, 5);
    const limit = clamp(options.limit ?? 20, 1, 50);
    const query = options.query?.trim() ?? '';
    const glob = options.glob?.trim() ? compileGlob(options.glob.trim()) : undefined;
    let root;
    try {
        root = await realpath(options.root);
    }
    catch (error) {
        pushError(result.errors, `${options.root}: ${error instanceof Error ? error.message : String(error)}`);
        return result;
    }
    result.root = root;
    const targets = [];
    if (options.path?.trim()) {
        const requested = resolve(root, options.path.trim());
        if (!isInside(root, requested)) {
            pushError(result.errors, `${options.path}: path escapes ${root}`);
            return result;
        }
        let target;
        try {
            target = await realpath(requested);
        }
        catch (error) {
            pushError(result.errors, `${options.path}: ${error instanceof Error ? error.message : String(error)}`);
            return result;
        }
        if (!isInside(root, target)) {
            pushError(result.errors, `${options.path}: path escapes ${root}`);
            return result;
        }
        let info;
        try {
            info = await stat(target);
        }
        catch (error) {
            pushError(result.errors, `${options.path}: ${error instanceof Error ? error.message : String(error)}`);
            return result;
        }
        if (info.isFile()) {
            if (!isTextFile(target)) {
                pushError(result.errors, `${options.path}: not a text file`);
                return result;
            }
            if (info.size > MAX_FILE_BYTES) {
                pushError(result.errors, `${options.path}: file is larger than ${MAX_FILE_BYTES} bytes`);
                return result;
            }
            targets.push({ file: target });
        }
        else if (info.isDirectory()) {
            targets.push({ dir: target });
        }
        else {
            pushError(result.errors, `${options.path}: not a file or directory`);
            return result;
        }
    }
    else {
        for (const candidate of DEFAULT_ROOTS) {
            const target = resolve(root, candidate);
            try {
                const real = await realpath(target);
                if (isInside(root, real) && (await stat(real)).isDirectory())
                    targets.push({ dir: real });
            }
            catch {
                // A released Omarchy may not ship every tree; search what exists.
            }
        }
        if (targets.length === 0) {
            pushError(result.errors, `${root}: no docs, skills, shell, or manual tree found`);
            return result;
        }
    }
    const state = { errors: result.errors, filesSeen: 0, truncated: false, signal: options.signal };
    let scanned = 0;
    const consider = async (file, size) => {
        const rel = relative(root, file);
        if (glob !== undefined && !globMatches(glob, rel))
            return false;
        if (query === '') {
            if (result.files.length >= limit) {
                result.truncated = true;
                return true;
            }
            result.files.push({ path: rel, size });
            return result.files.length >= limit;
        }
        scanned += 1;
        let text;
        try {
            text = await readFile(file, 'utf8');
        }
        catch (error) {
            pushError(state.errors, `${rel}: ${error instanceof Error ? error.message : String(error)}`);
            return false;
        }
        const lines = text.split(/\r?\n/);
        const needle = query.toLowerCase();
        const pathMatch = rel.toLowerCase().includes(needle);
        let matchedContent = false;
        let lastEnd = -1;
        for (let index = 0; index < lines.length; index += 1) {
            const line = lines[index] ?? '';
            if (!line.toLowerCase().includes(needle) || index <= lastEnd)
                continue;
            matchedContent = true;
            const start = Math.max(0, index - context);
            const end = Math.min(lines.length, index + context + 1);
            const excerpt = lines
                .slice(start, end)
                .map((value, offset) => `${start + offset + 1}: ${value}`)
                .join('\n')
                .slice(0, MAX_EXCERPT);
            result.matches.push({ file: rel, line: index + 1, excerpt });
            lastEnd = end - 1;
            if (result.matches.length >= limit) {
                result.truncated = true;
                return true;
            }
        }
        // A file whose name matches is worth returning even when the term never
        // appears inside it: agents ask for BarIconButton.qml, not its body.
        if (pathMatch && !matchedContent) {
            const end = Math.min(lines.length, context + 1);
            const excerpt = lines
                .slice(0, end)
                .map((value, offset) => `${offset + 1}: ${value}`)
                .join('\n')
                .slice(0, MAX_EXCERPT);
            result.matches.push({ file: rel, line: 1, excerpt });
            if (result.matches.length >= limit) {
                result.truncated = true;
                return true;
            }
        }
        return false;
    };
    const candidates = [];
    for (const target of targets) {
        if (target.file !== undefined) {
            try {
                const info = await stat(target.file);
                candidates.push({ path: target.file, size: info.size });
            }
            catch (error) {
                pushError(result.errors, `${options.path}: ${error instanceof Error ? error.message : String(error)}`);
            }
            continue;
        }
        if (target.dir === undefined)
            continue;
        for await (const entry of walkFiles(target.dir, 0, state)) {
            if (state.signal?.aborted)
                break;
            candidates.push({ path: entry.path, size: entry.size });
            if (candidates.length >= MAX_FILES) {
                state.truncated = true;
                break;
            }
        }
        if (state.signal?.aborted || state.truncated)
            break;
    }
    // A file whose name matches is usually the definition an agent asked for, so
    // return it before matches in unrelated bodies.
    if (query !== '') {
        const needle = query.toLowerCase();
        candidates.sort((left, right) => {
            const leftName = relative(root, left.path).toLowerCase().includes(needle) ? 0 : 1;
            const rightName = relative(root, right.path).toLowerCase().includes(needle) ? 0 : 1;
            return leftName - rightName || left.path.localeCompare(right.path);
        });
    }
    for (const candidate of candidates) {
        if (state.signal?.aborted)
            break;
        if (await consider(candidate.path, candidate.size))
            break;
    }
    result.scanned = query === '' ? candidates.length : scanned;
    result.truncated = result.truncated || state.truncated;
    return result;
}
/**
 * 注册只读的 `omarchy_source` 工具。
 * @param ctx - 注入了 `tools` 的插件上下文。
 * @param config - 已解析的插件配置；其受保护路径即为搜索根目录。
 */
export function registerSource(ctx, config) {
    ctx.tools.register(defineTool({
        name: 'omarchy_source',
        description: '搜索 Omarchy 文档、agent skill 和 shell 源码，返回文件路径、行号和摘录。只读：在猜测 Omarchy 内部实现或通过 sed 等工具读取源码前，应先用它（以及 read 工具）。路径相对于 Omarchy 根目录；符号链接和二进制资源会被跳过。',
        parameters: {
            query: { type: 'string', description: '要查找的文本，不区分大小写。省略时改为列出文件。' },
            path: {
                type: 'string',
                description: 'Omarchy 根目录下的文件或目录。默认为 docs/、agents/skills/、default/agents/skills/、shell/、manual/ 和 config/。',
            },
            glob: { type: 'string', description: '可选的 glob 过滤，例如 "*.md" 或 "**/agents/*.md"。' },
            context: { type: 'integer', description: '每条匹配前后的上下文行数，0-5。默认为 1。' },
            limit: { type: 'integer', description: '返回的最大文件或匹配数，1-50。默认为 20。' },
        },
        output: {
            schema: {
                type: 'object',
                additionalProperties: false,
                properties: {
                    root: { type: 'string' },
                    path: { type: 'string' },
                    query: { type: 'string' },
                    glob: { type: 'string' },
                    files: {
                        type: 'array',
                        items: {
                            type: 'object',
                            additionalProperties: false,
                            properties: { path: { type: 'string' }, size: { type: 'integer' } },
                        },
                    },
                    matches: {
                        type: 'array',
                        items: {
                            type: 'object',
                            additionalProperties: false,
                            properties: {
                                file: { type: 'string' },
                                line: { type: 'integer' },
                                excerpt: { type: 'string' },
                            },
                        },
                    },
                    scanned: { type: 'integer' },
                    truncated: { type: 'boolean' },
                    errors: { type: 'array', items: { type: 'string' } },
                },
            },
            render: (_args, value) => [{ type: 'text', text: JSON.stringify(value, null, 2) }],
        },
        async execute(args, exec) {
            return searchSource({
                root: config.protectedPath,
                path: args.path,
                query: args.query,
                glob: args.glob,
                context: args.context ?? 1,
                limit: args.limit ?? 20,
                signal: exec.signal,
            });
        },
    }));
}

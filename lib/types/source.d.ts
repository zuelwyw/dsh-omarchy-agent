import type { Context } from '@deepseek-ai/cordis';
import type { Config } from './config.js';
/** {@link searchSource} 找到的一个文件。 */
export interface SourceFile {
    /** 相对于 Omarchy 根目录的路径。 */
    path: string;
    /** 文件大小（字节）。 */
    size: number;
}
/** 一条带上下文的匹配行。 */
export interface SourceMatch {
    /** 相对于 Omarchy 根目录的路径。 */
    file: string;
    /** 匹配所在的行号，从 1 开始。 */
    line: number;
    /** 上下文行，每行都带行号前缀。 */
    excerpt: string;
}
/** 一次只读源码搜索的结果。 */
export interface SourceResult {
    root: string;
    path: string;
    query: string;
    glob: string;
    files: SourceFile[];
    matches: SourceMatch[];
    scanned: number;
    truncated: boolean;
    errors: string[];
}
/** {@link searchSource} 的输入参数。 */
export interface SearchOptions {
    root: string;
    path?: string;
    query?: string;
    glob?: string;
    context?: number;
    limit?: number;
    signal?: AbortSignal;
}
/**
 * 搜索 Omarchy 包管理的文档、skill 和 shell 源码，不执行任何内容。路径都解析在 `root` 之下，跳过符号链接，只读取较小的文本文件。
 * @param options - 根目录、可选的路径/查询/glob 以及结果数量限制。
 * @returns 匹配结果（未给出查询时为文件列表）以及可能产生的错误。
 */
export declare function searchSource(options: SearchOptions): Promise<SourceResult>;
/**
 * 注册只读的 `omarchy_source` 工具。
 * @param ctx - 注入了 `tools` 的插件上下文。
 * @param config - 已解析的插件配置；其受保护路径即为搜索根目录。
 */
export declare function registerSource(ctx: Context, config: Config): void;

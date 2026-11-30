import type { Context } from '@deepseek-ai/cordis';
import type { Config } from './config.js';
/**
 * 在调用方上下文的工具注册表中注册供模型使用的 Omarchy 工具。
 * @param ctx - 注入了 `tools` 的插件上下文。
 * @param config - 已解析的插件配置。
 */
export declare function applyTools(ctx: Context, config: Config): void;

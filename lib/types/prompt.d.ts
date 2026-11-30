import type { Context } from '@deepseek-ai/cordis';
import type { Config } from './config.js';
/** 稳定的段落名；同一作用域内重复注册同名段落会抛错。 */
export declare const SECTION_NAME = "dsh-omarchy-agent:conventions";
/** 顺序：把这些约定放在人格设定之后、工具指引之前。 */
export declare const SECTION_ORDER = 40;
/**
 * 在系统提示词注册表中注册 Omarchy 约定段落。
 * @param ctx - 注入了 `systemPrompt` 的插件上下文。
 * @param config - 已解析的插件配置。
 */
export declare function applyPrompt(ctx: Context, config: Config): void;

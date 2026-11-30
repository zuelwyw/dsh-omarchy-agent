import type { Context } from '@deepseek-ai/cordis';
import type { Config } from './config.js';
/**
 * 读取编程 agent 相关界面而不做任何更改：当前选中的默认 agent、dsh 是否被列出与安装，以及 Omarchy agents 面板使用的记录。此处所有命令都不会选择、安装或启动 agent。
 * @param ctx - 注入了 `tools` 的插件上下文。
 * @param config - 已解析的插件配置。
 */
export declare function registerInspectTools(ctx: Context, config: Config): void;

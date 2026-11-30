import type { Context } from '@deepseek-ai/cordis';
/**
 * 客户端插件在 `apply` 运行前所需的服务。
 * 注意：locale 由 shell 提供，我们通过 ctx.get 读取，不加入 inject 列表，
 * 以保持 smoke-client 断言的 inject === ['slots'] 不变。
 */
export declare const inject: string[];
/**
 * 为每个工具名注册一个视图。未注册的名字继续使用通用工具卡片，因此这里是增量式的。
 * 字典通过 locale 服务注册，语言由 DSH（进而由 Omarchy）决定。
 * @param ctx - 带有 `slots` 与 `locale` 的客户端根上下文。
 */
export declare function apply(ctx: Context): void;

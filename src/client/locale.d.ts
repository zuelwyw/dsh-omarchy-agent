/**
 * 本地类型垫片：DSH shell 在运行时提供 `locale` 服务，
 * 但本插件不把它列为 peer/dev 依赖（版本与 UI slots 不匹配），
 * 因此这里只声明我们需要的最小类型面，供 `ctx.get('locale')` 使用。
 * 运行时仍由 shell 注入，不改动 smoke-client 断言的 `inject = ['slots']`。
 */
import type { Context } from '@deepseek-ai/cordis'

export type Translate = (key: string, params?: Record<string, string | number>) => string

export interface LocaleFace {
  bind(ns: string): Translate
  register(ns: string, dicts: { zh: Record<string, string>; en: Record<string, string> }): () => void
  getLocale(): { active: string; revision: number }
}

declare module '@deepseek-ai/cordis' {
  interface Context {
    locale: LocaleFace
  }
}

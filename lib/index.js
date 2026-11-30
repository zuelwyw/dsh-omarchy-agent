import { Config } from './config.js';
import { createInstancePublisher } from './instance-publisher.js';
import { applyGuard } from './guard.js';
import { applyPrompt } from './prompt.js';
import { applyTools } from './tools.js';
export { Config };
/** Cordis plugin name. */
export const name = 'dsh-omarchy-agent';
/** Services this plugin requires before `apply` runs. */
export const inject = ['tools', 'systemPrompt', 'webServer'];
/**
 * Install every Omarchy contribution: tools, the safety guard, and the prompt
 * conventions section.
 * @param ctx - plugin context with `tools` and `systemPrompt` available.
 * @param config - configuration validated by {@link Config}.
 */
export function apply(ctx, config) {
    applyTools(ctx, config);
    applyGuard(ctx, config);
    applyPrompt(ctx, config);
    ctx.effect(() => async () => {
        const web = ctx.webServer;
        if (web === undefined || typeof web.getOrigin !== 'function')
            return;
        let origin;
        try {
            origin = web.getOrigin();
        }
        catch {
            return;
        }
        const match = /^https?:\/\/([^/:]+):(\d+)/.exec(origin);
        if (match === null)
            return;
        const publisher = createInstancePublisher({ origin, host: match[1], port: Number(match[2]) });
        const dispose = await publisher.start();
        await dispose();
    }, 'dsh-omarchy-agent: instance record');
}

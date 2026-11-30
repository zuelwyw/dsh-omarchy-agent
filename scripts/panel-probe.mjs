#!/usr/bin/env node
// One-shot bounded snapshot probe for the Omarchy bar panel.
// Disk-only by default. `--credits` opts into one WorkBuddy CLI read, which may
// refresh WorkBuddy's own auth state upstream; never run on a timer.
import { readFile } from 'node:fs/promises'
import { buildSnapshot } from '../lib/snapshot.js'
import { observeSystem } from '../lib/system.js'
import { readWorkbuddyCredits, cacheCredits } from '../lib/usage.js'
import { observeSessionCount } from '../lib/session-count.js'
import { observeConversation } from '../lib/conversation.js'

async function main() {
  const now = Date.now()
  const snapshot = await buildSnapshot({ now })
  snapshot.system = await observeSystem({ now })
  snapshot.sessions.total = await observeSessionCount({ now })
  const conversation = await observeConversation({ now })
  snapshot.conversation.sessionId = conversation.session
  snapshot.conversation.cwd = conversation.cwd
  snapshot.conversation.permission = conversation.permission
  if (conversation.session.status === 'ok' && conversation.session.value !== null) {
    snapshot.conversation.project = {
      value: conversation.session.value.cwd.split('/').filter(Boolean).pop() || '',
      status: 'ok',
      source: 'active-conversation',
      observedAt: conversation.session.value.observedAt,
    }
    snapshot.conversation.branch = {
      value: conversation.session.value.branch,
      status: conversation.session.value.branch === null ? 'absent' : 'ok',
      source: 'active-conversation',
      observedAt: conversation.session.value.observedAt,
    }
    snapshot.conversation.dirty = {
      value: conversation.session.value.dirty,
      status: conversation.session.value.dirty === null ? 'absent' : 'ok',
      source: 'active-conversation',
      observedAt: conversation.session.value.observedAt,
    }
  }
  if (process.argv.includes('--credits')) {
    const options = { signal: AbortSignal.timeout(10_000), timeoutMs: 10_000 }
    try {
      const previous = snapshot.usage.workbuddyCredits.value ?? null
      const result = await readWorkbuddyCredits({ workbuddyCli: '', commandTimeoutMs: 10_000 }, options, now)
      snapshot.usage.workbuddyCredits = cacheCredits(previous, result.credits, now)
    } catch (error) {
      snapshot.usage.workbuddyCredits = {
        value: null,
        status: 'failed',
        source: 'workbuddy-cli',
        observedAt: null,
        detail: error instanceof Error ? error.message : String(error),
      }
    }
  }
  process.stdout.write(`${JSON.stringify(snapshot)}\n`)
}

main().catch(error => {
  process.stderr.write(`panel-probe: ${error instanceof Error ? error.message : String(error)}\n`)
  process.exitCode = 1
})

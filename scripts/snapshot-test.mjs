// Keyless contract tests: no model, no DSH process, no installed Omarchy.
// The generated lib/ files are compiled from src/ by `mise run build`.
import assert from 'node:assert/strict'
import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  buildSnapshot,
  EMPTY_SNAPSHOT,
  mergeObservations,
} from '../lib/snapshot.js'
import {
  absent,
  displayCount,
  displayStatus,
  failed,
  legacySignals,
  observed,
  SNAPSHOT_SCHEMA_VERSION,
  stale,
} from '../lib/contract.js'
import {
  INSTANCE_SCHEMA_VERSION,
  INSTANCE_TTL_MS,
  isFreshInstance,
  processStartId,
} from '../lib/instance.js'

const now = 1_800_000_000_000
const env = { XDG_RUNTIME_DIR: await mkdtemp(join(tmpdir(), 'dsh-omarchy-agent-contract-')) }
const instance = {
  schemaVersion: INSTANCE_SCHEMA_VERSION,
  instanceId: 'instance-abc123',
  pid: 4242,
  processStartId: 'a'.repeat(24),
  origin: 'http://127.0.0.1:3081',
  host: '127.0.0.1',
  port: 3081,
  publishedAt: now - 1000,
  expiresAt: now + 1000,
}

assert.equal(isFreshInstance(instance, now, env), true)
assert.equal(isFreshInstance({ ...instance, expiresAt: now - 1 }, now, env), false)
assert.equal(isFreshInstance({ ...instance, schemaVersion: 1 }, now, env), false)
assert.equal(isFreshInstance({ ...instance, port: 70000 }, now, env), false)
assert.equal(processStartId(123, 'boot').length, 24)
assert.ok(INSTANCE_TTL_MS > 0)

const empty = EMPTY_SNAPSHOT(now)
assert.equal(empty.schemaVersion, SNAPSHOT_SCHEMA_VERSION)
assert.equal(empty.conversation.cwd.status, 'absent')
assert.equal(legacySignals(empty).cwd, null)

const snapshot = await buildSnapshot({
  now,
  env,
  listInstances: async () => [instance],
  readFile: async path => {
    if (path.endsWith('dsh-workbuddy.json')) return JSON.stringify({ todayPrompts: 73, todayTotalTokens: 103_923_596 })
    if (path.endsWith('deepseek.json')) return JSON.stringify({ todayPrompts: 0, todayTotalTokens: 0, tierLabel: '', usageStatusText: '', balance: null })
    throw new Error('ENOENT')
  },
})

assert.equal(snapshot.server.state.status, 'ok')
assert.equal(snapshot.server.origin.value, 'http://127.0.0.1:3081')
assert.equal(snapshot.usage.dshCalls.value.prompts, 73)
assert.equal(snapshot.usage.dshCalls.value.tokens, 103_923_596)
assert.deepEqual(snapshot.usage.dshCalls.value.sources, ['dsh-workbuddy', 'deepseek'])
assert.equal(snapshot.usage.accountQuota.value.available, false)
assert.equal(snapshot.conversation.cwd.status, 'absent')

const withHost = mergeObservations(snapshot, {
  sessionId: observed('session-1', 'active-conversation', now),
  cwd: observed('/home/ivan/Work', 'active-conversation', now),
  permission: failed('active-conversation', 'projection unavailable'),
})
assert.equal(withHost.conversation.cwd.value, '/home/ivan/Work')
assert.equal(withHost.conversation.permission.status, 'failed')
assert.equal(withHost.server.state.value, 'dsh-web')

assert.equal(displayCount(observed(0, 'omarchy-collector', now)), '0')
assert.equal(displayCount(observed(73, 'omarchy-collector', now)), '73')
assert.equal(displayCount(absent('omarchy-collector')), '—')
assert.equal(displayCount(failed('omarchy-collector')), '—')
assert.equal(displayCount(stale(12, 'omarchy-collector', now - 10_000)), '—')
assert.equal(displayStatus(absent('active-conversation')), '—')
assert.equal(displayStatus(observed('dsh-web', 'dsh-web-instance', now)), 'dsh-web')

console.log('snapshot test passed: versioned sources, zeros, absence, freshness, and host merge')

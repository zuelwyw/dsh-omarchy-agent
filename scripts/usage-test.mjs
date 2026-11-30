import assert from 'node:assert/strict'
import { parseWorkbuddyStatus, cacheCredits } from '../lib/usage.js'
import { failed } from '../lib/contract.js'

const now = 1_800_000_000_000
const signedIn = JSON.stringify({
  schemaVersion: 10,
  package: 'dsh-connect-workbuddy',
  status: 'signed-in',
  regions: {
    cn: { region: 'cn', status: 'signed-in', credits: 1027.31000188, accountName: 'test', accountCount: 2 },
    global: { region: 'global', status: 'signed-out', accountCount: 0 },
  },
})
const first = parseWorkbuddyStatus(signedIn, now)
assert.equal(first.status, 'ok')
assert.equal(first.value[0].credits, 1027.31000188)
assert.equal(first.value[1].credits, null)

const failedZero = parseWorkbuddyStatus(JSON.stringify({
  schemaVersion: 10,
  package: 'dsh-connect-workbuddy',
  status: 'signed-in',
  regions: {
    cn: { region: 'cn', status: 'signed-in', credits: 0, creditsError: 'network failed' },
    global: { region: 'global', status: 'signed-out', accountCount: 0 },
  },
}), now)
assert.equal(failedZero.status, 'failed')

const invalidSchema = parseWorkbuddyStatus(JSON.stringify({ schemaVersion: 1, package: 'dsh-connect-workbuddy', regions: {} }), now)
assert.equal(invalidSchema.status, 'failed')

const failedObservation = failed('workbuddy-cli', 'temporary failure')
const cached = cacheCredits(first, failedObservation, now + 1000)
assert.equal(cached.status, 'stale')
assert.equal(cached.value[0].credits, 1027.31000188)

console.log('usage test passed: WorkBuddy credits, error-zero, schema, and stale cache')

#!/usr/bin/env node
// User-initiated, identity-pinned stop of an external local DSH web instance.
// Never used by an agent tool. No restart and no kill-by-name.
import { access, readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { readInstance } from '../lib/instance.js'

function fail(message) {
  process.stderr.write(`panel-stop: ${message}\n`)
  process.exitCode = 1
}

function isPid(value) {
  return Number.isSafeInteger(value) && value > 1 && value < 4_194_304
}

function parseProcStat(line) {
  const close = line.lastIndexOf(')')
  if (close < 0) return null
  const fields = line.slice(close + 2).trim().split(/\s+/)
  return { state: fields[0], ppid: Number(fields[1]), starttime: Number(fields[19]) }
}

function parseBootId(text) {
  const value = text.trim()
  return /^[a-f0-9-]{16,64}$/.test(value) ? value : null
}

async function main() {
  const args = process.argv.slice(2)
  const pidIndex = args.indexOf('--pid')
  const originIndex = args.indexOf('--origin')
  if (pidIndex < 0 || originIndex < 0) return fail('usage: panel-stop.mjs --pid <pid> --origin <origin>')
  const pid = Number(args[pidIndex + 1])
  const origin = args[originIndex + 1]
  if (!isPid(pid)) return fail('invalid pid')
  if (typeof origin !== 'string' || !/^http:\/\/127\.0\.0\.1:\d{2,5}$/.test(origin)) return fail('invalid origin')

  const record = await readInstance(pid)
  if (record === null) return fail('instance record is absent, stale, or unreadable')
  if (record.origin !== origin || record.pid !== pid) return fail('instance identity does not match')
  if (process.getuid === undefined) return fail('owner check unavailable')
  if (record.instanceId === undefined || record.processStartId === undefined) return fail('instance identity fields missing')

  const stat = await readFile(`/proc/${pid}/stat`, 'utf8').catch(() => null)
  if (stat === null) return fail('process is gone')
  const fields = parseProcStat(stat)
  const bootId = parseBootId(await readFile('/proc/sys/kernel/random/boot_id', 'utf8').catch(() => ''))
  if (fields === null || bootId === null) return fail('cannot verify process start')
  const expected = createHash('sha256').update(`${bootId}:${fields.starttime}`).digest('hex').slice(0, 24)
  if (expected !== record.processStartId) return fail('PID was reused; refusing to stop')

  const cmdline = await readFile(`/proc/${pid}/cmdline`, 'utf8').catch(() => '')
  if (!cmdline.includes('dsh') || !cmdline.includes('web')) return fail('target is not a dsh web process')
  if (fields.state === 'Z' || fields.state === 'X') return fail('target already exited')

  let pidfd = null
  if (typeof process.pidfdOpen === 'function') {
    try { pidfd = process.pidfdOpen(pid) } catch { return fail('pidfdOpen failed') }
  } else {
    return fail('pidfd is unavailable; refusing PID-based stop')
  }

  process.kill(pidfd, 'SIGTERM')
  pidfd.close?.()

  const deadline = Date.now() + 5000
  while (Date.now() < deadline) {
    try {
      await access(`/proc/${pid}`)
      await new Promise(resolve => setTimeout(resolve, 200))
    } catch {
      process.stdout.write('stopped\n')
      return
    }
  }
  return fail('SIGTERM sent but process did not exit; no SIGKILL attempted')
}

main().catch(error => fail(error instanceof Error ? error.message : String(error)))

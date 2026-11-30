#!/usr/bin/env python3
"""Identity-pinned, user-initiated stop of one external local DSH Web process.

No kill-by-name, no restart, no SIGKILL. The caller must supply the exact
origin published in the instance record. PID reuse is guarded by comparing the
kernel boot id + process starttime hash against the record.
"""
from __future__ import annotations

import argparse
import hashlib
import os
import signal
import sys
import time
from pathlib import Path


def fail(message: str) -> int:
    print(f"panel-stop: {message}", file=sys.stderr)
    return 1


def proc_field(path: Path, index: int) -> str | None:
    try:
        raw = path.read_text(encoding="utf8", errors="replace")
    except OSError:
        return None
    if path.name == "stat":
        close = raw.rfind(")")
        if close < 0:
            return None
        fields = raw[close + 2 :].strip().split()
        idx = index - 3  # pid (1) and comm (2) are removed from the split list
        return fields[idx] if idx >= 0 and idx < len(fields) else None
    parts = raw.strip().split()
    return parts[index] if index < len(parts) else None


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--pid", type=int, required=True)
    parser.add_argument("--origin", required=True)
    args = parser.parse_args()
    pid = args.pid
    if pid <= 1 or pid >= 4194304:
        return fail("invalid pid")
    if not args.origin.startswith("http://127.0.0.1:") or not args.origin.split(":")[-1].isdigit():
        return fail("invalid origin")

    import json
    import stat as statmod

    runtime = Path(os.environ.get("XDG_RUNTIME_DIR") or (Path("/tmp") / f"dsh-omarchy-agent-{os.environ.get('USER', 'user')}"))
    record_path = runtime / "dsh-omarchy-agent" / f"instance-{pid}.json"
    try:
        info = record_path.lstat()
        if not statmod.S_ISREG(info.st_mode) or info.st_uid != os.getuid() or info.st_size > 16384:
            return fail("instance record is not a trusted regular file")
        record = json.loads(record_path.read_text(encoding="utf8"))
    except (OSError, ValueError):
        return fail("instance record is absent, stale, or unreadable")
    if not isinstance(record, dict) or record.get("schemaVersion") != 2:
        return fail("unsupported instance record")
    if record.get("origin") != args.origin or record.get("pid") != pid:
        return fail("instance identity does not match")
    now_ms = int(time.time() * 1000)
    if not isinstance(record.get("expiresAt"), int) or record["expiresAt"] <= now_ms:
        return fail("instance record expired")

    stat = proc_field(Path(f"/proc/{pid}/stat"), 52)  # field 52 = starttime
    state = proc_field(Path(f"/proc/{pid}/stat"), 3)
    boot = proc_field(Path("/proc/sys/kernel/random/boot_id"), 0)
    if stat is None or state is None or boot is None:
        return fail("process details unavailable")
    expected = hashlib.sha256(f"{boot}:{stat}".encode()).hexdigest()[:24]
    if expected != record.get("processStartId"):
        return fail("PID was reused; refusing to stop")
    if state in ("Z", "X"):
        return fail("target already exited")

    try:
        cmdline = Path(f"/proc/{pid}/cmdline").read_text(encoding="utf8", errors="replace")
    except OSError:
        return fail("process is gone")
    if "dsh" not in cmdline or "web" not in cmdline:
        return fail("target is not a dsh web process")

    try:
        pidfd = os.pidfd_open(pid)
    except OSError as exc:
        return fail(f"pidfdOpen failed: {exc}")
    try:
        signal.pidfd_send_signal(pidfd, signal.SIGTERM)
    except OSError as exc:
        os.close(pidfd)
        return fail(f"SIGTERM failed: {exc}")
    os.close(pidfd)

    deadline = time.monotonic() + 5.0
    while time.monotonic() < deadline:
        if not Path(f"/proc/{pid}").exists():
            print("stopped")
            return 0
        time.sleep(0.2)
    return fail("SIGTERM sent but process did not exit; no SIGKILL attempted")


if __name__ == "__main__":
    raise SystemExit(main())

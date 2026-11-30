#!/usr/bin/env bash
# Resolve a usable Node runtime without depending on the shell's PATH.
set -euo pipefail
if command -v node >/dev/null 2>&1; then
  exec node "$@"
fi
for candidate in \
  "$HOME/.local/bin/node" \
  "$HOME/.local/share/mise/installs/node/latest/bin/node" \
  /usr/bin/node /usr/local/bin/node; do
  if [[ -x $candidate ]]; then
    exec "$candidate" "$@"
  fi
done
printf 'panel-probe: no Node runtime found\n' >&2
exit 127

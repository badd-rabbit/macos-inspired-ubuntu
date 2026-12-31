#!/usr/bin/env bash
# Puts your desktop back to how it was before the first ./install.sh
set -euo pipefail
cd "$(dirname "$0")"
if [ -e /usr/local/share/mac-login.gresource ]; then
  echo "First bring back Ubuntu's login screen:  sudo scripts/login-screen.sh remove" >&2
  exit 1
fi
exec scripts/restore.sh

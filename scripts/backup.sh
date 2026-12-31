#!/usr/bin/env bash
# Save everything the project changes in the user account. Never overwrites an earlier backup.
set -euo pipefail
root=$(cd "$(dirname "$0")/.." && pwd)
out="$root/backup/$(date +%Y%m%d-%H%M%S)"
mkdir -p "$out"
dconf dump /org/gnome/ > "$out/gnome.dconf"
gsettings get org.gnome.shell enabled-extensions > "$out/enabled-extensions.txt"  # works without a running shell
for d in .config/gtk-3.0 .config/gtk-4.0 .config/burn-my-windows .local/share/applications; do
  if [ -d "$HOME/$d" ]; then mkdir -p "$out/home/$(dirname "$d")"; cp -a "$HOME/$d" "$out/home/$d"; fi
done
# A brand-new account has no settings yet; an empty section restores to exactly that.
[ -s "$out/gnome.dconf" ] || echo "[/]" > "$out/gnome.dconf"
chmod -R go-rwx "$out"
echo "$out"

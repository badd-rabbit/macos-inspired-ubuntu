#!/usr/bin/env bash
# Give pinned snap apps their MacTahoe icons, using marked copies of their launchers.
# Usage: snap-icons.sh [remove]   Run again after a snap update to refresh the copies.
set -euo pipefail
from=/var/lib/snapd/desktop/applications
to="$HOME/.local/share/applications"
theme="$HOME/.local/share/icons/MacTahoe/apps/scalable"
mark='X-MacTahoe-Icon=true'

if [ "${1:-}" = remove ]; then
  for f in "$to"/*.desktop; do
    if grep -qxF "$mark" "$f" 2>/dev/null; then rm -- "$f"; echo "removed ${f##*/}"; fi
  done
  exit
fi

mkdir -p "$to"
while read -r app icon; do
  src="$from/$app.desktop" dst="$to/$app.desktop"
  if [ ! -f "$src" ]; then echo "skip $app: not installed"; continue; fi
  if [ ! -e "$theme/$icon.svg" ]; then echo "skip $app: no icon $icon"; continue; fi
  if [ -e "$dst" ] && ! grep -qxF "$mark" "$dst"; then echo "skip $app: you have your own launcher"; continue; fi
  # Only the first Icon= line, which is the app's own; later ones belong to its menu actions.
  awk -v icon="$icon" -v mark="$mark" '!done && /^Icon=/ {print "Icon=" icon; print mark; done=1; next} {print}' "$src" > "$dst"
  echo "$app -> $icon"
done <<'LIST'
firefox_firefox firefox
brave_brave brave
thunderbird_thunderbird thunderbird
snap-store_snap-store snap-store
drawio_drawio drawio
joplin-desktop_joplin-desktop joplin
android-studio_android-studio android-studio
obsidian_obsidian obsidian
code_code visual-studio-code
pycharm_pycharm pycharm
blender_blender blender
LIST

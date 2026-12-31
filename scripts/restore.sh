#!/usr/bin/env bash
# Put GNOME settings and ~/.config/gtk-4.0 back to a backup (default: the oldest, pre-project one).
set -euo pipefail
export LC_ALL=C  # sort and comm must agree on order
root=$(cd "$(dirname "$0")/.." && pwd)
src=${1:-$(find "$root/backup" -mindepth 1 -maxdepth 1 -type d | sort | head -n1)}
[ -s "$src/gnome.dconf" ] || { echo "no usable backup in: $src" >&2; exit 1; }
src=$(cd "$src" && pwd)
echo "Restoring from: $src"
read -rp "All GNOME settings return to that date. Continue? [y/N] " a
[ "$a" = y ] || { echo "Cancelled, nothing changed."; exit 1; }
saved=$("$root/scripts/backup.sh")
echo "Current state saved to: $saved"
"$root/scripts/appearance.sh" remove # or it would set the theme again
# Load first, then drop only keys added since. Clearing everything first makes the running shell rewrite the app grid.
keys() { awk '/^\[.*\]$/ {s=substr($0,2,length($0)-2); s=(s=="/")?"":s"/"; next} /=/ {print "/org/gnome/" s substr($0,1,index($0,"=")-1)}' "$1" | sort; }
dconf load /org/gnome/ < "$src/gnome.dconf"
comm -13 <(keys "$src/gnome.dconf") <(keys "$saved/gnome.dconf") | while IFS= read -r k; do dconf reset "$k"; done
# Safe to remove: backup.sh has just copied the current folder. A fresh Ubuntu may have had none.
rm -rf "$HOME/.config/gtk-4.0"
if [ -d "$src/home/.config/gtk-4.0" ]; then
  cp -a "$src/home/.config/gtk-4.0" "$HOME/.config/gtk-4.0"
fi
"$root/scripts/snap-icons.sh" remove
echo "Done. Log out and back in."

#!/usr/bin/env bash
# Turns Ubuntu 26.04 (GNOME 50) into a Mac-like desktop. Run it as your normal user: ./install.sh
# Your settings are saved first. Undo everything with ./uninstall.sh
set -euo pipefail
cd "$(dirname "$0")"
root=$PWD
ext="$HOME/.local/share/gnome-shell/extensions"
step() { printf '\n\033[1;34m==> %s\033[0m\n' "$*"; }
die() { printf '\n\033[1;31m%s\033[0m\n' "$*" >&2; exit 1; }
trap 'printf "\n\033[1;31mStopped at line %s. Fix the error above and run ./install.sh again.\033[0m\n" "$LINENO" >&2' ERR

[ "$(id -u)" != 0 ] || die "Run this without sudo. It asks for your password when it needs it."
case "$(gnome-shell --version 2>/dev/null)" in
  'GNOME Shell 50'*) ;;
  *) die "This needs GNOME 50, which comes with Ubuntu 26.04. Nothing was changed." ;;
esac
[ -n "${DBUS_SESSION_BUS_ADDRESS:-}" ] || die "Run this in a terminal on your desktop, not over SSH."

step "1/5 Packages"
missing=()
for p in git curl unzip patch sassc libxml2-utils libglib2.0-bin libgio-2.0-dev-bin dconf-cli fonts-inter gnome-shell-extension-user-theme; do
  dpkg-query -W -f='${Status}' "$p" 2>/dev/null | grep -q 'ok installed' || missing+=("$p")
done
if ((${#missing[@]})); then
  echo "Installing: ${missing[*]}"
  sudo apt-get update
  sudo apt-get install -y "${missing[@]}"
fi

step "2/5 Downloads (about 100 MB)"
work=$(mktemp -d); trap 'rm -rf "$work"' EXIT
# Exact versions, because these run inside your desktop and only these were reviewed and tested.
while read -r repo commit; do
  dir="vendor/${repo#*/}"
  [ "$(git -C "$dir" rev-parse --show-prefix HEAD 2>/dev/null)" = $'\n'"$commit" ] && continue
  echo "$repo"
  git init -q "$dir"
  git -C "$dir" fetch -q --depth 1 "https://github.com/$repo.git" "$commit"
  git -C "$dir" checkout -q FETCH_HEAD
done <<'REPOS'
NarkAgni/dhruva 6eed1f6a6cd70c95cc25d47698298894ca3f4992
ryohsuke1231/liquid-glass 9962d0b2b8c407037744c3eb4715c59af4a7eab8
vinceliuice/MacTahoe-gtk-theme 1e45e19f510edb8cde18fa84d6cd5319f60b086b
vinceliuice/MacTahoe-icon-theme 839848b9a8a38a92a6936e30c4abe35cc6f2546d
REPOS
get() { curl -fsSL --retry 3 -o "$work/$1" "$3"; echo "$2  $work/$1" | sha256sum -c --quiet; }
get corners.zip 648c9f30ed3b1489fbfd1f63437fe9d8520857f0644c08774a23f369a0f531b3 \
  https://extensions.gnome.org/extension-data/rounded-window-cornersfxgn.v25.shell-extension.zip
get cursor.tar.xz 9c6e5e13b068ce51a9e90a9abd6ce232ec7d25d4ceb05aa8ac76efbb99c76762 \
  https://github.com/ful1e5/apple_cursor/releases/download/v2.0.1/macOS.tar.xz

step "3/5 Saving your current settings"
scripts/backup.sh

step "4/5 Themes, icons, wallpaper and extensions (takes a few minutes)"
# The theme installers fail on a path with a space, and one of them needs a terminal.
cp -a vendor/MacTahoe-gtk-theme vendor/MacTahoe-icon-theme "$work/"
quiet() { "$@" > "$work/log" 2>&1 < /dev/null || { tail -n 30 "$work/log" >&2; return 1; }; }
(cd "$work/MacTahoe-gtk-theme" && TERM=xterm quiet script -qec './install.sh -l --shell -i apple' /dev/null)
(cd "$work/MacTahoe-icon-theme" && quiet ./install.sh)
mkdir -p "$HOME/.local/share/gnome-background-properties" "$HOME/.icons"
(cd "$work/MacTahoe-gtk-theme/wallpaper" && quiet ./install-gnome-backgrounds.sh)
[ -d "$HOME/.icons/macOS" ] || tar -xf "$work/cursor.tar.xz" -C "$HOME/.icons" ./macOS

mkdir -p "$ext/dhruva@narkagni"
(cd vendor/dhruva && cp -r extension.js prefs.js metadata.json stylesheet.css icons schemas src LICENSE "$ext/dhruva@narkagni/")
cp -r vendor/liquid-glass/liquid-glass@thinkingcoding1231.gmail.com "$ext/"
unzip -qo "$work/corners.zip" -d "$ext/rounded-window-corners@fxgn"
for x in dhruva@narkagni liquid-glass@thinkingcoding1231.gmail.com rounded-window-corners@fxgn; do
  glib-compile-schemas "$ext/$x/schemas"
done

step "5/5 Settings"
scripts/apply.sh > /dev/null
scripts/snap-icons.sh | grep -v '^skip' || true
scripts/glass.sh setup

cat <<DONE

Done. Save your work, then log out and back in to see it.

Keep this folder: day and night switching and the undo both need it.
  $root
Undo everything:         ./uninstall.sh
Mac login screen too:    sudo scripts/login-screen.sh install
DONE

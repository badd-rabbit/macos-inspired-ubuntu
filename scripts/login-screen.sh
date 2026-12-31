#!/usr/bin/env bash
# Mac look for the login screen: Ubuntu's own login theme plus our wallpaper and a few styles.
# It is a separate file, registered as an alternative, so no system file is overwritten.
# Usage: sudo scripts/login-screen.sh install | remove      (build FILE makes the theme without installing it)
set -euo pipefail

here=$(cd "$(dirname "$0")/.." && pwd)
stock=/usr/share/gnome-shell/theme/Yaru/gnome-shell-theme.gresource
ours=/usr/local/share/mac-login.gresource
link=/usr/share/gnome-shell/gdm-theme.gresource
prefix=/org/gnome/shell/theme

build() {
  local out tmp path
  out=$(realpath -m "$1"); tmp=$(mktemp -d); trap "rm -rf '$tmp'" EXIT
  {
    echo "<gresources><gresource prefix=\"$prefix\">"
    for path in $(gresource list "$stock"); do
      path=${path#"$prefix"/}
      mkdir -p "$tmp/$(dirname "$path")"
      gresource extract "$stock" "$prefix/$path" > "$tmp/$path"
      echo "<file>$path</file>"
    done
    echo "<file>login.jpeg</file></gresource></gresources>"
  } > "$tmp/theme.xml"
  cp "$here/vendor/MacTahoe-gtk-theme/wallpaper/MacTahoe-night.jpeg" "$tmp/login.jpeg"
  cat >> "$tmp/gdm.css" <<CSS

/* Mac look */
stage { font-family: "Inter", sans-serif; }
#lockDialogGroup { background-image: url("resource://$prefix/login.jpeg"); background-size: cover; }
.login-dialog .login-dialog-prompt-entry { border-radius: 999px; padding: 9px 16px; background-color: rgba(255, 255, 255, 0.2); border-color: transparent; color: white; }
.login-dialog .login-dialog-prompt-entry:hover, .login-dialog .login-dialog-prompt-entry:focus { background-color: rgba(255, 255, 255, 0.28) !important; border-color: transparent !important; box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.45) !important; }
.login-dialog-user-list-view .login-dialog-user-list .login-dialog-user-list-item { border-radius: 24px; background-color: rgba(255, 255, 255, 0.12) !important; border-color: transparent !important; }
.login-dialog-user-list-view .login-dialog-user-list .login-dialog-user-list-item:hover, .login-dialog-user-list-view .login-dialog-user-list .login-dialog-user-list-item:focus, .login-dialog-user-list-view .login-dialog-user-list .login-dialog-user-list-item:selected { background-color: rgba(255, 255, 255, 0.26) !important; box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.45) !important; }
.login-dialog .login-dialog-not-listed-button { border-radius: 999px; background-color: rgba(255, 255, 255, 0.12); }
.login-dialog .login-dialog-button { background-color: rgba(255, 255, 255, 0.16); }
.login-dialog .login-dialog-button:hover, .login-dialog .login-dialog-button:focus { background-color: rgba(255, 255, 255, 0.3); }
CSS
  glib-compile-resources --sourcedir="$tmp" --target="$tmp/out" "$tmp/theme.xml"
  gresource list "$tmp/out" | grep -qx "$prefix/gdm.css"
  install -m 644 "$tmp/out" "$out"
}

case "${1:-}" in
  build) build "$2" ;;
  install)
    build "$ours"
    update-alternatives --install "$link" gdm-theme.gresource "$ours" 20
    echo "Done. The new login screen shows after you log out." ;;
  # The switch goes first: a missing theme file would stop the login screen from starting.
  remove)
    update-alternatives --remove gdm-theme.gresource "$ours"
    rm -f "$ours"
    echo "Done. Ubuntu's login screen is back." ;;
  *) sed -n '2,4s/^# //p' "$0"; exit 1 ;;
esac

#!/usr/bin/env bash
# Stage 6: glass, one surface at a time. Usage: glass.sh start | stop | setup | <surface> on|off
# Surfaces: dock menus control-center windows. setup turns all of them on for the next login (used by install.sh).
set -euo pipefail
. "$(dirname "$0")/lib.sh"
id=liquid-glass@thinkingcoding1231.gmail.com
dir="$HOME/.local/share/gnome-shell/extensions/$id/schemas"
usage() { sed -n '2,3s/^# //p' "$0" >&2; exit 2; }
# For what people choose themselves in the Control Center, so that installing again does not undo it.
first_key() { [ -n "$(dconf read "/org/gnome/shell/extensions/liquid-glass/$1")" ] || set_key "$1" "$2"; }
set_key() { gsettings --schemadir "$dir" set "org.gnome.shell.extensions.$id" "$1" "$2"; }
active() { LC_ALL=C gnome-extensions info "$1" 2>/dev/null | grep -q 'State: ACTIVE'; }
corners() { # smoothing, skip modern apps, apps to leave alone
  local rwc path; rwc=org.gnome.shell.extensions.rounded-window-corners-reborn
  path="$HOME/.local/share/gnome-shell/extensions/rounded-window-corners@fxgn"
  [ -f "$path/schemas/gschemas.compiled" ] || { echo "Rounded Window Corners is not installed, run install.sh" >&2; exit 1; }
  # Without its version number, the extension takes this for an old setup and resets the corners at its first start.
  gsettings --schemadir "$path/schemas" set $rwc settings-version 9
  gsettings --schemadir "$path/schemas" set $rwc skip-libadwaita-app "$2"
  gsettings --schemadir "$path/schemas" set $rwc blacklist "$3"
  gsettings --schemadir "$path/schemas" set $rwc global-rounded-corner-settings \
    "{'padding': <{'left': uint32 2, 'right': 2, 'top': 2, 'bottom': 2}>, 'keepRoundedCorners': <{'maximized': true, 'fullscreen': true}>, 'borderRadius': <uint32 15>, 'smoothing': <$1>, 'borderColor': <(0.5, 0.5, 0.5, 1.0)>, 'enabled': <true>}"
}
surface() { # name, true|false
  case $1 in
    dock) set_key enable-dock-glass "$2" ;;
    menus) for k in menu extra-menu notification osd; do set_key "enable-$k-glass" "$2"; done ;;
    control-center) set_key enable-quick-settings-glass "$2" ;;
    windows) set_key enable-application-glass "$2" ;;
    *) usage ;;
  esac
}
surfaces='dock menus control-center windows'
apps="['org.gnome.Nautilus', 'org.gnome.Settings', 'org.gnome.Ptyxis']"

configure() {
  while read -r key value; do set_key "$key" "$value"; done <<'KEYS'
enable-launcher true
launcher-shortcut ['<Super>space']
launcher-blur-radius 6
blur-method 1
glass-blur-downscale 2
glass-displacement-scale 35
glass-rim-intensity 0.9
glass-rim-width 3
dock-blur-radius 1
dock-tint-strength 0.04
glass-corner-smoothing 0.6
menu-corner-radius 32
notification-corner-radius 22
osd-corner-radius 22
menu-blur-radius 6
panel-menu-blur-radius 6
notification-blur-radius 6
osd-blur-radius 6
quick-settings-apply-to 1
quick-settings-glass-expand 0
quick-settings-toggle-tint-strength 0.7
quick-settings-toggle-corner-radius 26
dock-corner-radius 20
application-corner-radius 22
application-glass-all-windows false
application-blur-radius 8
desktop-widget-blur-radius 6
KEYS
  # Desktop widgets: off, and at the top left because the desktop icons are at the top right. The clock fits one place of the 2x2 grid.
  while read -r key value; do first_key "$key" "$value"; done <<'KEYS'
enable-glass-clock false
desktop-widgets-position top-left
glass-clock-position top-left
glass-clock-size 125
glass-clock-height 1.6
glass-clock-stretch 1.15
glass-clock-font Barlow Condensed Bold
KEYS
  set_key application-window-whitelist "$apps"
  # That extension stops Liquid Glass from drawing on the windows it covers, so the glass apps are left out.
  corners 0.3 false "$apps"
}

[ -f "$dir/gschemas.compiled" ] || { echo "Liquid Glass is not installed, see docs/install.md stage 6" >&2; exit 1; }
case "${1:-}" in
  start)
    active dhruva@narkagni || { echo "The dock is not running. Log out and in, and check it first." >&2; exit 1; }
    for s in $surfaces; do surface "$s" false; done
    configure
    gnome-extensions disable blur-my-shell@aunetx 2>/dev/null || true # not everyone has these two
    gnome-extensions disable burn-my-windows@schneegans.github.com 2>/dev/null || true
    gnome-extensions enable "$id"
    "$(dirname "$0")/appearance.sh" sync # the tints
    echo "Glass is running with every surface off. Next: glass.sh dock on" ;;
  setup)
    configure
    for s in $surfaces; do surface "$s" true; done
    # Listed as disabled only if present, because they draw over the same places.
    for old in blur-my-shell@aunetx burn-my-windows@schneegans.github.com; do
      case $(gsettings get org.gnome.shell enabled-extensions) in *"'$old'"*) list_add disabled-extensions "$old" ;; esac
    done
    list_add enabled-extensions rounded-window-corners@fxgn
    list_add enabled-extensions "$id" ;;
  stop)
    gnome-extensions disable "$id"
    corners 0.1 true '[]'
    gnome-extensions enable blur-my-shell@aunetx 2>/dev/null || true
    gnome-extensions enable burn-my-windows@schneegans.github.com 2>/dev/null || true ;;
  *) case "${2:-}" in on) surface "$1" true ;; off) surface "$1" false ;; *) usage ;; esac ;;
esac

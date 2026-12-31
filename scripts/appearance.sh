#!/usr/bin/env bash
# Stage 9: light by day (07:00 to 18:00), dark by night. Usage: appearance.sh light | dark | auto | sync | watch | install | remove
# sync makes everything follow GNOME's own Dark Style setting; watch keeps doing so.
set -euo pipefail
units="$HOME/.config/systemd/user"
interface='org.gnome.desktop.interface'

sync() {
  local mode=light Mode=Light text=dark tint="'#ffffff'" strength=0.35
  if [ "$(gsettings get $interface color-scheme)" = "'prefer-dark'" ]; then mode=dark Mode=Dark text=light tint="'#101018'" strength=0.3; fi
  # One write, so that everything changes together.
  {
    printf "[desktop/interface]\ngtk-theme='MacTahoe-%s'\nicon-theme='MacTahoe-%s'\n" "$Mode" "$mode"
    printf "[shell/extensions/user-theme]\nname='MacTahoe-%s'\n" "$Mode"
    echo '[shell/extensions/liquid-glass]'
    for surface in menu panel-menu notification osd quick-settings application launcher desktop-widget; do
      printf '%s-tint-color=%s\n%s-tint-strength=%s\n' $surface "$tint" $surface $strength
    done
    printf "desktop-widget-adaptive-text-preference='%s'\n" $text
  } | dconf load /org/gnome/
}

case "${1:-}" in
  light) gsettings set $interface color-scheme default; sync ;;
  dark) gsettings set $interface color-scheme prefer-dark; sync ;;
  auto) hour=$(date +%-H); if ((hour >= 7 && hour < 18)); then "$0" light; else "$0" dark; fi ;;
  sync) sync ;;
  watch) "$0" auto; gsettings monitor $interface color-scheme | while read -r _; do sync; done ;;
  install)
    self=$(realpath "$0"); mkdir -p "$units"
    cat > "$units/appearance-watch.service" <<UNIT
[Unit]
Description=Theme follows light and dark mode
PartOf=graphical-session.target
After=graphical-session.target
[Service]
ExecStart=/bin/bash "$self" watch
Restart=on-failure
[Install]
WantedBy=graphical-session.target
UNIT
    cat > "$units/appearance.service" <<UNIT
[Unit]
Description=Light or dark mode by time of day
[Service]
Type=oneshot
ExecStart=/bin/bash "$self" auto
UNIT
    # A time that passes during sleep fires on wake-up.
    cat > "$units/appearance.timer" <<UNIT
[Unit]
Description=Light at 07:00, dark at 18:00
[Timer]
OnCalendar=07:00
OnCalendar=18:00
AccuracySec=1s
[Install]
WantedBy=timers.target
UNIT
    systemctl --user daemon-reload
    systemctl --user enable --now appearance.timer appearance-watch.service ;;
  remove)
    systemctl --user disable --now appearance.timer appearance-watch.service 2>/dev/null || true
    rm -f "$units"/appearance.{service,timer} "$units/appearance-watch.service"
    systemctl --user daemon-reload ;;
  *) sed -n '2,3s/^# //p' "$0" >&2; exit 2 ;;
esac

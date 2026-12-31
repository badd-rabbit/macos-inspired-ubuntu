#!/usr/bin/env bash
# Apply the settings of each finished stage (3, 5, 7, 8 and 9 so far).
set -euo pipefail
. "$(dirname "$0")/lib.sh"
ut=user-theme@gnome-shell-extensions.gcampax.github.com
bg="file://$HOME/.local/share/backgrounds/MacTahoe"
[ -f "$HOME/.themes/MacTahoe-Dark/index.theme" ] && [ -d "$HOME/.local/share/icons/MacTahoe-dark" ] \
  && [ -f "$HOME/.local/share/backgrounds/MacTahoe/MacTahoe-night.jpeg" ] && [ -f "$HOME/.config/gtk-4.0/gtk-Dark.css" ] \
  || { echo "MacTahoe is not fully installed, see docs/install.md stage 3" >&2; exit 1; }

i=org.gnome.desktop.interface
gsettings set $i font-name 'Inter 10'
gsettings set $i accent-color blue
gsettings set $i clock-show-weekday true
if [ -d "$HOME/.icons/macOS" ] || [ -d "$HOME/.local/share/icons/macOS" ]; then gsettings set $i cursor-theme macOS; fi
gsettings set org.gnome.desktop.wm.preferences button-layout 'close,minimize,maximize:'
gsettings set org.gnome.desktop.background picture-uri "$bg/MacTahoe-day.jpeg"
gsettings set org.gnome.desktop.background picture-uri-dark "$bg/MacTahoe-night.jpeg"
dconf write /org/gnome/shell/extensions/ding/start-corner "'top-right'"

# Ubuntu's own style forces a black top bar with !important, which beats the theme's transparent one.
for css in "$HOME"/.themes/MacTahoe-{Dark,Light}/gnome-shell/gnome-shell.css; do
  grep -q 'clear top bar' "$css" || printf '\n/* clear top bar */\n#panel { background-color: transparent !important; box-shadow: none !important; }\n' >> "$css"
  # The Dynamic Island is 45 px, and must not hang over the windows. Keep in step with REST_HEIGHT in its extension.js.
  grep -q 'tall top bar' "$css" || printf '\n/* tall top bar */\n#panel { height: 49px !important; }\n' >> "$css"
  # Switched-on Control Center tiles: accent colour with white text, as on macOS. The theme's white tiles are unreadable on glass.
  grep -q 'accent tiles' "$css" || cat >> "$css" <<'CSS'

/* accent tiles */
.quick-toggle:checked, .quick-toggle:checked:hover, .quick-toggle:checked:active { background-color: -st-accent-color !important; color: white; }
.quick-toggle-has-menu .quick-toggle:checked .quick-toggle-icon { background-color: -st-accent-color; color: white; }
CSS
done
# Pop-up menus of the Control Center and dialogs have no glass behind them, so the theme's see-through panels are unreadable there.
for mode in Light Dark; do
  css="$HOME/.themes/MacTahoe-$mode/gnome-shell/gnome-shell.css"
  if [ $mode = Light ]; then panel='#f5f5f7' text='#1d1d1f' shade='0, 0, 0'; else panel='#2a2a2e' text='white' shade='255, 255, 255'; fi
  grep -q 'solid pop-ups' "$css" || cat >> "$css" <<CSS

/* solid pop-ups */
.quick-toggle-menu { background-color: $panel !important; color: $text !important; border-color: rgba($shade, 0.1) !important; }
.quick-toggle-menu .header, .quick-toggle-menu .popup-menu-item, .quick-toggle-menu .popup-menu-item:active { color: $text !important; }
.quick-toggle-menu .popup-menu-item:hover, .quick-toggle-menu .popup-menu-item:focus, .quick-toggle-menu .popup-menu-item:selected { background-color: rgba($shade, 0.1) !important; color: $text !important; }
.quick-toggle-menu .header .icon { background-color: rgba($shade, 0.1); color: $text; }
.quick-toggle-menu .header .icon.active { background-color: -st-accent-color; color: white; }
.modal-dialog { background-color: $panel; }
CSS
done
# The day wallpaper is pale at the top, so light mode gets dark bar icons, as on macOS. The overview and lock screen stay dark.
css="$HOME/.themes/MacTahoe-Light/gnome-shell"
sed -E 's/(fill[:=]"?)(#fff(fff)?|white)/\1#1d1d1f/g' "$css/assets/activities.svg" > "$css/assets/activities-dark.svg"
grep -q 'dark bar icons' "$css/gnome-shell.css" || cat >> "$css/gnome-shell.css" <<'CSS'

/* dark bar icons */
#panel .panel-button, #panel .panel-button:hover, #panel .panel-button:active, #panel .panel-button:focus, #panel .panel-button:checked { color: #1d1d1f; }
#panel .panel-button .system-status-icon { color: #1d1d1f !important; }
#panel .panel-button#panelActivities { background-image: url("assets/activities-dark.svg"); }
#panel:overview .panel-button, #panel:overview .panel-button:hover, #panel.unlock-screen .panel-button, #panel.login-screen .panel-button, #panel.lock-screen .panel-button { color: white; }
#panel:overview .panel-button .system-status-icon, #panel.unlock-screen .panel-button .system-status-icon { color: white !important; }
#panel:overview .panel-button#panelActivities { background-image: url("assets/activities.svg"); }
/* Pale Control Center tiles need dark text. */
.quick-settings, .quick-settings StLabel, .quick-settings StIcon, .quick-settings .quick-toggle, .quick-settings .icon-button { color: #1d1d1f !important; }
CSS
# Modern apps: both looks in one file, so that open apps switch at once. The light one lacks six commas.
# gtk.css starts as a link to the dark look, so replace it instead of writing through it.
gtk4="$HOME/.config/gtk-4.0"
sed -i 's/black 6% #/black 6%, #/' "$gtk4/gtk-Light.css"
for m in Light Dark; do
  printf '@media (prefers-color-scheme: %s) {\n' "${m,}"; cat "$gtk4/gtk-$m.css"; printf '\n}\n'
done > "$gtk4/gtk.css.new"
mv -T "$gtk4/gtk.css.new" "$gtk4/gtk.css"

# Stage 9: day and night. Emptying the name first makes the running shell reload the theme.
gsettings set org.gnome.shell.extensions.user-theme name ''
"$(dirname "$0")/appearance.sh" sync
"$(dirname "$0")/appearance.sh" install

# Stage 7: Mac shortcuts. App search on Super+Space is set by glass.sh, because Liquid Glass provides it.
k=org.gnome.desktop.wm.keybindings
gsettings set $k close "['<Alt>F4', '<Super>q']"
gsettings set $k minimize "['<Super>h', '<Super>m']"
gsettings set $k switch-input-source "['XF86Keyboard']"
gsettings set $k switch-input-source-backward "['<Shift>XF86Keyboard']"
gsettings set org.gnome.shell.keybindings toggle-message-tray "['<Super>v']"

# Stage 5: Dhruva dock, from its own "macOS Dock" preset, minus the light colour. Lyrics off for privacy.
dock="$HOME/.local/share/gnome-shell/extensions/dhruva@narkagni"
if [ -f "$dock/schemas/gschemas.compiled" ]; then
  while read -r key value; do
    gsettings --schemadir "$dock/schemas" set org.gnome.shell.extensions.dhruva "$key" "$value"
  done <<'KEYS'
active-preset macos
icon-size 48
dock-margin 6
border-radius 20
hover-zoom true
hover-zoom-factor 1.3
hover-zoom-rise 6
click-effect bounce
minimize-effect magic-lamp
minimized-thumbnails true
hide-mode intelligent
indicator-color-mode dominant
music-pill-lyrics false
indicator-size 3
show-apps-preview true
show-downloads true
show-trash true
KEYS
  # App names like macOS: quick, small, no window thumbnails. Loads at the next login.
  grep -q 'TOOLTIP_DELAY_MS = 40;' "$dock/src/ui/magnifier/MagnifierFrameEngine.js" \
    || patch -s -p1 -d "$dock" < "$(dirname "$0")/../patches/dhruva-mac-labels.patch"
  # Its trash dialog has fixed white text, unreadable in light mode. Loads at the next login.
  grep -q '16.5pt; color: #ffffff' "$dock/src/ui/context-menu/TrashActionsHandler.js" \
    && patch -s -p1 -d "$dock" < "$(dirname "$0")/../patches/dhruva-trash-dialog.patch"
  # The default launcher icon is Dhruva's own star logo.
  gsettings --schemadir "$dock/schemas" set org.gnome.shell.extensions.dhruva custom-grid-icon \
    "$HOME/.local/share/icons/MacTahoe/apps/scalable/view-app-grid.svg"
fi

list_add enabled-extensions "$ut"
if [ -f "$dock/schemas/gschemas.compiled" ]; then
  list_add enabled-extensions dhruva@narkagni
  # Two docks fight over the same space. Ubuntu enables its own by default, so it must be listed as disabled.
  list_add disabled-extensions ubuntu-dock@ubuntu.com
fi

# Stage 8: our own Dynamic Island. Edit the project copy, then run this again.
island=dynamic-island@local
mkdir -p "$HOME/.local/share/gnome-shell/extensions/$island"
cp "$(dirname "$0")/../extension/$island/"* "$HOME/.local/share/gnome-shell/extensions/$island/"
list_add enabled-extensions "$island"

# Desktop widgets: our tile and cards, drawn by Liquid Glass, so only with it.
if [ -d "$HOME/.local/share/gnome-shell/extensions/liquid-glass@thinkingcoding1231.gmail.com" ]; then
  widgets=desktop-widgets@local
  mkdir -p "$HOME/.local/share/gnome-shell/extensions/$widgets"
  cp -r "$(dirname "$0")/../extension/$widgets/"* "$HOME/.local/share/gnome-shell/extensions/$widgets/"
  glib-compile-schemas "$HOME/.local/share/gnome-shell/extensions/$widgets/schemas"
  list_add enabled-extensions "$widgets"
fi
echo "Applied. Log out and back in to load anything new."

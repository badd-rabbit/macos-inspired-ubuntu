# Settings

[Blueprint](../AGENTS.md) · Used by: [Install](install.md) · Undo: [Rollback](rollback.md)

**Stages 3 to 5 are applied**, by `scripts/apply.sh` (dark mode) and `scripts/snap-icons.sh`. "Old" values were read from this machine on 2026-12-31. When a stage is done, mark it applied and correct any value that differs.

## Stage 3: look (applied 2026-12-31)

| Setting | Old | New |
|---|---|---|
| `org.gnome.desktop.interface gtk-theme` | `Yaru-blue-dark` | `MacTahoe-Dark` / `MacTahoe-Light` |
| `org.gnome.desktop.interface icon-theme` | `FrostedGlass` | `MacTahoe-dark` / `MacTahoe-light` |
| `org.gnome.desktop.interface font-name` | `Sans 10` | `Inter 10` |
| `org.gnome.desktop.wm.preferences button-layout` | `icon,menu:minimize,maximize,close` | `close,minimize,maximize:` |
| `org.gnome.desktop.background picture-uri` and `-dark` | Ubuntu raccoon, light and dark | MacTahoe day and night |
| Shell theme (User Themes) | none | `MacTahoe-Dark` / `MacTahoe-Light` |
| Desktop icons (`ding start-corner`) | `top-left` | `top-right` |
| `enabled-extensions` | nine enabled | User Themes added |

The cursor is already `macOS`.

## Stage 4: snap launchers (applied 2026-12-31)

Marked copies in `~/.local/share/applications/`, made by `scripts/snap-icons.sh`:

`firefox_firefox`, `brave_brave`, `thunderbird_thunderbird`, `snap-store_snap-store`, `drawio_drawio`, `joplin-desktop_joplin-desktop`, `android-studio_android-studio`, `obsidian_obsidian`, `code_code`, `pycharm_pycharm`, `blender_blender`

Lunacy has no MacTahoe icon and keeps its own. VS Code uses `visual-studio-code`, because the theme's `code` icon is a generic text editor.

## Stage 5: Dhruva (applied 2026-12-31)

These follow Dhruva's own "macOS Dock" preset, except its light colour, plus lyrics off.

| Key | Default | New | Why |
|---|---|---|---|
| `active-preset` | `fresh` | `macos` | Shows the right preset in its settings |
| `icon-size` | `32` | `48` | The old dock used 36 |
| `dock-margin`, `border-radius` | `0`, `18` | `6`, `20` | Floats like a Mac dock |
| `hover-zoom`, `hover-zoom-factor` | `false`, `2.0` | `true`, `1.3` | Magnification. Was `1.6`, which the user found far too big |
| `hover-zoom-rise` | `16` | `6` | Icons lift less |
| `custom-grid-icon` | empty | MacTahoe `view-app-grid.svg` | Replaces Dhruva's star logo |
| `minimize-effect` | `none` | `magic-lamp` | Genie |
| `minimized-thumbnails` | `false` | `true` | Minimized windows sit in the dock |
| `click-effect` | `none` | `bounce` | Icons bounce on click |
| `hide-mode` | `none` | `intelligent` | Hides when the active window overlaps |
| `indicator-color-mode` | `custom` | `dominant` | Dot matches the app's colour |
| `music-pill-lyrics` | `true` | `false` | Stops song details going to lrclib.net |
| `show-apps-preview` | `false` | `true` | Shows the app's name on hover |
| `show-downloads`, `show-trash`, `indicator-size` | `false`, `false`, `4` | `true`, `true`, `3` | Set by the user in Dhruva's settings, kept in `apply.sh` |

[`patches/dhruva-mac-labels.patch`](../patches/dhruva-mac-labels.patch) changes the **installed** copy of Dhruva, not `vendor/`: the name shows after 0.04 instead of 0.6 seconds, is smaller and closer, and has no window thumbnails. `apply.sh` applies it. Updating Dhruva removes it.

`apply.sh` also adds a `clear top bar` rule to the MacTahoe shell theme, because Ubuntu's own style forces the bar to `#131313` with `!important`. Reinstalling the theme removes it. An `accent tiles` rule is added the same way: switched-on Control Center tiles use the accent colour with white text, because the theme's white tiles were unreadable on glass.

`dhruva@narkagni` was added to `enabled-extensions`, and `ubuntu-dock@ubuntu.com` to `disabled-extensions`.

## Stage 6: Liquid Glass (all on)

Set by `scripts/glass.sh`.

| Key | Default | New | Why |
|---|---|---|---|
| `blur-method` | `0` | `1` | Cheaper blur |
| `glass-displacement-scale` | `10.5` | `35` | Rim bends the background visibly |
| `glass-rim-intensity`, `glass-rim-width` | `0.5`, `2.3` | `0.9`, `3` | Brighter rim |
| `dock-blur-radius`, `dock-tint-strength` | `4`, `0.12` | `1`, `0.04` | Clear instead of frosted |
| `enable-glass-clock` | `true` | `false` | Large desktop clock nobody asked for |
| `launcher-blur-radius`, `launcher-tint-color`, `launcher-tint-strength` | `12`, `#ffffff`, `0.5` | `6`, `#101018`, `0.3` | App search matches the menus |
| `menu-corner-radius`, `notification-corner-radius`, `osd-corner-radius` | `60`, `30`, `30` | `32`, `22`, `22` | Squircles |
| `*-tint-color`, `*-tint-strength`, `*-blur-radius` for `menu`, `panel-menu`, `notification`, `osd` | `#ffffff`, `0.12` to `0.5`, `5` to `10` | `#101018`, `0.3`, `6` | The white tint looked frosted. Light mode uses other values, see stage 9 |
| `quick-settings-apply-to` | `0` | `1` | One tile per button |
| `quick-settings-glass-expand` | `12` | `0` | At 12 the tiles overlap |
| `quick-settings-tint-color`, `quick-settings-tint-strength` | `#ffffff`, `0.36` | `#101018`, `0.3` | White looked washed out |
| `quick-settings-toggle-tint-strength` | `0.5` | `0.7` | Switched-on tiles stand out |
| `quick-settings-toggle-corner-radius` | `18` | `26` | The user asked for circular small buttons and rounder squircle tiles; one value gives both |
| `dock-corner-radius` | `30` | `20` | Squircle instead of capsule |
| `application-corner-radius` | `30` | `22` | Matches the theme's own 24 px window corner; lower values show a double edge |
| `application-blur-radius`, `application-tint-color`, `application-tint-strength` | `12`, `#ffffff`, `0.2` | `8`, `#101018`, `0.3` | Same look as the menus |
| `glass-corner-smoothing` | `0.6` | `0.6` | Already a squircle |
| `application-glass-all-windows` | `true` | `false` | Chosen apps only |
| `application-window-whitelist` | empty | `org.gnome.Nautilus`, `org.gnome.Settings`, `org.gnome.Ptyxis` | Files, Settings, Terminal |

Rounded Window Corners: `smoothing` `0.1` to `0.3`, `skip-libadwaita-app` `true` to `false`, and `blacklist` holds the three glass apps. The two extensions use different scales, so `0.3` there goes with `0.6` in Liquid Glass.

**Why the blacklist:** on a window that Rounded Window Corners covers, Liquid Glass draws nothing and the window is only see-through, with sharp text showing from behind. So Files, Settings and Terminal have glass with the theme's circular corners. All other windows have squircle corners.

Blur my Shell and Burn My Windows are turned off when glass starts.

## Stage 7: shortcuts (applied 2026-12-31)

| Action | Old | New |
|---|---|---|
| App search (`launcher-shortcut`) | `Super+Alt+Space` | `Super+Space` |
| Switch input source | `Super+Space`, keyboard key | keyboard key only |
| Close window | `Alt+F4` | `Alt+F4`, `Super+Q` |
| Minimize | `Super+H` | `Super+H`, `Super+M` |
| Notification list | `Super+V`, `Super+M` | `Super+V` |

`Super+Tab` already switches apps. Only one keyboard layout is installed, so freeing `Super+Space` loses nothing today.

`Super+Q` closes the window in front, like `Alt+F4`. On macOS it quits the whole app, so an app with several windows needs it once per window. App search comes from Liquid Glass and is set by `scripts/glass.sh`, so `glass.sh stop` also removes `Super+Space`. The rest is set by `scripts/apply.sh`.

## Stage 8: Dynamic Island (applied 2026-12-31)

| Setting | Old | New | Reason |
|---|---|---|---|
| `enabled-extensions` | | adds `dynamic-island@local` | Loads at the next login |

It has no settings of its own. Sizes, delays, spring strength and timer lengths are constants at the top of `extension.js`.

## Stage 9: day and night (applied 2026-12-31)

| Setting | Light | Dark |
|---|---|---|
| `color-scheme` | `default` | `prefer-dark` |
| `gtk-theme`, shell theme | `MacTahoe-Light` | `MacTahoe-Dark` |
| `icon-theme` | `MacTahoe-light` | `MacTahoe-dark` |
| Glass tint for menus, notifications, Control Center, windows and app search | `#ffffff`, `0.35` | `#101018`, `0.3` |

Files changed, all by `scripts/apply.sh`:

- `~/.config/gtk-4.0/gtk.css`: was a link to the dark look, now holds both. Running the theme installer again undoes this, so run `apply.sh` after it.
- `~/.config/gtk-4.0/gtk-Light.css`: six missing commas added.
- `~/.themes/MacTahoe-Light/gnome-shell/`: dark bar icons and dark Control Center text.
- `~/.config/systemd/user/appearance*`: the timer and two services. They point at this project folder, so run `scripts/appearance.sh install` again if it moves.

## Stage 10: login screen (installed 2026-12-31)

| What | Old | New |
|---|---|---|
| `gdm-theme.gresource` alternative | `Yaru/gnome-shell-theme.gresource`, priority 15 | `/usr/local/share/mac-login.gresource`, priority 20 |

## Readable pop-ups (2026-12-31, after user feedback)

| What | Old | New |
|---|---|---|
| Menus opened from Control Center buttons (power, Wi-Fi, wired, power mode) | 25% white background, white text | Solid `#f5f5f7` with dark text, or `#2a2a2e` with white text |
| Dialogs | 96% background | The same solid colours |
| Dock's "Empty Trash?" dialog | Fixed white text | Follows the theme, by `patches/dhruva-trash-dialog.patch` |

The glass covers the Control Center buttons but not the menus that open from them, so the window behind showed through. The first two are added to the MacTahoe theme files by `scripts/apply.sh`.

## Thicker Dynamic Island (2026-12-31, asked by the user)

| What | Old | New |
|---|---|---|
| Island at rest (`REST_HEIGHT` in `extension/dynamic-island@local/extension.js`) | 30 px, briefly 36 | 45 px, with wider side padding |
| Top bar (`tall top bar` in the MacTahoe shell theme, by `scripts/apply.sh`) | 40 px | 49 px |

The bar is 4 px taller than the island, so the island never covers a window. Change both together. The volume popup is also at least 45 px, so it does not shrink the island.

## Desktop widgets (2026-12-31, asked by the user)

| Setting | Old | New | Reason |
|---|---|---|---|
| `enabled-extensions` | | adds `desktop-widgets@local` | Loads at the next login |
| Liquid Glass `desktop-widgets-position`, `glass-clock-position` | `top-right`, `center` | `top-left` | The desktop icons are at the top right |
| `glass-clock-size`, `glass-clock-height` | 400, 2.0 | 125, 1.6 | Fits one place of the 2x2 grid; the default is over 800 px |
| `glass-clock-font`, `glass-clock-stretch` | `Barlow Condensed Light`, 1.3 | `Barlow Condensed Bold`, 1.15 | The user asked for thick digits. The narrower width keeps the widest times, such as 20:00, inside the clock's place, so the cards do not shift |
| `desktop-widget-blur-radius` | 8 | 6 | Same as the other glass |
| `desktop-widget-tint-color`, `-tint-strength`, `-adaptive-text-preference` | white, 0.12, `auto` | set by `appearance.sh` | Same tint as the other glass, dark text by day and white at night |

`glass.sh` sets the clock and position values, and `enable-glass-clock`, only when they were never set, so installing again keeps what someone chose. The extension's own settings are `show`, `obsidian`, `github` and `vault`, under `/org/gnome/shell/extensions/desktop-widgets/`. All widgets start switched off.

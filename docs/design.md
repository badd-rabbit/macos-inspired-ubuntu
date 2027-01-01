# Design

[Blueprint](../AGENTS.md) · From: [Requirements](requirements.md) · Next: [Install](install.md)

Stay on GNOME and combine maintained projects. Write only the small pieces nobody provides.

## Components

| Part | Provided by | Pinned commit | Licence |
|---|---|---|---|
| Glass, Control Center tiles, app search | [Liquid Glass](https://github.com/ryohsuke1231/liquid-glass) | `9962d0b` (2026-12-22) | MIT |
| Dock, magnification, genie | [Dhruva](https://github.com/NarkAgni/dhruva) 5.3.13 | `6eed1f6` (2026-12-29) | GPL-3.0 |
| Windows, shell theme, wallpapers | [MacTahoe GTK](https://github.com/vinceliuice/MacTahoe-gtk-theme) | `1e45e19` (2026-09-28) | MIT |
| Icons and folders | [MacTahoe icons](https://github.com/vinceliuice/MacTahoe-icon-theme) | `839848b` (2026-09-10) | GPL-3.0 |
| Window squircles | [Rounded Window Corners](https://github.com/flexagoon/rounded-window-corners) | version 25 | GPL-3.0 |
| Cursor and font | [apple_cursor](https://github.com/ful1e5/apple_cursor) and Inter | 2.0.1 | GPL-3.0, OFL |
| Dynamic Island | Ours: `extension/dynamic-island@local/`, see below | version 1 | |
| Desktop widgets | Ours: `extension/desktop-widgets@local/`, on top of Liquid Glass, see below | version 1 | |
| Day/night switch | Ours: `scripts/appearance.sh`, see below | | |

Inter is used because Apple's SF Pro is not licensed for Linux.

What this code does on the machine is in [code review](code-review.md).

## Day and night

- A systemd user timer picks light at 07:00 and dark at 18:00. A time missed during sleep is caught up on waking, and it also runs at login.
- A small background service follows GNOME's Dark Style setting, so the button in the Control Center changes everything too. A manual choice lasts until the next 07:00, 18:00 or login.
- Modern apps read one file, `~/.config/gtk-4.0/gtk.css`, holding both looks, so open apps change without a restart.
- Light mode has dark top bar icons, because the day wallpaper is pale at the top.

## Login screen

`scripts/login-screen.sh` copies Ubuntu's own login theme, adds the night wallpaper, the Inter font and see-through rounded boxes, and registers the copy with `update-alternatives`. No system file is overwritten.

MacTahoe's `tweaks.sh -g` was rejected on 2026-12-31, after building its output without installing it:

- It overwrites `Yaru/gnome-shell-theme.gresource`, which the normal desktop loads too.
- Its styles predate GNOME 50 and miss the new login options, QR code and web sign-in parts. In a mock login screen its session button was oversized and unstyled.
- It would also install ImageMagick.

Limits: this is not real glass, because extensions do not run on the login screen. It always uses the night wallpaper, and Ubuntu's logo stays at the bottom.

## Dynamic Island

A small GNOME extension of our own, because each candidate below had a drawback. It covers only the clock's place, so the logo, status icons and Control Center are untouched.

- **Shape:** drawn in solid black, a capsule while small and a squircle when open. A spring drives its size.
- **Clock:** the original stays in place but invisible, so its calendar still opens from the island.
- **Events:** it uses GNOME's own code for music players, volume popups, notifications, microphone and camera. Do Not Disturb and per-app notification settings still apply.
- **On hover:** clock and date (click for the calendar), next calendar event within a day, music controls with a progress bar that can be clicked to jump, timers, volume slider, and round buttons for microphone mute, Do Not Disturb, screenshot, stopwatch, and starting or stopping a screen recording.
- **Without opening it:** scrolling changes the volume, and a middle click plays or pauses.
- **Recording repair:** 30 seconds after it loads, it checks whether GNOME has hidden screen recording because of a slow login, and brings it back. See [known issues](status.md#known-issues).
- **Dots at rest:** red for screen recording, green for camera, orange for microphone.
- **Kept as GNOME's own:** critical notifications, and all popups while an app is full screen.
- **Limit:** a timer that ends while the screen is locked rings only after unlocking.

## Desktop widgets

Liquid Glass already has a glass clock, a weather card, and a layer that stacks, moves and snaps them. Our extension adds the rest:

- **The Widgets tile** in the Control Center. Clicking it shows or hides everything; the first click turns on all four. Its menu has a switch for each widget, the corner, the Obsidian vault, and a way into Liquid Glass's own settings for the city and the clock's look.
- **Weather:** Liquid Glass's card. While no city is set, ours says so and a click opens the settings.
- **Obsidian:** the five notes edited last. Click one to open it, or + for a new note. It lists the vaults from Obsidian's own `obsidian.json` and reads only file names and dates, never the notes, once a minute.
- **GitHub:** 18 weeks of the contribution graph, open pull requests, and reviews waiting. It asks through the `gh` program every 15 minutes, so the sign-in stays with `gh` and this project never sees it.
- **2x2 grid:** Liquid Glass stacks widgets in one column. Ours puts those sharing a corner in two columns of 300x206 cards. A widget moved by hand leaves the grid.
- **How it joins in:** it replaces three methods of Liquid Glass's `DesktopLayer` (`_wanted`, `_create` and `_layout`) while running, so no third-party file is changed. A new Liquid Glass version must be checked against them.
- **Rejected:** [Gridgets](https://github.com/rebatnaath/gridgets), a second widget system with another look. Liquid Glass's Up next and Now playing cards are not in the menu, because the user chose the other four.
- **Limits:** one of each widget, and only the clock can be resized. Weather sends the chosen place to Open-Meteo, or to MET Norway when GNOME Weather is installed.

## Dynamic Island candidates

Compared from their own pages on 2026-12-31. None has been code-reviewed or run here, and all have few users.

| Project | For | Against |
|---|---|---|
| [gnome-dynamic-island](https://github.com/HIMURAw/gnome-dynamic-island) (GPL-3.0) | Closest to iPhone: music, notifications, timers, volume, mic and camera. GNOME 50, active in December 2026 | **Hides the whole top bar**, which conflicts with the logo, status icons and Control Center |
| [linux-island](https://github.com/yash5800/linux-island) (MIT) | Replaces only the clock. Music, notifications, timers. Tested on GNOME 50 | Rejected by the GNOME extension site over code quality; no volume display |
| [NexNotch](https://github.com/NexVar/NexNotch) (GPL-3.0) | Replaces only the clock. GNOME 50 | More a productivity panel; music controls unclear |
| [Dynamic Island](https://extensions.gnome.org/extension/11268/dynamic-island/) | Most downloads | Lists GNOME 46 to 49 only |

None was used.

## Turned off, not uninstalled

- **Ubuntu Dock:** Dhruva's README says two docks fight over the same space.
- **Blur my Shell:** it overlaps the glass. It stays as the fallback, because its own refraction effect is already configured.
- **Burn My Windows:** its open and close effects are not Mac-like. Still on; turned off in stage 6.

## Rejected

| Option | Why |
|---|---|
| KDE Plasma or Hyprland | Means replacing the desktop; GNOME now has real refraction |
| Search Light | Open reports of it failing on GNOME 50.1 |
| VLIQ | A Windows-style taskbar package, very few users |
| Refract my Shell | New and nearly unused; needs Blur my Shell as well |
| WhiteSur | The older Big Sur look; MacTahoe is based on it |

## Known limits

- **Squircles inside apps:** GTK styling only draws circular corners, so buttons and boxes inside windows stay normally rounded.
- **Theme version:** MacTahoe has no GNOME 50 styling. It uses its GNOME 48 version.
- **Glass windows:** the whole window turns slightly see-through, text included.
- **Icons:** apps that MacTahoe has no icon for keep their own.
- **Day/night:** apps already open may need reopening.
- **GNOME upgrades** can break the extensions. See [rollback](rollback.md).

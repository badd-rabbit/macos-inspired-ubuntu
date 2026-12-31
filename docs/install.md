# Install

[Blueprint](../AGENTS.md) · Values: [Settings](settings.md) · Undo: [Rollback](rollback.md) · Progress: [Status](status.md)

**The short way:** `./install.sh` does stages 1 to 9 in one go, see the [README](../README.md). The stages below are how the first machine was built, and what to follow when changing one part.

Run commands from the project folder. Before each stage from 3 on, run `scripts/backup.sh`. Stop if a check fails.

## 1. Docs and backup (done)

`scripts/backup.sh`, then the baseline in [performance](performance.md).

**Check:** `python3 scripts/check-docs.py` passes.

## 2. Download and review (done)

The four projects go in `vendor/`, which is not in the repository; `install.sh` downloads them. They are at the commits listed in [design](design.md#components). To get the same version elsewhere, clone and `git checkout` that commit.

**Check:** [code review](code-review.md) has no blocking finding.

## 3. Theme, icons, wallpaper (installed, awaiting log-out)

The user runs this first. It must come first, because without `sassc` the theme installer calls `sudo` itself.

```bash
sudo apt install sassc libxml2-utils gnome-shell-extension-user-theme
```

The installers break if their path contains a space, as this project's does, so copy them somewhere without one:

```bash
mkdir -p ~/.cache/mactahoe && cp -a vendor/MacTahoe-gtk-theme vendor/MacTahoe-icon-theme ~/.cache/mactahoe/
```

```bash
(cd ~/.cache/mactahoe/MacTahoe-gtk-theme && ./install.sh -l --shell -i apple)
```

```bash
(cd ~/.cache/mactahoe/MacTahoe-icon-theme && ./install.sh)
```

```bash
mkdir -p ~/.local/share/gnome-background-properties && (cd ~/.cache/mactahoe/MacTahoe-gtk-theme/wallpaper && ./install-gnome-backgrounds.sh)
```

The theme installer also needs a real terminal. An agent without one must wrap it: `TERM=xterm script -qec "./install.sh -l --shell -i apple" /dev/null`. Without that it stops halfway, before writing `~/.themes`.

Then apply the settings, and log out and in so the top bar theme loads:

```bash
scripts/apply.sh
```

**Check:** windows, folders, wallpaper and top bar changed. Undo was tested here, see [rollback](rollback.md#undo-everything).

## 4. Snap icons (done)

```bash
scripts/snap-icons.sh
```

It copies each pinned snap's launcher to `~/.local/share/applications/`, changes the app's own `Icon=` line, and adds a marker line, `X-MacTahoe-Icon=true`. It never overwrites a launcher the user made. The app list is in the script.

The copies do not follow snap updates. If an app's launcher misbehaves after an update, run the script again.

**Check:** the apps show their new icons and still open.

## 5. Dock (done)

Copied by hand, because Dhruva's own installer needs `msgfmt` for translations and that is not installed. The result is English only.

```bash
X=~/.local/share/gnome-shell/extensions/dhruva@narkagni; mkdir -p $X && (cd vendor/dhruva && cp -r extension.js prefs.js metadata.json stylesheet.css icons schemas src LICENSE $X/) && glib-compile-schemas --strict $X/schemas
```

```bash
scripts/apply.sh
```

This turns Ubuntu Dock off at once. Dhruva appears after the next log-in, so there is no dock in between.

**Check:** all 22 apps are there, magnification and genie work, and the dock hides under windows. All four passed on 2026-12-31 in an isolated, invisible GNOME 50.1 session.

## 6. Glass and squircles (in progress)

Needs the dock from stage 5 to be working first. The Liquid Glass files are already in place, so one log-out loads both.

```bash
X=liquid-glass@thinkingcoding1231.gmail.com; [ -e ~/.local/share/gnome-shell/extensions/$X ] || cp -r vendor/liquid-glass/$X ~/.local/share/gnome-shell/extensions/
```

After the log-in, run `scripts/backup.sh`, then:

```bash
scripts/glass.sh start
```

This turns Blur my Shell and Burn My Windows off, sets the squircle corners, and starts Liquid Glass with every surface off. It refuses to run if the dock is not working.

Then turn on one surface at a time, in this order: `dock`, `menus`, `control-center`, `windows`. Measure and look after each one.

```bash
scripts/glass.sh dock on
```

If a surface stutters, use `off` instead of `on`. `scripts/glass.sh stop` ends all glass and brings the two old extensions back.

**Check:** each surface meets the pass mark in [performance](performance.md), and zoomed corners look like squircles. In an isolated session on 2026-12-31 every surface displayed correctly and `stop` worked. On the real desktop, only the dock is on so far.

## 7. Shortcuts

Apply the stage 7 values.

**Check:** try each one, and confirm Ctrl+C and Ctrl+V still work.

## 8. Dynamic Island

`scripts/apply.sh` copies `extension/dynamic-island@local/` to the installed extensions and enables it. It loads at the next login. To change it, edit the project copy, run the script again, and log out and in.

In an isolated session on 2026-12-31 every behaviour below worked with real pointer clicks: hover card, starting, pausing and cancelling a timer, music controls, the split into two, volume, notifications and their buttons, and opening the calendar. The volume slider, scrolling and microphone mute were tested with a stand-in sound device, the calendar event with a made-up event, and screen recording by making a real 5-second video.

**Check:** each behaviour in the list works, the logo, status icons and Control Center are still there, and it meets the pass mark in [performance](performance.md).

## 9. Day/night

`scripts/apply.sh` turns it on. It can also be used by itself:

```bash
scripts/appearance.sh light
```

`dark` and `auto` (by the clock) work the same way, `install` starts the automatic switching and `remove` ends it.

In an isolated session on 2026-12-31, light and dark each changed the theme, icons, wallpaper, glass and open apps, and going back to dark restored every setting. The hours were checked with a made-up clock: light from 07:00 to 17:59, dark otherwise.

**Check:** both modes set every expected value, and the timer shows its next run.

## 10. Login screen

Do not use MacTahoe's own `tweaks.sh -g`. The [design](design.md#login-screen) says why. The user runs ours:

```bash
sudo scripts/login-screen.sh install
```

It shows at the next log-out. Before logging out, note the recovery steps in [rollback](rollback.md#login-screen).

**Check:** the login screen appears and accepts the password. Otherwise undo it.

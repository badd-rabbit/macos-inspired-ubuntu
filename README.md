# macOS-inspired Ubuntu

I wanted my Ubuntu desktop to look, move and feel like a Mac. Not a wallpaper and an icon pack, but the whole thing: glass that really bends what's behind it, a dock that magnifies, and a Dynamic Island that does something when you point at it.

This is that desktop, packed up so you can have it too.

![The desktop in light mode, with Files and the Control Center open](docs/images/light.jpg)

![The desktop in dark mode, with the dock magnifying an app](docs/images/dark.jpg)

## What you get

- **Real glass** on the dock, menus, notifications, Control Center, and the Files, Settings and Terminal windows
- **A Dynamic Island** where the clock was: music, timers, stopwatch, volume, notifications, screenshots and screen recording
- **A Mac dock** with magnification, genie minimize, bouncing icons and auto-hide
- **A Control Center** made of glass buttons
- **Search like Spotlight** with `Super` + `Space`
- **Light by day, dark by night**: the wallpaper, icons and apps all switch at 07:00 and 18:00
- Mac icons, folders, cursor and window buttons, and rounded squircle corners
- An optional **Mac-style login screen**

![The Dynamic Island, opened](docs/images/island.jpg)

## Before you start

You need **Ubuntu 26.04 with its normal GNOME 50 desktop**. The installer checks this and stops, without changing anything, if yours is different.

It has been tested on one real computer (Ryzen 5 4600G with built-in graphics, 3440x1440) and on clean test accounts at 1920x1080. It hasn't been tried on other hardware yet. If something looks off on yours, please [open an issue](https://github.com/badd-rabbit/macos-inspired-ubuntu/issues).

## Install

Open the Terminal and run these one at a time.

**1. Get git**, if you don't have it yet:

```bash
sudo apt install -y git
```

**2. Download this project:**

```bash
git clone https://github.com/badd-rabbit/macos-inspired-ubuntu.git
```

**3. Go into its folder:**

```bash
cd macos-inspired-ubuntu
```

**4. Install it.** Don't add `sudo`; it asks for your password by itself if it needs to install packages.

```bash
./install.sh
```

**5. Save your work, then log out and back in.** Nothing looks finished until you do.

Keep the `macos-inspired-ubuntu` folder afterwards. The day and night switch and the uninstaller both live in it.

### Optional: the login screen

This one changes a system setting, so it's separate:

```bash
sudo scripts/login-screen.sh install
```

Before you log out, read [how to undo it](docs/rollback.md#login-screen), just in case.

## Shortcuts

| Press | To |
|---|---|
| `Super` + `Space` | Search |
| `Super` + `Q` | Close the window |
| `Super` + `M` or `Super` + `H` | Minimize |
| `Super` + `Tab` | Switch apps |

`Ctrl` + `C` and `Ctrl` + `V` stay as they are. If you type in more than one language, note that `Super` + `Space` no longer switches keyboard layouts; use the menu in the top bar, or set another shortcut in Settings.

## Changing things

| I want to | Run this in the project folder |
|---|---|
| Stay in light or dark mode | `scripts/appearance.sh remove`, then `scripts/appearance.sh light` or `dark` |
| Make it lighter on a slow computer | `scripts/glass.sh windows off` (also `control-center`, `menus` and `dock`) |
| Turn all the glass off | `scripts/glass.sh stop` |
| Get the normal clock back | `gnome-extensions disable dynamic-island@local` |

## Going back

Your settings are saved before anything changes. To return to them:

```bash
./uninstall.sh
```

Then log out and back in. This puts **all** your GNOME settings back to the day you first installed, including ones you changed since. The theme files stay on disk, unused.

If you installed the login screen, run `sudo scripts/login-screen.sh remove` first.

**If the desktop doesn't come up:** press `Ctrl` + `Alt` + `F3`, log in, run `gsettings set org.gnome.shell disable-user-extensions true`, then press `Ctrl` + `Alt` + `F1`. There's more in [rollback](docs/rollback.md).

## What the installer does

It's a plain script, so you can [read it](install.sh) first. It installs a few Ubuntu packages, downloads the projects below at exact versions, saves your current settings to `backup/`, and then puts everything in your home folder.

Two things to know:

- The extensions run inside your desktop with your full access. What they do is written up in the [code review](docs/code-review.md).
- `backup/` holds your personal settings. Git ignores it. Don't share it.

## Thanks to

Most of this is other people's great work, joined together and tuned:

- [Liquid Glass](https://github.com/ryohsuke1231/liquid-glass) by ryohsuke1231: the glass and the search
- [Dhruva](https://github.com/NarkAgni/dhruva) by NarkAgni: the dock
- [MacTahoe theme](https://github.com/vinceliuice/MacTahoe-gtk-theme) and [icons](https://github.com/vinceliuice/MacTahoe-icon-theme) by vinceliuice: windows, icons and wallpapers
- [Rounded Window Corners](https://github.com/flexagoon/rounded-window-corners) by flexagoon
- [apple_cursor](https://github.com/ful1e5/apple_cursor) by ful1e5
- [Inter](https://rsms.me/inter/) by Rasmus Andersson

The Dynamic Island, the day and night switch, the login screen and the installer were made for this project.

## More

How it was built, every setting and why, is in the [project blueprint](AGENTS.md).

Licensed under [GPL-3.0](LICENSE). The downloaded projects keep their own licences. This isn't made or endorsed by Apple; macOS and Dynamic Island are Apple's trademarks.

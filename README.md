# macOS-inspired Ubuntu

I wanted my Ubuntu desktop to look, move and feel like a Mac, and a wallpaper with an icon pack didn't get me there. So this goes further: the glass bends what's behind it, the dock magnifies, and there's a Dynamic Island that opens when you point at it.

Here's the whole setup, packed so you can have it on your machine too.

![The desktop in light mode, with Files and the Control Center open](docs/images/light.jpg)

![The desktop in dark mode, with the dock magnifying an app](docs/images/dark.jpg)

## What you get

- Glass on the dock, menus, notifications and Control Center, plus the Files, Settings and Terminal windows
- A Dynamic Island where the clock used to be. It handles music, timers, a stopwatch, volume, notifications, screenshots and screen recording
- Desktop widgets for the time, the weather, your Obsidian notes and your GitHub activity
- A Mac-style dock that magnifies, bounces, hides itself and minimizes windows with the genie effect
- App search on `Super` + `Space`, like Spotlight
- Light mode at 07:00 and dark mode at 18:00, with the wallpaper, icons and apps all changing together
- Mac icons, folders, cursor and window buttons, with squircle corners
- A Mac-style login screen, if you want it

![The Dynamic Island, opened](docs/images/island.jpg)

## Desktop widgets

![The four widgets in a two by two grid, in light and dark mode](docs/images/widgets.jpg)

The widgets sit on your wallpaper, behind your windows, and they're made of the same glass as everything else. They're off when you first install. Open the Control Center at the top right, click **Widgets**, and all four show up in a 2x2 grid. (The notes and the GitHub account in these pictures are made up.)

<img src="docs/images/widgets-menu.jpg" alt="The Widgets menu in the Control Center" width="320">

Click the arrow on the Widgets button to choose which ones you want and which corner they go in. If you'd rather place one yourself, right-click it and pick **Move**.

**Weather** needs to know your city. Click its card, open the **Desktop** page and search for your city. (To change it later, use **City, clock style and glass…** in the Widgets menu.) The city you pick is sent to a weather service to get the forecast.

**Obsidian** lists the five notes you edited last. Click one to open it, or press + to start a new one. If you have several vaults, you can choose one in the menu. It looks at file names and dates and never opens the notes themselves.

**GitHub** shows your contribution graph, your open pull requests and any reviews waiting for you. It gets them through GitHub's own `gh` program, so install that and sign in once:

```bash
sudo apt install -y gh
```

```bash
gh auth login
```

## Before you start

You need Ubuntu 26.04 with its normal GNOME 50 desktop. If yours is different, the installer tells you and stops before changing anything.

So far this has run on one real computer (a Ryzen 5 4600G with built-in graphics and a 3440x1440 screen) and on clean test accounts at 1920x1080. I don't know yet how it does on other hardware. If something looks off on yours, please [open an issue](https://github.com/badd-rabbit/macos-inspired-ubuntu/issues).

## Install

Open the Terminal and run these one at a time.

1. Get git, if you don't have it yet:

```bash
sudo apt install -y git
```

2. Download this project:

```bash
git clone https://github.com/badd-rabbit/macos-inspired-ubuntu.git
```

3. Go into its folder:

```bash
cd macos-inspired-ubuntu
```

4. Install it. Leave out `sudo` here. The script asks for your password itself if it has packages to install.

```bash
./install.sh
```

5. Save your work, then log out and back in. It will look half done until you do.

Keep the `macos-inspired-ubuntu` folder afterwards, because the day and night switch and the uninstaller run from it.

### Already installed? Get the newest version

Run these in the project folder, then log out and back in:

```bash
git pull
```

```bash
./install.sh
```

### The login screen

This one is separate because it changes a system setting:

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

`Ctrl` + `C` and `Ctrl` + `V` work the way they always have. If you type in more than one language, `Super` + `Space` won't switch keyboard layouts anymore. Use the menu in the top bar, or set another shortcut in Settings.

## Changing things

Run these in the project folder.

| I want to | Command |
|---|---|
| Stay in light or dark mode | `scripts/appearance.sh remove`, then `scripts/appearance.sh light` or `dark` |
| Make it lighter on a slow computer | `scripts/glass.sh windows off` (also `control-center`, `menus` and `dock`) |
| Turn all the glass off | `scripts/glass.sh stop` |
| Get the normal clock back | `gnome-extensions disable dynamic-island@local` |
| Remove the Widgets button | `gnome-extensions disable desktop-widgets@local` |

## Going back

The installer saves your settings before it touches anything. To get them back:

```bash
./uninstall.sh
```

Then log out and back in. This returns all your GNOME settings to the day you first installed, so anything you've changed since then goes too. The theme files stay on your disk, unused.

If you installed the login screen, run `sudo scripts/login-screen.sh remove` first.

If the desktop ever doesn't come up, press `Ctrl` + `Alt` + `F3`, log in, and run `gsettings set org.gnome.shell disable-user-extensions true`. Then press `Ctrl` + `Alt` + `F1`. There's more help in [rollback](docs/rollback.md).

## What the installer does

It's a plain script, and you're welcome to [read it](install.sh) first. It installs a few Ubuntu packages, downloads the projects below at exact versions, saves your current settings to `backup/`, and puts the rest in your home folder.

The extensions run inside your desktop with the same access you have. I wrote up what they do in the [code review](docs/code-review.md).

Your personal settings are in `backup/`. Git ignores that folder, and you shouldn't share it.

## Thanks to

Most of this is other people's work. I joined it together and tuned it.

- [Liquid Glass](https://github.com/ryohsuke1231/liquid-glass) by ryohsuke1231: the glass, the search, and the clock and weather widgets
- [Dhruva](https://github.com/NarkAgni/dhruva) by NarkAgni: the dock
- [MacTahoe theme](https://github.com/vinceliuice/MacTahoe-gtk-theme) and [icons](https://github.com/vinceliuice/MacTahoe-icon-theme) by vinceliuice: windows, icons and wallpapers
- [Rounded Window Corners](https://github.com/flexagoon/rounded-window-corners) by flexagoon
- [apple_cursor](https://github.com/ful1e5/apple_cursor) by ful1e5
- [Inter](https://rsms.me/inter/) by Rasmus Andersson

The Dynamic Island, the Obsidian and GitHub widgets, the day and night switch, the login screen and the installer were made for this project.

## More

The [project blueprint](AGENTS.md) covers how it was built, with every setting and the reason for it.

Licensed under [GPL-3.0](LICENSE). The downloaded projects keep their own licences. Apple didn't make or endorse this; macOS and Dynamic Island are Apple's trademarks.

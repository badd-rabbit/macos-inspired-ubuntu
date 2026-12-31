# Rollback

[Blueprint](../AGENTS.md) · Changes: [Settings](settings.md) · Progress: [Status](status.md)

## Desktop broken or black screen

1. Press Ctrl+Alt+F3 and log in.
2. Run the command below.
3. Press Ctrl+Alt+F1 to return to the login screen, and log in.

```bash
gsettings set org.gnome.shell disable-user-extensions true
```

Set it back to `false` once the faulty extension is off.

## Undo everything

```bash
./uninstall.sh
```

This uses the **oldest** backup, from before the project. Pass a folder to use another: `scripts/restore.sh backup/<folder>`. Log out and in afterwards.

- It first saves the current state as a new backup.
- It returns **all** GNOME settings to that date, including unrelated ones changed since.
- It puts back `~/.config/gtk-4.0`. Theme and extension files stay installed but unused.
- It turns off day/night switching, which would otherwise set the theme again.
- It removes the marked snap launchers from stage 4, listed in [settings](settings.md).

Tested on the real desktop on 2026-12-31, during [install, stage 3](install.md#3-theme-icons-wallpaper-installed-awaiting-log-out): after apply then undo, all GNOME settings and `~/.config/gtk-4.0` were identical to the original.

That test found two faults, both fixed: clearing settings before loading made the shell reorder the app grid, and a sort-order error stopped the script early.

To bring the new look back after an undo, run the theme installer again (undo removes its files from `~/.config/gtk-4.0`), then `scripts/apply.sh` and `scripts/snap-icons.sh`.

## Undo one part

| Part | Command |
|---|---|
| Glass | `scripts/glass.sh stop`, which also brings the two old extensions back |
| Dock | `gnome-extensions disable dhruva@narkagni`, then `gnome-extensions enable ubuntu-dock@ubuntu.com`. Works at once |
| Day/night switching | `scripts/appearance.sh remove`. The current look stays |
| Desktop widgets | Switch the Widgets tile off, or `gnome-extensions disable desktop-widgets@local` to remove the tile, Obsidian and GitHub |
| Dynamic Island | `gnome-extensions disable dynamic-island@local`. The normal clock returns at once |
| Snap icons | `scripts/snap-icons.sh remove` |
| Theme files | `~/.cache/mactahoe/MacTahoe-gtk-theme/install.sh -r` |
| Icon files | `~/.cache/mactahoe/MacTahoe-icon-theme/install.sh -r` |

## Login screen

```bash
sudo scripts/login-screen.sh remove
```

If the login screen does not appear, press Ctrl+Alt+F3, log in with your user name and password, and run these two:

```
sudo update-alternatives --remove gdm-theme.gresource /usr/local/share/mac-login.gresource
sudo systemctl restart gdm
```

Never delete `/usr/local/share/mac-login.gresource` before the first command: the login screen cannot start while its theme file is missing. A copy of Ubuntu's original is in `backup/20261231-140837/login`.

## After a GNOME upgrade

The login screen keeps the styles of the old version. Run `sudo scripts/login-screen.sh install` again, or remove it before a large upgrade.

If the desktop misbehaves, follow the first section, then check each project for a version that supports the new release. Repeat the [code review](code-review.md) before updating.

# Code review

[Blueprint](../AGENTS.md) · Components: [Design](design.md) · Next: [Install](install.md)

Reviewed 2026-12-31 at the commits in [design](design.md#components). This was a targeted search for network access, commands, clipboard use, admin rights and deletions, not a line-by-line audit. **No blocking finding.**

Both extensions run inside the desktop shell with the user's full access, so repeat this review before updating either one.

## Liquid Glass

- **Network:** Open-Meteo for the weather widget and place search; Hugging Face and GitHub for optional wallpaper-depth models. Desktop widgets are off by default and stay off.
- **Commands:** starts only its own helper scripts, for icon and image work.
- **Clipboard:** copies a calculator result when the user picks it. No reads found.
- Ready-built code is included, so no build step is needed.

## Dhruva

- **Network:** the music module asks lrclib.net for lyrics, which reveals what is playing. Turned off in [settings](settings.md).
- **Commands:** its start menu can run what the user types, or open the calculator. The folder icon picker opens a file dialog.
- **Pinned apps:** reads and writes GNOME's own list, so the 22 apps carry over, and changes made in Dhruva persist after rollback unless settings are restored.
- Its own 78 tests pass.
- `manage.sh install` replaces only its own extension folder. Never run its `release` command.

## MacTahoe theme

- **Admin rights:** if `sassc` or another tool is missing, it calls `sudo apt`, and may reset the system clock if it is over 4 minutes slow. Installing the packages first avoids this.
- **Deletes without backup:** `-l` removes `gtk.css`, `gtk-dark.css` and related files in `~/.config/gtk-4.0`. Only `settings.ini` exists there today, and it is not touched.
- **Paths:** breaks if its folder path contains a space. See [install](install.md).
- **Extra app:** it also installs a small theme-switcher app.
- **Day/night:** it writes both `gtk-Light.css` and `gtk-Dark.css`, so switching only means repointing one link.
- Wallpapers are 3840x2160, sharp enough for the 3440x1440 screen, with some cropping.

## MacTahoe icons

- Writes only to the icon folder. No network, admin rights or commands of concern.

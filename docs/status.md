# Status

[Blueprint](../AGENTS.md) · Steps: [Install](install.md)

Last updated: 2026-12-31

| Stage | State |
|---|---|
| 1. Docs and backup | Done |
| 2. Download and review | Done |
| 3. Theme, icons, wallpaper | Done. The user confirmed the top bar looks right |
| 4. Snap icons | Done, 11 of 12 pinned snaps. Launching was not tested, but the commands match the originals |
| 5. Dock | Done. Name labels were patched after the user asked for them; the fast, name-only version is loaded |
| 6. Glass and squircles | Done, confirmed by the user. The menus that open from Control Center buttons were unreadable and are now solid, also confirmed |
| 7. Shortcuts | Done. Tested with real key presses in an isolated session |
| 8. Dynamic Island | Done, confirmed by the user. A small fix, keeping it in front of the calendar's glass, loaded at the 14:15 login |
| 9. Day/night | Done, confirmed by the user. It also catches up after sleep |
| 10. Login screen | Done, confirmed by the user. Installed on 2026-12-31 |
| Desktop widgets | Built and tested in an isolated session, installed on 2026-12-31. The user has them running. A clearer Weather card for when no city is set loads at the next login after 21:27. The clock has thick digits since 2026-12-31, at the user's request; the user has not confirmed them yet |

Light or dark mode follows the time of day. The original settings are in `backup/20261231-004841`. Do not delete that folder; [rollback](rollback.md) depends on it.

## Open questions

- Does dragging a glass window feel smooth to the user? It measured 59 frames per second in isolation, see [performance](performance.md).

## Known issues

- After switching between light and dark, the text on the desktop widgets can take about 2.5 seconds to get its final colour, because the wallpaper fades first.
- `install.sh` was tested on empty accounts on the original machine only, so other hardware, scaled screens and the package download step are untested.
- The 45 px island loads at the first login after 2026-12-31 18:27; the 49 px top bar shows at once. The user has not confirmed either yet.
- After a slow login, GNOME can hide screen recording until the next login. It happened on 2026-12-31 at 02:05: the desktop portal service was slow, so GNOME's one check timed out after 25 seconds. Why the portal was slow is unknown. The island now repairs this by itself.
- Files, Settings and Terminal have circular corners, not squircles, because glass and the squircle extension cannot share a window. See [settings](settings.md).
- The theme installer added a "theme switcher" app to the app grid. It is not used here.
- If all extensions stop working, check `gsettings get org.gnome.shell disable-user-extensions`. It should be `false`. The emergency command in [rollback](rollback.md) sets it to `true`, and it was once run by accident.
- Notifications appear in the Dynamic Island only while Do Not Disturb is off. The user turned it off on 2026-12-31 (`show-banners` is `true`).

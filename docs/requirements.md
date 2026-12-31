# Requirements

[Blueprint](../AGENTS.md) · Next: [Design](design.md)

Decided with the user on 2026-12-31.

| Topic | Decision |
|---|---|
| Style | Mix: real glass on dock, bar and menus; calmer Sonoma feel for windows |
| Glass on | Dock, top bar, menus and notifications, plus Files, Settings and Terminal windows |
| Priority | Smoothness wins over glass |
| Corners | Squircle on every rounded corner |
| Behaviour | Looks, motion and Mac habits |
| Shortcuts | Desktop only. Ctrl+C and Ctrl+V stay as they are |
| Control Center | Quick Settings at top right, each button its own glass tile |
| Top bar | Full width and **fully transparent**, no frosting or tint, like macOS (clarified 2026-12-31, replaces glass on the bar); logo left, status icons right |
| Dock details | App name appears above the icon on hover, as on macOS. Clear glass with a visibly bending rim |
| Control Center shapes | Small square buttons are circles; the other tiles are extra rounded but still squircles |
| Dynamic Island | Centre of the top bar, holding the time and date, and behaving like the one on iPhone. Added 2026-12-31; it replaces the earlier choice of a clock at the far right |
| Desktop widgets | Clock, Weather, Obsidian and GitHub, in the same glass and in a 2x2 grid, chosen and set up from a Widgets button in the Control Center. Added 2026-12-31 |
| Dock | All 22 pinned apps, auto-hide, magnification, genie minimize |
| App search | Spotlight-style, on Super+Space |
| Appearance | Light by day, dark by night, wallpaper included |
| Wallpaper | MacTahoe day and night pair |
| Login screen | Attempted last, undone if it fails |
| Documentation | Every document linked, with one top file linking to all |

## Dynamic Island behaviour

The user asked that it work like the iPhone or Mac one, not only look like it. Read as:

- **At rest:** a small black pill with fully rounded ends, showing time and date. The user described it as a "black rectangle with full rounded corners", so this shape is an exception to the squircle rule.
- **When something happens:** it grows with a springy motion, shows it, and shrinks back. Music, notifications, timers, volume and brightness, microphone or camera in use, charging where it applies.
- **Ongoing activity**, such as music or a timer, stays visible in the small pill.
- **Two activities at once:** the pill splits in two.
- **Pointing or clicking** expands it, with working controls. The calendar stays reachable.
- Smoothness wins here too.

On 2026-12-31 the user added: it must look like the real one, its colour is **black**, and it must do things when hovered. The user then approved it, and asked for more functions and for white text. Text is white everywhere; small icons and the music bars keep a colour. The list above, and the choice of extra functions in [design](design.md#dynamic-island), are the agent's reading.

Charging is not built, because this desktop has no battery.

## Machine

Ubuntu 26.04.1, GNOME Shell 50.1 (Wayland), Ryzen 5 4600G integrated graphics, one screen at 3440x1440 60 Hz, scale 1.0, 14 GB RAM.

## Out of scope

- An exact Control Center replica
- A Mac-style key remap (Cmd+C)
- Browser themes
- Restyling the insides of apps that draw their own windows, such as VS Code, Obsidian and Brave

The limits these choices run into are in [design](design.md#known-limits).

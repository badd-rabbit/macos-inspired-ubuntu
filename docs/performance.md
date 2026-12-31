# Performance

[Blueprint](../AGENTS.md) · Used by: [Install, stage 6](install.md#6-glass-and-squircles-in-progress) · Keys: [Settings](settings.md)

The rule from [requirements](requirements.md) is that smoothness wins over glass.

## Results

Averages over 20 seconds. CPU is a share of one core.

| Date | State | GPU | gnome-shell CPU | gnome-shell memory |
|---|---|---|---|---|
| 2026-12-31 | Baseline, before any change, light use | 4.8% (max 7%) | 5.6% | 296 MB |

GPU use comes from `/sys/class/drm/card1/device/gpu_busy_percent`, and CPU time from `/proc/<gnome-shell pid>/stat`.

## Pass mark

- No visible stutter when dragging a window, opening Control Center, using the dock or playing video.
- Idle GPU within about 10 points of baseline.
- No sustained high `gnome-shell` CPU.

## If it fails, reduce in this order

1. App windows
2. Top bar
3. Control Center tiles: use one glass sheet instead
4. Notifications
5. Dock, last

If Liquid Glass is unstable altogether, turn it off and use the refraction effect in Blur my Shell.

Liquid Glass has open reports of high CPU use, lag after sleep, and freezes during video, so test all three.

## Isolated test, stage 6

2026-12-31, invisible 3440x1440 session, one window moving constantly, about 2.5 seconds each, surfaces added in this order.

| Surfaces on | GPU | gnome-shell CPU |
|---|---|---|
| None, old extensions on | 19% | 13% |
| None, old extensions off | 12% | 11% |
| + dock | 12% | 18% |
| + menus, notifications, volume popup | 17% | 20% |
| + Control Center, while open | 19% | 41% |
| + top bar | 22% | 28% |
| + app windows | 20% | 26% |

The GPU figures include the real desktop running at the same time, and the samples are short, so treat them as rough. They say nothing about dropped frames. An earlier run, before the final settings, showed 55% CPU with app windows on, so watch that surface first.

## Real desktop, stage 6

2026-12-31, light use, 6 to 8 seconds each, after settling.

| Surfaces on | GPU | gnome-shell CPU |
|---|---|---|
| None | 4.7% | 4.8% |
| Dock | 7 to 8% | about 10% |
| Dock and top bar | 12.5% | about 15% |
| Dock with a stronger rim, clear bar without glass | 7.7% | about 10% |
| Dock and menus, all menus closed | 7% | about 10% |
| Dock, menus and Control Center, all closed | 5.5% | about 10% |
| Everything, including app windows (current) | 6% | about 10.5% |

CPU rises to 25 to 30% for a few seconds after a surface is switched on, then settles, so wait before measuring.

gnome-shell memory moved between 400 and 584 MB, against 296 MB at baseline. It fell back by itself, so it does not look like a leak.

## Dragging a glass window

Isolated session, Settings window over Files, moving constantly for 2.5 seconds.

| Setup | Frames per second | Slowest 5% | Worst frame | gnome-shell CPU |
|---|---|---|---|---|
| No window glass | 60 | 17.3 ms | 18.0 ms | 10% |
| Window glass (current) | 59 | 18.7 ms | 68.1 ms | 31% |
| Window glass, `glass-blur-downscale` 4 | 57 | 25.4 ms | 35.6 ms | 60% |

An earlier run with the same kind of glass used 50 to 70% CPU, so the figures vary. The cheaper blur setting did not help. If dragging stutters, run `scripts/glass.sh windows off`.

## Dynamic Island

Isolated session, opening and closing it by hovering, eight times.

| Measure | Result |
|---|---|
| Animation steps | 60 per second, slowest 5% 17.1 ms, one or two late steps (36.8 and 95.6 ms at worst) in about 574 |
| gnome-shell CPU at rest | about 0% |
| gnome-shell CPU with music playing | about 1% |

Counting painted frames instead shows gaps near the end of the spring. They are not stutter: there is no whole pixel left to redraw.

## Desktop widgets

2026-12-31, invisible 3440x1440 session, a Files window moved over the widgets for 6 seconds.

| Widgets | Frames | Mean | 95% | Over 25 ms | Idle gnome-shell CPU |
|---|---|---|---|---|---|
| None | 356 | 16.9 ms | 17.6 ms | 4 | 0% |
| All four, 2x2 grid | 357 | 16.7 ms | 17.4 ms | 2 | 3% |

No visible cost. The idle figures are 5-second samples, so rough. Not yet measured on the real desktop.

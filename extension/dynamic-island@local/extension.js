import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Pango from 'gi://Pango';
import Shell from 'gi://Shell';
import St from 'gi://St';
import cairo from 'gi://cairo';

import {ScreencastError, ScreencastErrors} from 'resource:///org/gnome/shell/misc/dbusErrors.js';
import {loadInterfaceXML} from 'resource:///org/gnome/shell/misc/fileUtils.js';
import * as Calendar from 'resource:///org/gnome/shell/ui/calendar.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as MessageTray from 'resource:///org/gnome/shell/ui/messageTray.js';
import * as Mpris from 'resource:///org/gnome/shell/ui/mpris.js';
import {showScreenRecordingUI} from 'resource:///org/gnome/shell/ui/screenshot.js';
import {Slider} from 'resource:///org/gnome/shell/ui/slider.js';
import * as Volume from 'resource:///org/gnome/shell/ui/status/volume.js';
import {Extension, InjectionManager} from 'resource:///org/gnome/shell/extensions/extension.js';

const REST_HEIGHT = 45;
const CARD_WIDTH = 380;
const CARD_RADIUS = 34;
const STIFFNESS = 210;
const DAMPING = 21;
const OPEN_DELAY = 90;
const CLOSE_DELAY = 280;
const OSD_TIME = 1600;
const NOTIFICATION_TIME = 5000;
const TIMER_DONE_TIME = 20000;
const VOLUME_STEP = 0.05;
const DAY = 24 * 60 * 60 * 1000;
const RECORDING_CHECK_TIME = 30000; // GNOME's own check gives up after 25 seconds.
const ScreencastProxy = Gio.DBusProxy.makeProxyWrapper(loadInterfaceXML('org.gnome.Shell.Screencast'));
const TIMER_MINUTES = [1, 5, 10, 25];
const METERS = ['org.gnome.VolumeControl', 'org.PulseAudio.pavucontrol'];

// Kept outside the class because locking the screen disables extensions.
// shortcut: a timer that ends while the screen is locked only rings at unlock, add unlock-dialog mode if that matters.
let timer = null; // {end} while running, {left} while paused; a stopwatch has {up: true} and start instead of end; in seconds

const now = () => GLib.get_monotonic_time() / 1e6;
const timerValue = () => timer.left ?? (timer.up ? now() - timer.start : timer.end - now());
const timerSeconds = () => timer.up ? Math.floor(timerValue()) : Math.max(0, Math.ceil(timerValue()));
const timerIcon = () => timer?.up ? 'stopwatch-symbolic' : 'alarm-symbolic';

export function formatSeconds(total) {
    const h = Math.floor(total / 3600), m = Math.floor(total / 60) % 60, s = Math.floor(total % 60);
    const two = n => `${n}`.padStart(2, '0');
    return h ? `${h}:${two(m)}:${two(s)}` : `${m}:${two(s)}`;
}

/** One frame of a damped spring. Returns [position, velocity]. */
export function springStep(pos, vel, target, dt) {
    for (let left = Math.min(dt, 0.05); left > 0; left -= 0.004) {
        const h = Math.min(left, 0.004);
        vel += (STIFFNESS * (target - pos) - DAMPING * vel) * h;
        pos += vel * h;
    }
    return [pos, vel];
}

function label(text, style, props = {}) {
    const l = new St.Label({text: text ?? '', style_class: style, y_align: Clutter.ActorAlign.CENTER, ...props});
    l.clutter_text.ellipsize = Pango.EllipsizeMode.END;
    return l;
}

const box = (style, props = {}) => new St.BoxLayout({style_class: style, ...props});
const column = (style, props = {}) => box(style, {orientation: Clutter.Orientation.VERTICAL, ...props});

function iconButton(icon, name, action, size = 20) {
    const b = new St.Button({
        style_class: 'di-btn', can_focus: true, accessible_name: name,
        y_align: Clutter.ActorAlign.CENTER,
        child: new St.Icon({icon_name: icon, icon_size: size}),
    });
    b.connect('clicked', action);
    return b;
}

function chip(text, action) {
    const b = new St.Button({style_class: 'di-btn di-chip', can_focus: true, label: text, x_expand: true});
    b.connect('clicked', action);
    return b;
}

const volumeIcon = v => `audio-volume-${['muted', 'low', 'medium', 'high'][Math.min(3, Math.ceil(3 * v))]}-symbolic`;

/** A round button that turns white while its function is on. */
function toggle(name, action, state) {
    const b = iconButton('', name, action, 18);
    b.add_style_class_name('di-toggle');
    b.update = () => {
        const [icon, on] = state();
        b.child.icon_name = icon;
        b.checked = !!on;
    };
    return b;
}

function progressBar(width) {
    const fill = new St.Widget({style_class: 'di-fill', width: 0});
    const actor = new St.Widget({style_class: 'di-track', width, y_align: Clutter.ActorAlign.CENTER});
    actor.add_child(fill);
    return {actor, set: f => (fill.width = Math.round(width * Math.min(1, Math.max(0, f || 0))))};
}

function albumArt(player, size, style) {
    const url = player.trackCoverUrl;
    const props = {width: size, height: size, y_align: Clutter.ActorAlign.CENTER};
    if (url.startsWith('file://')) {
        const safe = url.replace(/["'()\\\s]/g, c => `%${c.charCodeAt(0).toString(16).padStart(2, '0')}`);
        return new St.Widget({...props, style_class: style, style: `background-image: url("${safe}");`});
    }
    const gicon = url ? new Gio.FileIcon({file: Gio.File.new_for_uri(url)}) : player.source.icon;
    return new St.Icon({...props, icon_size: size, gicon, fallback_icon_name: 'audio-x-generic-symbolic'});
}

class Island {
    constructor() {
        this._sources = new Map();
        this._size = {w: 120, h: REST_HEIGHT, vw: 0, vh: 0};
        this._target = {w: 120, h: REST_HEIGHT};
        this._hovered = false;
        this._view = null;
        this._dateMenu = Main.panel.statusArea.dateMenu;

        this._pill = new St.Widget({name: 'dynamicIsland', reactive: true, track_hover: true, clip_to_allocation: true});
        this._pill.connect('destroy', () => (this._gone = true));
        this._shape = new St.DrawingArea();
        this._shape.connect('repaint', area => this._draw(area));
        this._pill.add_child(this._shape);
        this._bubble = new St.Button({style_class: 'di-bubble di-view', track_hover: true, height: REST_HEIGHT, visible: false});
        this._bubbleLabel = label('', 'di-title');
        this._bubble.set_child(this._bubbleLabel);

        // Below the screenshot tool, so the island never covers it.
        for (const actor of [this._pill, this._bubble]) {
            Main.layoutManager.uiGroup.insert_child_below(actor, Main.layoutManager.screenshotUIGroup);
            actor.connect('notify::hover', () => this._onHover());
        }
        this._pill.connect('button-release-event', (_a, event) => this._onClick(event));
        this._pill.connect('scroll-event', (_a, event) => this._onScroll(event));

        this._timeline = new Clutter.Timeline({actor: this._pill, duration: 1000, repeat_count: -1});
        this._timeline.connect('new-frame', () => this._step(this._timeline.get_delta() / 1000));

        // The original clock stays in place, invisible, so its calendar menu still opens from here.
        this._dateMenu.opacity = 0;
        this._dateMenu.reactive = false;
        this._dateMenu._clock.connectObject('notify::clock', () => this._render(), this);

        // An opening menu is raised above everything, and its glass grows out of the clock. Keep the island in front of it.
        this._dateMenu.menu.connectObject('open-state-changed', (_menu, open) => {
            this._cancel('layer');
            if (open)
                [this._pill, this._bubble].forEach(a => Main.layoutManager.uiGroup.set_child_above_sibling(a, null));
            else
                this._after('layer', 1000, () => this._lower());
        }, this);
        Main.screenshotUI.connectObject('notify::visible', () => this._lower(), this);

        Main.layoutManager.connectObject('monitors-changed', () => this._place(), this);
        Main.panel.connectObject('notify::allocation', () => this._place(), this);
        global.display.connectObject('in-fullscreen-changed', () => this._place(), this);

        this._players = [];
        this._mpris = new Mpris.MprisSource();
        this._mpris.connectObject(
            'player-added', (_s, player) => this._addPlayer(player),
            'player-removed', (_s, player) => this._removePlayer(player), this);

        this._mixer = Volume.getMixerControl();
        this._mixer.connectObject('stream-added', () => this._render(), 'stream-removed', () => this._render(),
            'stream-changed', () => this._view?.update?.(), 'default-sink-changed', () => this._render(), 'default-source-changed', () => this._render(), this);
        this._camera = new Shell.CameraMonitor();
        this._camera.connectObject('notify::cameras-in-use', () => this._render(), this);

        Main.screenshotUI.connectObject('notify::screencast-in-progress', () => this._render(), this);
        this._after('recording', RECORDING_CHECK_TIME, () => this._checkRecording());
        this._banners = new Gio.Settings({schema_id: 'org.gnome.desktop.notifications'});
        this._banners.connectObject('changed::show-banners', () => {
            const on = this._banners.get_boolean('show-banners');
            if (this._hovered)
                this._view.update?.();
            else
                this.showLevel(Gio.ThemedIcon.new(on ? 'preferences-system-notifications-symbolic' : 'notifications-disabled-symbolic'),
                on ? 'Notifications on' : 'Do Not Disturb');
        }, this);
        this._events = new Calendar.DBusEventSource();
        this._events.connectObject('changed', () => this._render(), this);

        this._interface = new Gio.Settings({schema_id: 'org.gnome.desktop.interface'});
        if (timer)
            this._startTicking();
        this._render();
        Object.assign(this._size, this._target);
        this._place();
    }

    destroy() {
        for (const id of this._sources.values())
            GLib.source_remove(id);
        this._sources.clear();
        this._timeline.stop();
        for (const obj of [this._dateMenu._clock, this._dateMenu.menu, Main.layoutManager, Main.panel, global.display, this._mpris, this._mixer, this._camera, Main.screenshotUI, this._banners, this._events, ...this._players])
            obj.disconnectObject(this);
        this._events.destroy();
        this._notification?.origin?.disconnectObject(this);
        this._dateMenu.opacity = 255;
        this._dateMenu.reactive = true;
        this._pill.destroy();
        this._bubble.destroy();
    }

    /** Back below the screenshot tool, so that the island never covers it. */
    _lower() {
        for (const actor of [this._pill, this._bubble])
            Main.layoutManager.uiGroup.set_child_below_sibling(actor, Main.layoutManager.screenshotUIGroup);
    }

    /** Run once after ms, replacing an earlier wait with the same name. */
    _after(name, ms, action) {
        this._cancel(name);
        this._sources.set(name, GLib.timeout_add(GLib.PRIORITY_DEFAULT, ms, () => {
            this._sources.delete(name);
            action();
            return GLib.SOURCE_REMOVE;
        }));
    }

    _cancel(name) {
        if (this._sources.has(name))
            GLib.source_remove(this._sources.get(name));
        this._sources.delete(name);
    }

    // Shape and motion

    _draw(area) {
        const cr = area.get_context();
        const [w, h] = area.get_surface_size();
        const r = Math.min(CARD_RADIUS, h / 2, w / 2);
        // A capsule while small; a squircle, whose curve starts earlier, once there is room for it.
        const e = Math.min(r * 1.3, h / 2, w / 2);
        const c = (2.343 * r - e) / 3;
        cr.setOperator(cairo.Operator.CLEAR);
        cr.paint();
        cr.setOperator(cairo.Operator.OVER);
        cr.moveTo(e, 0);
        cr.lineTo(w - e, 0);
        cr.curveTo(w - c, 0, w, c, w, e);
        cr.lineTo(w, h - e);
        cr.curveTo(w, h - c, w - c, h, w - e, h);
        cr.lineTo(e, h);
        cr.curveTo(c, h, 0, h - c, 0, h - e);
        cr.lineTo(0, e);
        cr.curveTo(0, c, c, 0, e, 0);
        cr.closePath();
        cr.setSourceRGBA(0, 0, 0, 1);
        cr.fill();
        cr.$dispose();
    }

    _step(dt) {
        const s = this._size, t = this._target;
        [s.w, s.vw] = springStep(s.w, s.vw, t.w, dt);
        [s.h, s.vh] = springStep(s.h, s.vh, t.h, dt);
        if (Math.abs(s.w - t.w) + Math.abs(s.h - t.h) < 0.4 && Math.abs(s.vw) + Math.abs(s.vh) < 4) {
            Object.assign(s, t, {vw: 0, vh: 0});
            this._timeline.stop();
        }
        this._place();
    }

    _animateTo(w, h) {
        if (this._target.w === w && this._target.h === h)
            return;
        this._target = {w, h};
        if (St.Settings.get().enable_animations && this._pill.mapped) {
            this._timeline.start();
        } else {
            Object.assign(this._size, this._target, {vw: 0, vh: 0});
            this._place();
        }
    }

    _place() {
        const monitor = Main.layoutManager.primaryMonitor;
        this._pill.visible = !!monitor && !monitor.inFullscreen;
        this._syncBubble();
        if (!monitor)
            return;
        const w = Math.max(REST_HEIGHT, Math.round(this._size.w / 2) * 2);
        const h = Math.max(20, Math.round(this._size.h));
        const y = monitor.y + Math.max(2, Math.round((Main.panel.height - REST_HEIGHT) / 2));
        this._pill.set_position(monitor.x + Math.round((monitor.width - w) / 2), y);
        this._pill.set_size(w, h);
        this._shape.set_size(w, h);
        this._bubble.set_position(this._pill.x + w + 6, y);
        if (this._view)
            this._view.actor.x = Math.round((w - this._view.w) / 2);
    }

    _syncBubble() {
        const show = this._pill.visible && !!timer && !!this._playing && this._view?.key.startsWith('compact');
        if (show === this._bubble.visible)
            return;
        this._bubble.visible = show;
        if (show) {
            this._bubble.set({scale_x: 0.3, scale_y: 0.3});
            this._bubble.set_pivot_point(0, 0.5);
            this._bubble.ease({scale_x: 1, scale_y: 1, duration: 420, mode: Clutter.AnimationMode.EASE_OUT_BACK});
        }
    }

    // Pointer

    _onHover() {
        if (this._dragging)
            return;
        const inside = this._pill.hover || this._bubble.hover;
        if (inside === this._hovered) {
            this._cancel('hover');
            return;
        }
        this._after('hover', inside ? OPEN_DELAY : CLOSE_DELAY, () => {
            this._hovered = inside && !this._dateMenu.menu.isOpen;
            if (this._hovered)
                this._osd = null;
            if (this._notification) {
                if (this._hovered)
                    this._cancel('notification');
                else
                    this._after('notification', 1200, () => this._dismiss());
            }
            this._render();
        });
    }

    _onClick(event) {
        if (event.get_button() === Clutter.BUTTON_MIDDLE) {
            this._player?.playPause();
            return Clutter.EVENT_STOP;
        }
        if (this._notification) {
            const {activate} = this._notification;
            this._dismiss();
            activate?.();
        } else {
            this._openCalendar();
        }
        return Clutter.EVENT_STOP;
    }

    /** From 0 to 1, or above 1 when amplified. Null without a sound device. */
    get _volume() {
        const sink = this._mixer.get_default_sink();
        return sink && (sink.is_muted ? 0 : sink.volume / this._mixer.get_vol_max_norm());
    }

    _setVolume(volume) {
        const sink = this._mixer.get_default_sink();
        if (volume > 0 && sink.is_muted)
            sink.change_is_muted(false);
        sink.volume = Math.round(volume * this._mixer.get_vol_max_norm());
        sink.push_volume();
    }

    /** Scrolling over the island changes the volume. */
    _onScroll(event) {
        const old = this._volume;
        // A wheel notch arrives twice, the second time as a made-up smooth scroll.
        if (old === null || event.get_flags() & Clutter.EventFlags.FLAG_POINTER_EMULATED)
            return Clutter.EVENT_STOP;
        const direction = event.get_scroll_direction();
        let steps = 0;
        if (direction === Clutter.ScrollDirection.SMOOTH)
            steps = -event.get_scroll_delta()[1];
        else if (direction === Clutter.ScrollDirection.UP)
            steps = 1;
        else if (direction === Clutter.ScrollDirection.DOWN)
            steps = -1;
        if (!steps)
            return Clutter.EVENT_STOP;
        const volume = Math.min(Math.max(1, old), Math.max(0, old + steps * VOLUME_STEP));
        this._setVolume(volume);
        if (this._hovered)
            this._view.update?.();
        else
            this.showLevel(Gio.ThemedIcon.new(volumeIcon(volume)), null, volume, Math.max(1, volume));
        return Clutter.EVENT_STOP;
    }

    _openCalendar() {
        this._cancel('hover');
        this._hovered = false;
        this._render();
        this._dateMenu.menu.toggle();
    }

    // What the island knows about

    get _playing() {
        return this._players.find(p => p.status === 'Playing');
    }

    get _player() {
        return this._playing ?? this._players[0];
    }

    _addPlayer(player) {
        this._players.push(player);
        player.connectObject('changed', () => this._render(), this);
        this._render();
    }

    _removePlayer(player) {
        player.disconnectObject(this);
        this._players = this._players.filter(p => p !== player);
        this._render();
    }

    /** A volume, brightness or similar popup. */
    showLevel(icon, text, level, maxLevel) {
        this._osd = {icon, text, level, max: maxLevel > 0 ? maxLevel : 1};
        this._render();
        this._after('osd', OSD_TIME, () => {
            this._osd = null;
            this._render();
        });
    }

    get busy() {
        return !!this._notification;
    }

    showNotification(n) {
        n.acknowledged = true;
        n.playSound();
        const body = n.useBodyMarkup ? (n.body ?? '').replace(/<[^>]*>/g, '') : n.body ?? '';
        this._present({
            origin: n, title: n.title, body, gicon: n.gicon ?? n.source?.icon,
            actions: n.actions, activate: () => n.activate(),
        }, NOTIFICATION_TIME);
        n.connectObject('destroy', () => {
            if (this._notification?.origin === n)
                this._dismiss(true);
        }, this);
    }

    _present(notification, time) {
        this._notification = {...notification, id: (this._lastId = (this._lastId ?? 0) + 1)};
        this._render();
        if (!this._hovered)
            this._after('notification', time, () => this._dismiss());
    }

    _dismiss(destroyed = false) {
        const n = this._notification?.origin;
        this._cancel('notification');
        this._notification = null;
        n?.disconnectObject(this);
        if (n?.isTransient && !destroyed)
            n.destroy(MessageTray.NotificationDestroyedReason.EXPIRED);
        this._render();
        this._after('next', 300, () => Main.messageTray._updateState());
    }

    _startTimer(seconds) {
        timer = {end: now() + seconds};
        this._startTicking();
        this._render();
    }

    _toggleTimer() {
        const {up} = timer;
        if (timer.left === undefined)
            timer = {up, left: timerValue()};
        else
            timer = up ? {up, start: now() - timer.left} : {end: now() + timer.left};
        this._render();
    }

    _startStopwatch() {
        timer = {up: true, start: now()};
        this._startTicking();
        this._render();
    }

    /**
     * GNOME asks only once, at login, whether it can record the screen. When the login is slow
     * that times out, and the option stays hidden until the next login. So ask again.
     */
    _checkRecording() {
        const ui = Main.screenshotUI;
        if (ui._screencastSupported)
            return;
        const proxy = new ScreencastProxy(Gio.DBus.session, 'org.gnome.Shell.Screencast', '/org/gnome/Shell/Screencast', (_p, error) => {
            if (this._gone || ui._screencastSupported)
                return;
            if (error) {
                this._after('recording', RECORDING_CHECK_TIME, () => this._checkRecording());
                return;
            }
            if (!proxy.ScreencastSupported)
                return;
            // GNOME's own connection never finished, so replace it, with the same error handling.
            proxy.connectSignal('Error', (_o, _sender, [name, message]) =>
                ui._screencastFailed('RECORDING', Gio.DBusError.new_for_dbus_error(name, message)));
            proxy.connect('notify::g-name-owner', () => {
                if (!proxy.g_name_owner && ui._screencastInProgress && !ui._screencastStarting)
                    ui._screencastFailed('RECORDING', new GLib.Error(ScreencastErrors, ScreencastError.SERVICE_CRASH, 'Service crashed'));
            });
            ui._screencastProxy = proxy;
            ui._screencastSupported = true;
            ui._syncCastButton();
            this._render();
        });
    }

    _screenshot(open) {
        this._cancel('hover');
        this._hovered = false;
        this._render();
        // Wait until the card has closed, so that it is not in the picture.
        this._after('screenshot', 600, open);
    }

    /** The first event that starts within a day. */
    _nextEvent() {
        const begin = new Date();
        const midnight = new Date(begin.getFullYear(), begin.getMonth(), begin.getDate());
        this._events.requestRange(midnight, new Date(midnight.getTime() + 2 * DAY));
        return this._events.getEvents(begin, new Date(begin.getTime() + DAY)).find(e => e.date > begin);
    }

    _stopTimer() {
        timer = null;
        this._render();
    }

    _startTicking() {
        this._after('timer', 250, () => {
            if (!timer)
                return;
            if (timer.up || timerSeconds() > 0) {
                this._startTicking();
                this._view?.update?.();
                this._bubbleLabel.text = formatSeconds(timerSeconds());
                return;
            }
            timer = null;
            global.display.get_sound_player().play_from_theme('alarm-clock-elapsed', 'Timer', null);
            this._present({
                title: 'Timer', body: 'Time is up', iconName: 'alarm-symbolic',
                actions: [{label: 'OK', activate: () => {}}, {label: 'Repeat 5 min', activate: () => this._startTimer(300)}],
            }, TIMER_DONE_TIME);
        });
    }

    // Views. Each returns {actor, update}; the key decides when a new one is needed.

    _render() {
        if (this._gone)
            return;
        let key, build, height;
        const track = this._player ? `${this._player._busName}|${this._player.trackTitle}|${this._player.trackCoverUrl}` : '';
        const sensors = this._sensors();
        if (this._osd) {
            key = `osd|${this._osd.level === null || this._osd.level === undefined}`;
            build = () => this._osdView();
        } else if (this._notification) {
            key = `notification|${this._notification.id}|${this._hovered}`;
            build = () => this._notificationView();
        } else if (this._hovered) {
            const event = this._nextEvent();
            key = `card|${this._volume !== null}|${!!this._mixer.get_default_source()}|${track}|${!!timer}${!!timer?.up}|${Main.screenshotUI.screencast_in_progress}${Main.screenshotUI._screencastSupported}|${event?.id}|${event?.date}|${event?.summary}`;
            build = () => this._cardView(event);
        } else {
            key = `compact|${this._playing ? track : ''}|${!!timer}${!!timer?.up}|${sensors}`;
            build = () => this._compactView(sensors);
            height = REST_HEIGHT;
        }

        if (this._view?.key !== key) {
            const old = this._view?.actor;
            old?.ease({opacity: 0, duration: 110, mode: Clutter.AnimationMode.EASE_OUT_QUAD, onComplete: () => old.destroy()});
            this._view = {key, ...build()};
            const {actor} = this._view;
            actor.add_style_class_name('di-view');
            this._pill.add_child(actor);
            actor.set({opacity: 0, scale_x: 0.92, scale_y: 0.92});
            actor.set_pivot_point(0.5, 0);
            actor.ease({opacity: 255, scale_x: 1, scale_y: 1, delay: old ? 70 : 0, duration: 240, mode: Clutter.AnimationMode.EASE_OUT_CUBIC});
        }
        const view = this._view;
        view.update?.();
        view.actor.set_size(-1, -1);
        const w = view.width ?? Math.ceil(view.actor.get_preferred_width(-1)[1] / 2) * 2;
        const h = height ?? Math.max(REST_HEIGHT, Math.ceil(view.actor.get_preferred_height(w)[1]));
        view.w = w;
        view.actor.set_size(w, h);
        this._animateTo(w, h);
        this._place();
    }

    _sensors() {
        const mic = this._mixer.get_source_outputs().some(o => !METERS.includes(o.get_application_id()));
        return `${Main.screenshotUI.screencast_in_progress ? 'r' : ''}${mic ? 'm' : ''}${this._camera.cameras_in_use ? 'c' : ''}`;
    }

    _compactView(sensors) {
        const actor = box('di-compact');
        const updates = [];
        const player = this._playing;
        if (player)
            actor.add_child(albumArt(player, 20, 'di-art-small'));
        else if (timer)
            actor.add_child(new St.Icon({icon_name: timerIcon(), icon_size: 16, style_class: 'di-orange', y_align: Clutter.ActorAlign.CENTER}));

        const clock = label('', '', {x_expand: true, x_align: Clutter.ActorAlign.CENTER});
        clock.clutter_text.ellipsize = Pango.EllipsizeMode.NONE;
        actor.add_child(clock);
        updates.push(() => (clock.text = this._dateMenu._clock.clock));

        if (this._dateMenu._indicator.visible)
            actor.add_child(new St.Widget({style_class: 'di-dot', style: 'background-color: white;', y_align: Clutter.ActorAlign.CENTER}));
        for (const [id, color] of [['r', '#ff453a'], ['c', '#30d158'], ['m', '#ff9f0a']]) {
            if (sensors.includes(id))
                actor.add_child(new St.Widget({style_class: 'di-dot', style: `background-color: ${color};`, y_align: Clutter.ActorAlign.CENTER}));
        }
        if (player) {
            actor.add_child(this._equalizer());
        } else if (timer) {
            const left = label('', 'di-title');
            actor.add_child(left);
            updates.push(() => timer && (left.text = formatSeconds(timerSeconds())));
        }
        if (timer)
            this._bubbleLabel.text = formatSeconds(timerSeconds());
        return {actor, update: () => updates.forEach(u => u())};
    }

    _equalizer() {
        const bars = [0, 1, 2, 3].map(() => new St.Widget({style_class: 'di-bar', height: 6, y_align: Clutter.ActorAlign.CENTER}));
        const actor = box('', {style: 'spacing: 2px;', height: 16, y_align: Clutter.ActorAlign.CENTER});
        bars.forEach(b => actor.add_child(b));
        // A few steps a second instead of every frame, so music does not keep the graphics chip busy.
        const id = GLib.timeout_add(GLib.PRIORITY_LOW, 140, () => {
            if (actor.mapped)
                bars.forEach(b => (b.height = 4 + Math.round(Math.random() * 11)));
            return GLib.SOURCE_CONTINUE;
        });
        actor.connect('destroy', () => GLib.source_remove(id));
        return actor;
    }

    _osdView() {
        const actor = box('di-card di-row', {style: 'padding: 12px 20px;'});
        const icon = new St.Icon({icon_size: 20, y_align: Clutter.ActorAlign.CENTER});
        actor.add_child(icon);
        if (this._osd.level === null || this._osd.level === undefined) {
            const text = label('', 'di-title');
            actor.add_child(text);
            return {actor, update: () => {
                icon.gicon = this._osd.icon;
                text.text = this._osd.text ?? '';
            }};
        }
        const bar = progressBar(190);
        const percent = label('', 'di-title', {width: 46, x_align: Clutter.ActorAlign.END});
        actor.add_child(bar.actor);
        actor.add_child(percent);
        return {actor, update: () => {
            icon.gicon = this._osd.icon;
            bar.set(this._osd.level / this._osd.max);
            percent.text = `${Math.round(this._osd.level * 100)}%`;
        }};
    }

    _notificationView() {
        const n = this._notification;
        const actor = column('di-card');
        const row = box('di-row');
        row.add_child(new St.Icon({
            icon_size: 36, y_align: Clutter.ActorAlign.CENTER, fallback_icon_name: 'preferences-system-notifications-symbolic',
            ...n.iconName ? {icon_name: n.iconName, style_class: 'di-orange'} : {gicon: n.gicon},
        }));
        const text = column('', {x_expand: true, y_align: Clutter.ActorAlign.CENTER});
        text.add_child(label(n.title, 'di-title'));
        const body = label(this._hovered ? n.body : n.body.replace(/\s+/g, ' '), 'di-sub', {visible: !!n.body});
        if (this._hovered) {
            body.clutter_text.line_wrap = true;
            body.clutter_text.ellipsize = Pango.EllipsizeMode.NONE;
            body.text = n.body.length > 400 ? `${n.body.slice(0, 400)}…` : n.body;
        }
        text.add_child(body);
        row.add_child(text);
        actor.add_child(row);
        if (n.actions?.length && (this._hovered || !n.origin)) {
            const actions = box('di-row');
            for (const a of n.actions.slice(0, 3)) {
                actions.add_child(chip(a.label, () => {
                    this._dismiss();
                    a.activate();
                }));
            }
            actor.add_child(actions);
        }
        return {actor, width: CARD_WIDTH};
    }

    _cardView(event) {
        const actor = column('di-card');
        const updates = [];
        const inner = CARD_WIDTH - 40;

        const time = label('', 'di-big');
        const date = label('', 'di-sub', {x_expand: true, x_align: Clutter.ActorAlign.END});
        const headRow = box('di-row', {x_expand: true});
        headRow.add_child(time);
        headRow.add_child(date);
        const head = new St.Button({style_class: 'di-head', child: headRow, x_expand: true, can_focus: true, accessible_name: 'Open calendar'});
        head.connect('clicked', () => this._openCalendar());
        actor.add_child(head);
        updates.push(() => {
            const t = GLib.DateTime.new_now_local();
            time.text = t.format(this._interface.get_string('clock-format') === '24h' ? '%H:%M' : '%-I:%M %p');
            date.text = t.format('%A, %B %-d');
        });

        if (event) {
            const row = box('di-row');
            row.add_child(new St.Icon({icon_name: 'x-office-calendar-symbolic', icon_size: 20, style_class: 'di-orange', y_align: Clutter.ActorAlign.CENTER}));
            row.add_child(label(event.summary, 'di-title', {x_expand: true}));
            const when = label('', 'di-sub');
            row.add_child(when);
            actor.add_child(row);
            updates.push(() => {
                const minutes = Math.max(0, Math.ceil((event.date - Date.now()) / 60000));
                when.text = minutes < 60 ? `in ${minutes} min` : `in ${Math.floor(minutes / 60)} h ${minutes % 60} min`;
            });
        }

        const player = this._player;
        if (player) {
            const row = box('di-row');
            row.add_child(albumArt(player, 52, 'di-art'));
            const text = column('', {x_expand: true, y_align: Clutter.ActorAlign.CENTER});
            text.add_child(label(player.trackTitle, 'di-title'));
            text.add_child(label(player.trackArtists?.join(', '), 'di-sub'));
            row.add_child(text);
            const previous = iconButton('media-skip-backward-symbolic', 'Previous', () => player.previous());
            const play = iconButton('media-playback-start-symbolic', 'Play or pause', () => player.playPause(), 26);
            const next = iconButton('media-skip-forward-symbolic', 'Next', () => player.next());
            [previous, play, next].forEach(b => row.add_child(b));
            actor.add_child(row);
            const bar = progressBar(inner);
            // Taller than the visible line, so that it is easy to click.
            bar.area = new St.Bin({child: bar.actor, height: 18, reactive: true, visible: false});
            actor.add_child(bar.area);
            this._followPosition(player, bar);
            updates.push(() => {
                play.child.icon_name = player.status === 'Playing' ? 'media-playback-pause-symbolic' : 'media-playback-start-symbolic';
                previous.visible = player.canGoPrevious;
                next.visible = player.canGoNext;
            });
        }

        const row = box('di-row');
        row.add_child(new St.Icon({icon_name: timerIcon(), icon_size: 20, style_class: 'di-orange', y_align: Clutter.ActorAlign.CENTER}));
        if (timer) {
            const left = label('', 'di-count', {x_expand: true});
            const pause = iconButton('media-playback-pause-symbolic', 'Pause or resume timer', () => this._toggleTimer());
            [left, pause, iconButton('window-close-symbolic', 'Cancel timer', () => this._stopTimer())].forEach(b => row.add_child(b));
            updates.push(() => {
                if (!timer)
                    return;
                left.text = formatSeconds(timerSeconds());
                pause.child.icon_name = timer.left === undefined ? 'media-playback-pause-symbolic' : 'media-playback-start-symbolic';
            });
        } else {
            TIMER_MINUTES.forEach(m => row.add_child(chip(`${m} min`, () => this._startTimer(m * 60))));
        }
        actor.add_child(row);

        if (this._volume !== null) {
            const volumeRow = box('di-row');
            const icon = new St.Icon({icon_size: 20, y_align: Clutter.ActorAlign.CENTER});
            const slider = new Slider(0);
            slider.set({style_class: 'di-slider', x_expand: true, y_align: Clutter.ActorAlign.CENTER, accessible_name: 'Volume'});
            let own = false; // True while the slider follows the system, so that it does not write back.
            slider.connect('notify::value', () => !own && this._setVolume(slider.value));
            slider.connect('drag-begin', () => (this._dragging = true));
            slider.connect('drag-end', () => {
                this._dragging = false;
                this._onHover();
            });
            slider.connect('destroy', () => (this._dragging = false));
            volumeRow.add_child(icon);
            volumeRow.add_child(slider);
            actor.add_child(volumeRow);
            updates.push(() => {
                icon.icon_name = volumeIcon(this._volume ?? 0);
                if (this._dragging)
                    return;
                own = true;
                slider.value = Math.min(1, this._volume ?? 0);
                own = false;
            });
        }

        const toggles = [
            toggle('Do Not Disturb', () => this._banners.set_boolean('show-banners', !this._banners.get_boolean('show-banners')), () => {
                return ['notifications-disabled-symbolic', !this._banners.get_boolean('show-banners')];
            }),
            toggle('Screenshot', () => this._screenshot(() => Main.screenshotUI.open().catch(logError)), () => ['camera-photo-symbolic', false]),
        ];
        if (this._mixer.get_default_source()) {
            toggles.unshift(toggle('Mute microphone', () => {
                const mic = this._mixer.get_default_source();
                mic?.change_is_muted(!mic.is_muted);
                this._view.update();
            }, () => {
                const muted = this._mixer.get_default_source()?.is_muted;
                return [muted ? 'microphone-disabled-symbolic' : 'audio-input-microphone-symbolic', muted];
            }));
        }
        if (!timer)
            toggles.push(toggle('Stopwatch', () => this._startStopwatch(), () => ['stopwatch-symbolic', false]));
        if (Main.screenshotUI.screencast_in_progress)
            toggles.push(toggle('Stop recording', () => Main.screenshotUI.stopScreencast().catch(logError), () => ['media-playback-stop-symbolic', true]));
        else if (Main.screenshotUI._screencastSupported)
            toggles.push(toggle('Record screen', () => this._screenshot(showScreenRecordingUI), () => ['media-record-symbolic', false]));
        const buttons = box('', {style: 'spacing: 22px;', x_align: Clutter.ActorAlign.CENTER});
        toggles.forEach(b => {
            buttons.add_child(b);
            updates.push(b.update);
        });
        actor.add_child(buttons);
        return {actor, width: CARD_WIDTH, update: () => updates.forEach(u => u())};
    }

    /** Players do not announce their position, so ask once a second while the card is open. */
    _followPosition(player, bar) {
        let alive = true, length = 0, trackId = null;
        bar.actor.connect('destroy', () => (alive = false));
        bar.area.connect('button-release-event', (_a, event) => {
            const [ok, x] = bar.actor.transform_stage_point(...event.get_coords());
            if (ok && trackId) {
                const position = Math.round(length * Math.min(1, Math.max(0, x / bar.actor.width)));
                bar.set(position / length);
                Gio.DBus.session.call(player._busName, '/org/mpris/MediaPlayer2', 'org.mpris.MediaPlayer2.Player', 'SetPosition',
                    new GLib.Variant('(ox)', [trackId, position]), null, Gio.DBusCallFlags.NONE, 1000, null, null);
            }
            return Clutter.EVENT_STOP;
        });
        const ask = () => {
            Gio.DBus.session.call(player._busName, '/org/mpris/MediaPlayer2', 'org.freedesktop.DBus.Properties', 'GetAll',
                new GLib.Variant('(s)', ['org.mpris.MediaPlayer2.Player']), null, Gio.DBusCallFlags.NONE, 1000, null, (bus, result) => {
                    let props;
                    try {
                        [props] = bus.call_finish(result).deepUnpack();
                    } catch {
                        return; // The player closed or does not answer: no progress bar.
                    }
                    if (!alive)
                        return;
                    const metadata = props.Metadata?.deepUnpack() ?? {};
                    length = Number(metadata['mpris:length']?.deepUnpack() ?? 0);
                    trackId = props.CanSeek?.deepUnpack() ? metadata['mpris:trackid']?.deepUnpack() : null;
                    const position = Number(props.Position?.deepUnpack() ?? 0);
                    bar.set(position / length);
                    if (length > 0 && !bar.area.visible) {
                        bar.area.visible = true;
                        this._render();
                    }
                    this._after('position', 1000, () => alive && ask());
                });
        };
        ask();
    }
}

export default class DynamicIslandExtension extends Extension {
    enable() {
        const island = this._island = new Island();
        this._injections = new InjectionManager();
        const osd = Main.osdWindowManager;
        this._injections.overrideMethod(osd, 'show', original => function (icon, text, levels) {
            const primary = levels[Main.layoutManager.primaryIndex];
            if (primary && !Main.layoutManager.primaryMonitor?.inFullscreen)
                island.showLevel(icon, text, primary.level, primary.maxLevel);
            else
                original.call(this, icon, text, levels);
        });
        this._injections.overrideMethod(osd, 'showAll', original => function (icon, text, level, maxLevel) {
            if (Main.layoutManager.primaryMonitor?.inFullscreen)
                original.call(this, icon, text, level, maxLevel);
            else
                island.showLevel(icon, text, level, maxLevel);
        });
        // GNOME has already applied Do Not Disturb and per-app settings by the time it calls this.
        this._injections.overrideMethod(Main.messageTray, '_showNotification', original => function () {
            const next = this._notificationQueue[0];
            // Critical ones keep GNOME's own banner, which stays until answered.
            if (next.urgency === MessageTray.Urgency.CRITICAL || Main.layoutManager.primaryMonitor?.inFullscreen) {
                original.call(this);
            } else if (!island.busy) {
                this._notificationQueue.shift();
                this.emit('queue-changed');
                island.showNotification(next);
            }
        });
    }

    disable() {
        this._injections.clear();
        this._injections = null;
        this._island.destroy();
        this._island = null;
    }
}

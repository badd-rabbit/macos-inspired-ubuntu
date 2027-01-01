import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Pango from 'gi://Pango';
import St from 'gi://St';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import {CARD_WIDTH, GlassCard, WeatherWidget} from '../liquid-glass@thinkingcoding1231.gmail.com/dist/desktop/widgets.js';

const NOTES = 5;
const NOTES_REFRESH = 60;
const WEEKS = 18;
const CELL_GAP = 3;
const GITHUB_REFRESH = 15 * 60;
const GITHUB_RETRY = 60;
const GH_SIGNED_OUT = 4; // gh's own exit code for "not signed in"
const LEVELS = {FIRST_QUARTILE: 0.4, SECOND_QUARTILE: 0.6, THIRD_QUARTILE: 0.8, FOURTH_QUARTILE: 1};
const GITHUB_QUERY = `query($q: String!) {
  viewer {
    login
    pullRequests(states: OPEN) { totalCount }
    contributionsCollection { contributionCalendar {
      totalContributions
      weeks { contributionDays { contributionLevel weekday } }
    } }
  }
  search(query: $q, type: ISSUE, first: 1) { issueCount }
}`;

// Runs a program without blocking the desktop.
function run(argv, cancellable) {
    return new Promise((resolve, reject) => {
        const process = Gio.Subprocess.new(argv, Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_SILENCE);
        process.communicate_async(null, cancellable, (_process, result) => {
            try {
                const [, out] = process.communicate_finish(result);
                resolve({status: process.get_if_exited() ? process.get_exit_status() : -1, out: new TextDecoder().decode(out.toArray())});
            } catch (e) {
                process.force_exit();
                reject(e);
            }
        });
    });
}

function openUri(uri) {
    try {
        Gio.AppInfo.launch_default_for_uri(uri, global.create_app_launch_context(0, -1));
    } catch (e) {
        Main.notifyError('Could not open the link', e.message);
    }
}

function ago(seconds) {
    const minutes = Math.floor(seconds / 60);
    if (minutes < 1)
        return 'now';
    if (minutes < 60)
        return `${minutes} min`;
    if (minutes < 24 * 60)
        return `${Math.floor(minutes / 60)} h`;
    return `${Math.floor(minutes / (24 * 60))} d`;
}

const plural = (count, noun) => `${count.toLocaleString()} ${noun}${count === 1 ? '' : 's'}`;

/** The vaults Obsidian knows, the one opened last first. */
export function listVaults() {
    for (const dir of [`${GLib.get_user_config_dir()}/obsidian`, `${GLib.get_home_dir()}/.var/app/md.obsidian/config/obsidian`]) {
        try {
            const [, data] = GLib.file_get_contents(`${dir}/obsidian.json`);
            return Object.entries(JSON.parse(new TextDecoder().decode(data)).vaults ?? {})
                .filter(([, vault]) => typeof vault?.path === 'string')
                .map(([id, {path, ts}]) => ({id, path, name: GLib.path_get_basename(path), opened: ts ?? 0}))
                .sort((a, b) => b.opened - a.opened);
        } catch {
            // Not installed this way, or no vault yet.
        }
    }
    return [];
}

// A glass card that refreshes itself; `_load` returns the seconds until the next time.
class LiveCard extends GlassCard {
    _cancellable = new Gio.Cancellable();
    _timer = 0;

    constructor(id, env, title) {
        super(id, env, CARD_WIDTH);
        this.title = new St.Label({style_class: 'lg-title', text: title, x_expand: true, y_align: Clutter.ActorAlign.CENTER});
        this.title.clutter_text.ellipsize = Pango.EllipsizeMode.END;
        this.header = new St.BoxLayout({style_class: 'lg-header'});
        this.header.add_child(this.title);
        this.body = new St.BoxLayout({style_class: 'lg-list', orientation: Clutter.Orientation.VERTICAL});
        this.box.add_child(this.header);
        this.box.add_child(this.body);
    }

    async refresh() {
        if (this._timer)
            GLib.Source.remove(this._timer);
        this._timer = 0;
        const cancellable = this._cancellable;
        let next = 60;
        try {
            next = await this._load(cancellable);
        } catch (e) {
            if (!cancellable.is_cancelled())
                console.warn(`desktop-widgets ${this.id}: ${e.message}`);
        }
        if (cancellable.is_cancelled())
            return;
        if (this._timer)
            GLib.Source.remove(this._timer);
        this._timer = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, next, () => {
            this._timer = 0;
            this.refresh();
            return GLib.SOURCE_REMOVE;
        });
    }

    message(text) {
        this.body.destroy_all_children();
        const label = new St.Label({style_class: 'lg-dim', text});
        label.clutter_text.line_wrap = true;
        this.body.add_child(label);
        this.contentChanged();
    }

    destroy() {
        this._cancellable.cancel();
        if (this._timer)
            GLib.Source.remove(this._timer);
        this._timer = 0;
        super.destroy();
    }
}

/** Liquid Glass's weather card, which without a city only points at settings that people do not know. Here a click opens them. */
export class WeatherCard extends WeatherWidget {
    _needsCity() {
        return !this.env.settings.get_value('weather-place').deepUnpack()[0] && !this._shellClient();
    }

    _show(report, loading) {
        const needsCity = this._needsCity();
        super._show(needsCity ? 'Click here, open the Desktop page and search for your city' : report, loading);
        if (needsCity)
            this._icon.icon_name = 'weather-few-clouds-symbolic';
    }

    // The forecast can take up to 20 seconds, and Liquid Glass leaves the old text up until then.
    _startOpenMeteo(place) {
        this._loading();
        super._startOpenMeteo(place);
    }

    activate() {
        if (this._needsCity())
            Main.extensionManager.openExtensionPrefs('liquid-glass@thinkingcoding1231.gmail.com', '', {});
        else
            super.activate();
    }
}

/** The notes edited last in an Obsidian vault. Click one to open it, or + for a new one. */
export class ObsidianCard extends LiveCard {
    constructor(env, settings) {
        super('obsidian', env, 'Obsidian');
        this._widgetSettings = settings;
        this._vaultId = settings.connect('changed::vault', () => this.refresh());
        this._add = new St.Button({
            style_class: 'lg-control lg-refresh', can_focus: true, accessible_name: 'New note',
            child: new St.Icon({icon_name: 'list-add-symbolic', icon_size: 14}),
        });
        this._add.connect('clicked', () => {
            const name = GLib.DateTime.new_now_local().format('Note %Y-%m-%d %H.%M.%S');
            openUri(`obsidian://new?vault=${encodeURIComponent(this._vault.id)}&name=${encodeURIComponent(name)}`);
        });
        this.header.add_child(this._add);
        this.refresh();
    }

    activate() {
        if (this._vault)
            openUri(`obsidian://open?vault=${encodeURIComponent(this._vault.id)}`);
    }

    async _load(cancellable) {
        const vaults = listVaults();
        const vault = vaults.find(v => v.id === this._widgetSettings.get_string('vault')) ?? vaults[0];
        this._vault = vault;
        this._add.visible = !!vault;
        this.title.text = vault?.name ?? 'Obsidian';
        if (!vault) {
            this._show('Open a vault in Obsidian to see your notes here');
            return NOTES_REFRESH;
        }
        const {status, out} = await run(['find', vault.path, '-mindepth', '1', '-name', '.*', '-prune',
            '-o', '-type', 'f', '-name', '*.md', '-printf', '%T@ %P\\0'], cancellable);
        if (vault !== this._vault) // another one was chosen meanwhile
            return NOTES_REFRESH;
        const notes = out.split('\0').filter(Boolean).map(line => {
            const space = line.indexOf(' ');
            return {time: parseFloat(line), path: line.slice(space + 1)};
        }).sort((a, b) => b.time - a.time).slice(0, NOTES);
        if (notes.length)
            this._show(notes);
        else
            this._show(status === 0 ? 'No notes yet' : 'This vault cannot be read');
        return NOTES_REFRESH;
    }

    // Leaves the card alone when nothing changed, so a row is not replaced under the pointer.
    _show(content) {
        const now = Date.now() / 1000;
        const rows = typeof content === 'string' ? content : content.map(({time, path}) => [path, ago(now - time)]);
        const key = JSON.stringify([this._vault?.id, rows]);
        if (key === this._shownKey)
            return;
        this._shownKey = key;
        if (typeof rows === 'string') {
            this.message(rows);
            return;
        }
        this.body.destroy_all_children();
        for (const [path, when] of rows) {
            const row = new St.BoxLayout({style_class: 'lg-event', x_expand: true});
            const name = new St.Label({style_class: 'lg-dim', text: GLib.path_get_basename(path).slice(0, -3), x_expand: true});
            name.clutter_text.ellipsize = Pango.EllipsizeMode.END;
            row.add_child(name);
            row.add_child(new St.Label({style_class: 'lg-small', text: when, y_align: Clutter.ActorAlign.CENTER}));
            const button = new St.Button({style_class: 'dw-row', can_focus: true, x_expand: true, child: row, accessible_name: name.text});
            const file = `${this._vault.path}/${path}`;
            button.connect('clicked', () => openUri(`obsidian://open?path=${encodeURIComponent(file)}`));
            this.body.add_child(button);
        }
        this.contentChanged();
    }

    destroy() {
        this._widgetSettings.disconnect(this._vaultId);
        super.destroy();
    }
}

/** The contribution graph and open pull requests, read through GitHub's own `gh` program, which holds the sign-in. */
export class GitHubCard extends LiveCard {
    constructor(env) {
        super('github', env, 'GitHub');
        this._network = Gio.NetworkMonitor.get_default();
        this._networkId = this._network.connect('network-changed', (_monitor, available) => {
            if (available && !this._data)
                this.refresh();
        });
        this.refresh();
    }

    activate() {
        openUri(`https://github.com/${this._data?.viewer.login ?? ''}`);
    }

    async _load(cancellable) {
        if (!GLib.find_program_in_path('gh')) {
            this.message('Install GitHub’s “gh” program, then run: gh auth login');
            return GITHUB_REFRESH;
        }
        const {status, out} = await run(['timeout', '20', 'gh', 'api', 'graphql', '-f', `query=${GITHUB_QUERY}`,
            '-f', 'q=is:open is:pr review-requested:@me archived:false'], cancellable);
        if (status === 0) {
            this._data = JSON.parse(out).data;
            this._show(this._data);
            return GITHUB_REFRESH;
        }
        if (status === GH_SIGNED_OUT) {
            this._data = null;
            this.title.text = 'GitHub';
            this.message('Not signed in. In a terminal, run: gh auth login');
        } else if (!this._data) {
            this.message('GitHub cannot be reached');
        }
        return GITHUB_RETRY;
    }

    _show({viewer, search}) {
        const {totalContributions, weeks} = viewer.contributionsCollection.contributionCalendar;
        this.title.text = viewer.login;
        this.body.destroy_all_children();
        const total = `${plural(totalContributions, 'contribution')} in the last year`;
        const graph = new St.DrawingArea({style_class: 'dw-graph', x_expand: true, accessible_name: total});
        graph.connect('repaint', () => this._draw(graph, weeks.slice(-WEEKS)));
        // The text turns dark or light with the wallpaper, and the empty squares with it.
        this.title.connectObject('style-changed', () => graph.queue_repaint(), graph);
        this.body.add_child(graph);
        this.body.add_child(new St.Label({style_class: 'lg-dim', text: total}));
        const reviews = search.issueCount;
        const pulls = plural(viewer.pullRequests.totalCount, 'open pull request');
        const button = new St.Button({
            style_class: 'dw-row', can_focus: true, x_expand: true,
            child: new St.Label({style_class: 'lg-small', x_expand: true, x_align: Clutter.ActorAlign.START, text: reviews ? `${pulls} · ${reviews} to review` : pulls}),
        });
        button.connect('clicked', () => openUri(`https://github.com/pulls${reviews ? '/review-requested' : ''}`));
        this.body.add_child(button);
        this.contentChanged();
    }

    _draw(area, weeks) {
        const cr = area.get_context();
        const [width] = area.get_surface_size();
        const text = this.title.get_theme_node().get_foreground_color();
        const step = (width + CELL_GAP) / WEEKS;
        const size = step - CELL_GAP;
        const r = size * 0.28;
        weeks.forEach((week, column) => {
            for (const {contributionLevel, weekday} of week.contributionDays) {
                const x = column * step, y = weekday * step;
                const strength = LEVELS[contributionLevel];
                if (strength)
                    cr.setSourceRGBA(0.16, 0.74, 0.32, strength);
                else
                    cr.setSourceRGBA(text.red / 255, text.green / 255, text.blue / 255, 0.16);
                cr.newSubPath();
                cr.arc(x + size - r, y + r, r, -Math.PI / 2, 0);
                cr.arc(x + size - r, y + size - r, r, 0, Math.PI / 2);
                cr.arc(x + r, y + size - r, r, Math.PI / 2, Math.PI);
                cr.arc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
                cr.closePath();
                cr.fill();
            }
        });
        cr.$dispose();
    }

    destroy() {
        this._network.disconnect(this._networkId);
        super.destroy();
    }
}

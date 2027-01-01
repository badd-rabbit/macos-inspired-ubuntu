import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';

import {Extension, InjectionManager} from 'resource:///org/gnome/shell/extensions/extension.js';
import {ExtensionState} from 'resource:///org/gnome/shell/misc/extensionUtils.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import {QuickMenuToggle, SystemIndicator} from 'resource:///org/gnome/shell/ui/quickSettings.js';

import {DesktopLayer} from '../liquid-glass@thinkingcoding1231.gmail.com/dist/desktop/desktopLayer.js';
import {EDGE_MARGIN, ITEM_GAP, parsePositions} from '../liquid-glass@thinkingcoding1231.gmail.com/dist/desktop/placement.js';
import {CARD_WIDTH} from '../liquid-glass@thinkingcoding1231.gmail.com/dist/desktop/widgets.js';
import {GitHubCard, listVaults, ObsidianCard, WeatherCard} from './cards.js';

const GLASS = 'liquid-glass@thinkingcoding1231.gmail.com';
const WIDGETS = [['clock', 'Clock'], ['weather', 'Weather'], ['obsidian', 'Obsidian'], ['github', 'GitHub']];
const WALLPAPER_FADE = 2500; // ms
const COLUMNS = 2;
const CARD_HEIGHT = 206; // as in stylesheet.css
const PLACES = [
    ['top-left', 'Top left'], ['top-right', 'Top right'], ['bottom-left', 'Bottom left'],
    ['bottom-right', 'Bottom right'], ['center', 'Centre'],
];

// GNOME closes the menu after each switch; here people set several in a row.
function switchItem(name) {
    const item = new PopupMenu.PopupSwitchMenuItem(name, false);
    item.activate = () => item.toggle();
    return item;
}

// Liquid Glass stacks what shares a corner in one column. This puts it in a grid instead, apart from what was moved by hand.
function layoutGrid(layer) {
    const area = layer._workArea();
    const moved = parsePositions(layer._settings.get_string('desktop-item-positions'));
    const items = WIDGETS.map(([id]) => layer._items.get(id))
        .filter(item => item?.shown && !moved[item.id] && !(layer._edit?.dragging && layer._edit.item === item));
    for (const [anchor, group] of Map.groupBy(items, item => layer._anchorOf(item.id))) {
        const columns = Math.min(COLUMNS, group.length);
        const rows = Math.ceil(group.length / columns);
        const width = Math.max(CARD_WIDTH, ...group.map(item => item.bounds()[2]));
        const height = Math.max(CARD_HEIGHT, ...group.map(item => item.bounds()[3]));
        const total = [columns * (width + ITEM_GAP) - ITEM_GAP, rows * (height + ITEM_GAP) - ITEM_GAP];
        const left = anchor.endsWith('left') ? area.x + EDGE_MARGIN
            : anchor.endsWith('right') ? area.x + area.width - EDGE_MARGIN - total[0]
                : area.x + (area.width - total[0]) / 2;
        const top = anchor.startsWith('top') ? area.y + EDGE_MARGIN
            : anchor.startsWith('bottom') ? area.y + area.height - EDGE_MARGIN - total[1]
                : area.y + (area.height - total[1]) / 2;
        group.forEach((item, i) => {
            // The clock is only its digits, with room around them; those go in the middle of their place.
            const [x, y, w, h] = item.bounds();
            const column = i % columns, row = Math.floor(i / columns);
            item.actor.set_position(
                Math.round(left + column * (width + ITEM_GAP) + (width - w) / 2 - x),
                Math.round(top + row * (height + ITEM_GAP) + (height - h) / 2 - y));
        });
    }
}

const WidgetsTile = GObject.registerClass(
class WidgetsTile extends QuickMenuToggle {
    // `settings` are ours, `glass` those of Liquid Glass, which owns the clock, weather and places.
    constructor(extension, settings, glass) {
        const gicon = Gio.icon_new_for_string(`${extension.path}/icons/widgets-symbolic.svg`);
        super({title: 'Widgets', gicon});
        this._settings = settings;
        this._glass = glass;
        this.menu.setHeader(gicon, 'Widgets');

        this._switches = WIDGETS.map(([id, name]) => {
            const item = switchItem(name);
            item.connect('toggled', (_item, on) => {
                this._choose(id, on);
                if (on)
                    settings.set_boolean('show', true);
            });
            this.menu.addMenuItem(item);
            return [id, item];
        });
        this.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());

        const place = new PopupMenu.PopupSubMenuMenuItem('Position');
        this._places = PLACES.map(([id, name]) => [id, place.menu.addAction(name, () => {
            // A new place gathers everything there again, as in Liquid Glass's own preferences.
            glass.set_string('desktop-widgets-position', id);
            glass.set_string('glass-clock-position', id);
            glass.set_string('desktop-widget-anchors', '{}');
            glass.set_string('desktop-item-positions', '{}');
        })]);
        this.menu.addMenuItem(place);
        this._vaults = new PopupMenu.PopupSubMenuMenuItem('Obsidian vault');
        this.menu.addMenuItem(this._vaults);
        this._first = switchItem('First desktop only');
        this._first.connect('toggled', (_item, on) => glass.set_boolean('desktop-items-first-workspace-only', on));
        this.menu.addMenuItem(this._first);
        this.menu.addAction('City, clock style and glass…', () => {
            Main.panel.closeQuickSettings();
            Main.extensionManager.openExtensionPrefs(GLASS, '', {});
        });

        this.connect('clicked', () => {
            if (this.checked) {
                settings.set_boolean('show', false);
                return;
            }
            if (!WIDGETS.some(([id]) => this._chosen(id)))
                WIDGETS.forEach(([id]) => this._choose(id, true));
            settings.set_boolean('show', true);
        });
        this.menu.connect('open-state-changed', (_menu, open) => open && this._fillVaults());
        settings.connectObject('changed', () => this._sync(), this);
        glass.connectObject('changed', (_settings, key) => {
            if (key.includes('desktop') || key.includes('clock'))
                this._sync();
        }, this);
        this._sync();
    }

    _chosen(id) {
        if (id === 'clock')
            return this._glass.get_boolean('enable-glass-clock');
        if (id === 'weather')
            return this._glass.get_boolean('enable-desktop-widgets') && this._glass.get_strv('desktop-widgets').includes('weather');
        return this._settings.get_boolean(id);
    }

    _choose(id, on) {
        const glass = this._glass;
        if (id === 'clock') {
            glass.set_boolean('enable-glass-clock', on);
        } else if (id === 'weather') {
            // The list names other widgets even while they are switched off, so it counts only when they are on.
            const others = glass.get_boolean('enable-desktop-widgets') ? glass.get_strv('desktop-widgets').filter(w => w !== 'weather') : [];
            const list = on ? ['weather', ...others] : others;
            glass.set_strv('desktop-widgets', list);
            glass.set_boolean('enable-desktop-widgets', list.length > 0);
        } else {
            this._settings.set_boolean(id, on);
        }
    }

    _sync() {
        const show = this._settings.get_boolean('show');
        const count = this._switches.filter(([id, item]) => {
            item.setToggleState(this._chosen(id));
            return item.state;
        }).length;
        this.checked = show && count > 0;
        this.subtitle = this.checked ? `${count} on` : 'Off';
        const place = this._glass.get_string('desktop-widgets-position');
        for (const [id, item] of this._places)
            item.setOrnament(id === place ? PopupMenu.Ornament.DOT : PopupMenu.Ornament.NONE);
        this._first.setToggleState(this._glass.get_boolean('desktop-items-first-workspace-only'));
    }

    _fillVaults() {
        const vaults = listVaults();
        const chosen = this._settings.get_string('vault');
        this._vaults.visible = vaults.length > 1;
        this._vaults.menu.removeAll();
        for (const {id, name} of [{id: '', name: 'Opened last'}, ...vaults]) {
            const item = this._vaults.menu.addAction(name, () => this._settings.set_string('vault', id));
            item.setOrnament(id === chosen ? PopupMenu.Ornament.DOT : PopupMenu.Ornament.NONE);
        }
    }
});

export default class DesktopWidgetsExtension extends Extension {
    enable() {
        const settings = this._settings = this.getSettings();
        // Liquid Glass places, stacks and moves everything on the desktop; it only has to be told about two more cards.
        this._injections = new InjectionManager();
        this._injections.overrideMethod(DesktopLayer.prototype, '_wanted', original => function () {
            if (!settings.get_boolean('show'))
                return [];
            return [...original.call(this), ...['obsidian', 'github'].filter(id => settings.get_boolean(id))];
        });
        this._injections.overrideMethod(DesktopLayer.prototype, '_create', original => function (id) {
            if (id === 'weather')
                return new WeatherCard(this._env);
            if (id === 'obsidian')
                return new ObsidianCard(this._env, settings);
            if (id === 'github')
                return new GitHubCard(this._env);
            return original.call(this, id);
        });
        this._injections.overrideMethod(DesktopLayer.prototype, '_layout', original => function () {
            original.call(this);
            layoutGrid(this);
        });
        settings.connectObject('changed', (_settings, key) => key !== 'vault' && this._syncDesktop(), this);
        Main.extensionManager.connectObject('extension-state-changed', (_manager, extension) => {
            if (extension.uuid === GLASS)
                this._syncTile();
        }, this);
        // Liquid Glass measures the text colour while the day and night pictures still fade, and can keep the wrong one.
        this._interface = new Gio.Settings({schema_id: 'org.gnome.desktop.interface'});
        this._interface.connectObject('changed::color-scheme', () => {
            this._stopFadeTimer();
            this._fadeTimer = GLib.timeout_add(GLib.PRIORITY_DEFAULT, WALLPAPER_FADE, () => {
                this._fadeTimer = 0;
                for (const item of this._glass()?._desktopLayer?._items.values() ?? [])
                    item._syncText?.();
                return GLib.SOURCE_REMOVE;
            });
        }, this);
        this._syncTile();
        // Liquid Glass starts first and has made its own weather card by now; ours takes its place.
        const items = this._glass()?._desktopLayer?._items;
        items?.get('weather')?.destroy();
        items?.delete('weather');
        this._syncDesktop();
    }

    _stopFadeTimer() {
        if (this._fadeTimer)
            GLib.Source.remove(this._fadeTimer);
        this._fadeTimer = 0;
    }

    _glass() {
        const extension = Main.extensionManager.lookup(GLASS);
        return extension?.state === ExtensionState.ACTIVE ? extension.stateObj : null;
    }

    _syncDesktop() {
        this._glass()?._desktopLayer?._sync(); // lays everything out again too
    }

    _syncTile() {
        const glass = this._glass();
        if (glass && !this._indicator) {
            this._indicator = new SystemIndicator();
            this._indicator.quickSettingsItems.push(new WidgetsTile(this, this._settings, glass.getSettings()));
            Main.panel.statusArea.quickSettings.addExternalIndicator(this._indicator);
        } else if (!glass) {
            this._removeTile();
        }
    }

    _removeTile() {
        this._indicator?.quickSettingsItems.forEach(item => item.destroy());
        this._indicator?.destroy();
        this._indicator = null;
    }

    disable() {
        Main.extensionManager.disconnectObject(this);
        this._settings.disconnectObject(this);
        this._interface.disconnectObject(this);
        this._interface = null;
        this._stopFadeTimer();
        this._injections.clear();
        this._syncDesktop(); // takes our two cards away again
        this._removeTile();
        this._injections = null;
        this._settings = null;
    }
}

import axios from 'axios';
import React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { expect, vi } from 'vitest';

import Events from 'utils/events';

/*
 * This file runs the whole app in a test: with the real pages, but with a fake server and a fake player.
 */

declare global {
    interface Document {
        /** Added by webcomponents.js */
        registerElement: (name: string, options?: object) => typeof HTMLElement
    }
}

type App = 'dashboard' | 'legacy' | 'modern' | 'offline';

/*
 * 1. The browser: adds the features that are used by the app, but are missing in the test environment.
 */

vi.hoisted(() => {
    // Constants that are set by webpack
    vi.stubGlobal('__JF_BUILD_VERSION__', 'Test');
    vi.stubGlobal('__PACKAGE_JSON_VERSION__', '0.0.0');
    vi.stubGlobal('__WEBPACK_SERVE__', false);

    // Elements of src/index.html
    document.head.innerHTML = '<meta id="themeColor">';
    document.body.innerHTML = '<div id="reactRoot"></div>';

    window.scrollTo = vi.fn();
    window.matchMedia = vi.fn(() => ({
        matches: false,
        addEventListener: vi.fn(),
        addListener: vi.fn(),
        removeEventListener: vi.fn(),
        removeListener: vi.fn()
    } as unknown as MediaQueryList));
});

// Custom elements cannot be registered twice, but the app is started several times
vi.mock('webcomponents.js/webcomponents-lite', async importOriginal => {
    const original = await importOriginal<object>();
    const { registerElement } = document;
    document.registerElement = (name, options) => {
        try {
            return registerElement.call(document, name, options);
        } catch {
            return HTMLElement;
        }
    };
    return original;
});

// The worker that draws image placeholders
vi.mock('components/images/blurhash.worker', () => ({
    default: class {
        addEventListener = vi.fn();
    }
}));

// The database that keeps server responses between visits
vi.mock('idb-keyval', () => ({ del: vi.fn(), get: vi.fn(), set: vi.fn() }));

/*
 * 2. The fake server: every item, user, and task has the same name, and most lists are empty.
 */

const SERVER_URL = 'http://localhost:8096';

const SERVER_INFO = {
    Id: 'test-id',
    ServerName: 'My Server',
    Version: '99.0.0',
    StartupWizardCompleted: true,
    CastReceiverApplications: []
};

const ITEM = {
    Id: 'test-id',
    Name: 'Test Name',
    Type: 'Movie',
    ServerId: 'test-id',
    Version: '1.0',
    MediaStreams: [ { Type: 'Audio' } ],
    Configuration: { LatestItemsExcludes: [] },
    Policy: { IsAdministrator: true }
};

/** Requests that return a single item, user, or task. */
const ITEM_REQUEST = /\/(Items|ScheduledTasks|Users)\/[\w-]+$/;
/** Requests that return a plain array. All other lists are an object with the property "Items". */
const ARRAY_REQUEST = /\/(\w*Providers|Ancestors|Backup|ConfigurationPages|Countries|Cultures|GroupingOptions|Latest|Logs|Options|Packages|ParentalRatings|Repositories|ScheduledTasks|Sessions|Types|Users|VirtualFolders)$/;

/** The page that a plugin adds to the dashboard. */
const PLUGIN_PAGE = '<div data-role="page" class="page type-interior" data-title="Test Plugin"></div>';

function getResponse(path: string): object {
    // The page of a task cannot be displayed if its data is invalid
    if (path === '/ScheduledTasks/invalid') return { ...ITEM, Name: {} };
    if (path.startsWith('/System/Info')) return SERVER_INFO;
    if (path === '/Plugins') return [ ITEM ];
    if (path === '/UserViews') return { Items: [ ITEM ] };
    if (ARRAY_REQUEST.test(path)) return [];
    if (ITEM_REQUEST.test(path)) return ITEM;
    return { Items: [], TotalRecordCount: 0, CustomPrefs: {}, TrickplayOptions: {}, TunerHosts: [] };
}

// The app sends requests both with axios and fetch, so make axios use fetch too
axios.defaults.adapter = 'fetch';
vi.stubGlobal('fetch', (request: Request | string) => {
    // eslint-disable-next-line compat/compat
    const { pathname } = new URL(typeof request === 'string' ? request : request.url, SERVER_URL);
    if (currentApp === 'offline') return Promise.reject(new TypeError('Failed to fetch'));
    if (pathname === '/web/configurationpage') return Promise.resolve(new Response(PLUGIN_PAGE));
    return Promise.resolve(Response.json(getResponse(pathname)));
});

/*
 * 3. The fake player: always plays an item, so the queue, the lyrics, and the video player can be opened.
 */

let nowPlayingItem = ITEM;

const PLAYER = {
    name: 'Test Player',
    isLocalPlayer: true,
    currentSrc: () => '',
    currentTime: () => 0,
    streamInfo: { mediaSource: ITEM }
};

const PLAYBACK_METHODS = {
    getCurrentPlayer: () => PLAYER,
    getPlayerInfo: () => ({ supportedCommands: [] }),
    getPlayerState: () => ({ NowPlayingItem: nowPlayingItem, NowPlayingQueue: [], PlayState: {} })
};

/** Starts to play another item, like the player does when the current item ends. */
export function playNextItem() {
    nowPlayingItem = { ...ITEM, Id: 'next-id', Name: 'Next Name' };
    Events.trigger(PLAYER, 'playbackstart', [ PLAYBACK_METHODS.getPlayerState() ]);
}

/*
 * 4. The app.
 */

/** The parameters that pages outside of the dashboard need to find their content, if the URL has none. */
const CONTENT_PARAMS = 'id=test-id&parentId=test-id&serverId=test-id&topParentId=test-id&userId=test-id';

let currentApp: App | undefined;
let root: Root | undefined;

/** Starts the app like src/index.ts does, but only with the parts that are needed to display pages. */
async function startApp(app: App) {
    // Close the previous app, and load all modules again, since they remember the selected layout
    root?.unmount();
    currentApp = app;
    vi.resetModules();

    // Select the layout, and log in to the fake server
    localStorage.setItem('layout', app === 'legacy' ? 'desktop-legacy' : 'modern');
    localStorage.setItem('jellyfin_credentials', JSON.stringify({
        Servers: [ { Id: 'test-id', ManualAddress: SERVER_URL, UserId: 'test-id', AccessToken: 'test-token' } ]
    }));

    // The order is important, since these modules import each other
    const { playbackManager } = await import('components/playback/playbackmanager');
    const { ServerConnections } = await import('lib/jellyfin-apiclient');
    const { loadCoreDictionary } = await import('lib/globalize/loader');
    const { default: RootApp } = await import('RootApp');

    Object.assign(playbackManager, PLAYBACK_METHODS);
    ServerConnections.initApiClient(SERVER_URL);
    await loadCoreDictionary();

    root = createRoot(document.getElementById('reactRoot')!);
    root.render(<RootApp />);
}

/** Opens a page of the app, and waits until it is displayed. */
export async function openPage(app: App, url: string) {
    // The setup wizard can only be opened if it is not completed
    SERVER_INFO.StartupWizardCompleted = !url.startsWith('wizard/');
    nowPlayingItem = ITEM;

    const [ path, query ] = url.split('?');
    const params = query ?? (app === 'dashboard' ? '' : CONTENT_PARAMS);
    const isSamePage = app === currentApp && window.location.hash.startsWith(`#/${path}?`);

    // Both React and legacy pages trigger this event when they are displayed
    const onPageShow = vi.fn();
    document.addEventListener('pageshow', onPageShow, { once: true });

    // Change the address, the app opens the page by itself
    window.location.hash = `/${path}?${params}`;
    if (app !== currentApp) await startApp(app);

    // The event is not triggered again if only the parameters are changed
    if (!isSamePage) await vi.waitFor(() => expect(onPageShow).toHaveBeenCalled(), { timeout: 10_000 });

    // Wait for changes that are made after the page is displayed
    await new Promise(resolve => setTimeout(resolve, 100));
}

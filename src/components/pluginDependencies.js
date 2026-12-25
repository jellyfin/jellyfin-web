import Events from '../utils/events.ts';
import globalize from '../lib/globalize';
import loading from './loading/loading';
import appSettings from '../scripts/settings/appSettings';
import { playbackManager } from './playback/playbackmanager';
import { appHost } from './apphost';
import { appRouter } from './router/appRouter';
import * as inputManager from '../scripts/inputManager';
import toast from './toast/toast';
import confirm from './confirm/confirm';
import { ServerConnections } from 'lib/jellyfin-apiclient';
import * as dashboard from '../utils/dashboard';

/**
 * The dependencies passed to plugins that are loaded via `window`.
 * NOTE: This is part of the public plugin API, so the shape must not change.
 */
export function getPluginDependencies() {
    return {
        events: Events,
        loading,
        appSettings,
        playbackManager,
        globalize,
        appHost,
        appRouter,
        inputManager,
        toast,
        confirm,
        dashboard,
        ServerConnections
    };
}

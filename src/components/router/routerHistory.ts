/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Router, RouterState } from '@remix-run/router';
import { Action, parsePath, type History, type Listener, type Location, type To } from 'history';

import Events, { type Event } from 'utils/events';

const HISTORY_UPDATE_EVENT = 'HISTORY_UPDATE';

/**
 * Reads the current location from the URL hash, the same way the hash router does
 * (see `createHashHistory` in `@remix-run/router`).
 */
function getHashLocation(): Location {
    const { pathname = '/', search = '', hash = '' } = parsePath(window.location.hash.substring(1));
    const state = window.history.state || {};

    return {
        // Hash URLs always have a leading slash in the router
        pathname: pathname.startsWith('/') || pathname.startsWith('.') ? pathname : `/${pathname}`,
        search,
        hash,
        state: state.usr || null,
        key: state.key || 'default'
    };
}

/**
 * A `History` implementation backed by the app's data router.
 *
 * This lives in a leaf module so that non-React code (appRouter, dialogHelper, ...) can use it
 * without importing the route tables. The router is attached once it has been created.
 */
export class RouterHistory implements History {
    private _router: Router | undefined;

    attachRouter(router: Router) {
        if (this._router) {
            throw new Error('[RouterHistory] a router is already attached');
        }

        this._router = router;

        router.subscribe(state => {
            console.debug('[RouterHistory] history update', state);
            Events.trigger(document, HISTORY_UPDATE_EVENT, [ state ]);
        });
    }

    get router() {
        if (!this._router) {
            throw new Error('[RouterHistory] the router has not been attached yet');
        }

        return this._router;
    }

    get action() {
        // The router's initial action is always POP
        return this._router ? this._router.state.historyAction : Action.Pop;
    }

    get location() {
        // Before the router is created, the URL hash is the source of truth
        return this._router ? this._router.state.location : getHashLocation();
    }

    // NOTE: An arrow function so that it also works when detached from the instance
    createHref = (to: To) => this.router.createHref(to as any);

    back() {
        void this.router.navigate(-1);
    }

    forward() {
        void this.router.navigate(1);
    }

    go(delta: number) {
        void this.router.navigate(delta);
    }

    push(to: To, state?: any) {
        void this.router.navigate(to, { state });
    }

    replace(to: To, state?: any): void {
        void this.router.navigate(to, { state, replace: true });
    }

    block() {
        // NOTE: We don't seem to use this functionality, so leaving it unimplemented.
        throw new Error('`history.block()` is not implemented');
        return () => undefined;
    }

    listen(listener: Listener) {
        const compatListener = (_e: Event, state: RouterState) => {
            return listener({ action: state.historyAction, location: state.location });
        };

        Events.on(document, HISTORY_UPDATE_EVENT, compatListener);

        return () => Events.off(document, HISTORY_UPDATE_EVENT, compatListener);
    }
}

/** The app's history. Safe to import anywhere: it does not depend on the route tables. */
export const history = new RouterHistory();

/* eslint-enable @typescript-eslint/no-explicit-any */

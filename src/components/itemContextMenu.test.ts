import { createMemoryHistory } from 'history';
import { afterEach, describe, expect, it, vi } from 'vitest';

import itemContextMenu from './itemContextMenu';

vi.mock('RootAppRouter', () => ({ history: createMemoryHistory() }));
vi.mock('lib/jellyfin-apiclient', () => ({ ServerConnections: {} }));
vi.mock('./apphost', () => ({ appHost: { supports: () => false } }));
vi.mock('./layoutManager', () => ({ default: {} }));
vi.mock('./router/appRouter', () => ({ appRouter: {} }));
vi.mock('./playback/playbackmanager', () => ({
    playbackManager: {
        canPlay: () => true,
        canQueue: () => true,
        getCurrentPlayer: () => null
    }
}));

describe('itemContextMenu', () => {
    const options = {
        item: { Id: 'song', ServerId: 'server', Type: 'Audio', MediaType: 'Audio', Name: 'Song' },
        user: { Id: 'user', Policy: {} }
    };
    const getMenus = () => document.querySelectorAll('.actionSheet');
    const closeMenu = () => {
        const container = document.querySelector('.dialogContainer');
        container?.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
        container?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        getMenus()[0]?.dispatchEvent(new Event('animationend'));
    };

    afterEach(async () => {
        closeMenu();
        await vi.waitFor(() => expect(document.querySelector('.actionSheet, .dialogBackdrop')).toBeNull());
    });

    it('should open only one menu when shown twice in a row', async () => {
        void itemContextMenu.show(options).catch(() => { /* no-op */ });
        void itemContextMenu.show(options).catch(() => { /* no-op */ });

        await vi.waitFor(() => expect(getMenus().length).toBeGreaterThan(0));
        expect(getMenus()).toHaveLength(1);
    });

    it('should open again after it was closed', async () => {
        const closed = itemContextMenu.show(options).catch(() => { /* no-op */ });
        await vi.waitFor(() => expect(getMenus()).toHaveLength(1));
        closeMenu();
        await closed;
        expect(getMenus()).toHaveLength(0);

        void itemContextMenu.show(options).catch(() => { /* no-op */ });
        await vi.waitFor(() => expect(getMenus()).toHaveLength(1));
    });
});

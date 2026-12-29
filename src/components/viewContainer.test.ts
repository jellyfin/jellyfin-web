import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import toast from '@/components/toast/toast';
import { loadView, reset, setOnBeforeChange, tryRestoreView } from '@/components/viewContainer';
import { ServerConnections } from '@/lib/jellyfin-apiclient';
import { importModule } from '@/utils/importModule';

import type { BeforeChangeHandler, RestoreViewFailResponse, ViewElement } from '@/types/viewManager';

vi.mock('@/lib/jellyfin-apiclient', () => ({
    ServerConnections: { getApi: vi.fn() }
}));

vi.mock('@/lib/globalize', () => ({
    default: { translate: (key: string) => key }
}));

vi.mock('@/components/toast/toast', () => ({ default: vi.fn() }));

vi.mock('@/utils/importModule', () => ({ importModule: vi.fn() }));

const CONTROLLER_URL = 'https://example.com/web/configurationpage?name=controller.js';

const pageHtml = (id: string, attributes = '', content = '') => `<div data-role="page" id="${id}" ${attributes}>${content}</div>`;

const controllerPageHtml = (id: string, controller = '__plugin/controller.js') => pageHtml(id, `data-controller="${controller}"`);

const getContainer = () => document.querySelector('.mainAnimatedPages') as HTMLElement;

const getVisiblePages = () => Array.from(getContainer().children).filter(page => !page.classList.contains('hide'));

/** Loads the views in order, filling the page slots. */
const loadViews = async (...ids: string[]) => {
    const views = [];
    for (const id of ids) {
        views.push(await loadView({ url: `/${id}`, view: pageHtml(id) }));
    }
    return views;
};

const flushPromises = async () => {
    for (let i = 0; i < 10; i++) {
        await Promise.resolve();
    }
};

describe('viewContainer', () => {
    let onBeforeChange: ReturnType<typeof vi.fn<BeforeChangeHandler>>;

    beforeEach(() => {
        const mainAnimatedPages = document.createElement('div');
        mainAnimatedPages.className = 'mainAnimatedPages';
        document.body.appendChild(mainAnimatedPages);
        reset();

        vi.mocked(ServerConnections.getApi).mockReturnValue({
            getUri: (path: string) => `https://example.com${path}`
        } as unknown as ReturnType<typeof ServerConnections.getApi>);
        vi.mocked(importModule).mockResolvedValue({});

        // Mirror viewManager, which marks a view once its controller is constructed
        onBeforeChange = vi.fn<BeforeChangeHandler>((view) => {
            (view as ViewElement).initComplete = true;
        });
        setOnBeforeChange(onBeforeChange);
    });

    afterEach(() => {
        vi.useRealTimers();
        // Also drops unconsumed mockResolvedValueOnce/mockRejectedValueOnce values
        vi.resetAllMocks();
        delete document.body.dataset.scriptRan;
        document.head.innerHTML = '';
        document.body.innerHTML = '';
    });

    describe('loadView', () => {
        it('should insert the view and pass it to the change handler', async () => {
            const options = { url: '/a', view: pageHtml('a') };
            const view = await loadView(options);

            expect(view?.id).toBe('a');
            expect(view?.classList.contains('mainAnimatedPage')).toBe(true);
            expect(getContainer().contains(view as HTMLElement)).toBe(true);
            expect(onBeforeChange).toHaveBeenCalledExactlyOnceWith(view, false, options);
        });

        it('should call the change handler only after a timeout', async () => {
            vi.useFakeTimers();
            const promise = loadView({ url: '/a', view: pageHtml('a') });

            await flushPromises();
            expect(onBeforeChange).not.toHaveBeenCalled();

            await vi.runAllTimersAsync();
            const view = await promise;
            expect(onBeforeChange).toHaveBeenCalledWith(view, false, expect.anything());
        });

        it('should set the view type and fullscreen attributes', async () => {
            const view = await loadView({ url: '/a', view: pageHtml('a'), type: 'video-osd', fullscreen: true });

            expect(view?.dataset.type).toBe('video-osd');
            expect(view?.dataset.properties).toBe('fullscreen');
        });

        it('should not set the view attributes when no type or fullscreen is given', async () => {
            const view = await loadView({ url: '/a', view: pageHtml('a') });

            expect(view?.hasAttribute('data-type')).toBe(false);
            expect(view?.hasAttribute('data-properties')).toBe(false);
        });

        it('should wrap html without a page element in a view', async () => {
            const view = await loadView({ url: '/a', view: '<p>Content</p>' });

            expect(view?.tagName).toBe('DIV');
            expect(view?.classList.contains('mainAnimatedPage')).toBe(true);
            expect(view?.innerHTML).toBe('<p>Content</p>');
        });

        it('should hide all but the newest view once loaded', async () => {
            const [, , third] = await loadViews('a', 'b', 'c');

            expect(getVisiblePages()).toEqual([third]);
        });

        it('should keep the previous view visible while the change handler runs', async () => {
            const [first] = await loadViews('a');
            let previousHidden: boolean | undefined;
            onBeforeChange.mockImplementationOnce(() => {
                previousHidden = first?.classList.contains('hide');
            });

            await loadView({ url: '/b', view: pageHtml('b') });

            expect(previousHidden).toBe(false);
            expect(first?.classList.contains('hide')).toBe(true);
        });

        it('should replace the oldest page slot after three views', async () => {
            const [first] = await loadViews('a', 'b', 'c');
            const onDestroy = vi.fn();
            first?.addEventListener('viewdestroy', onDestroy);

            const fourth = await loadView({ url: '/d', view: pageHtml('d') });

            expect(onDestroy).toHaveBeenCalledOnce();
            expect(getContainer().contains(first as HTMLElement)).toBe(false);
            // Replaced in place, in the first slot
            expect(getContainer().firstElementChild).toBe(fourth);
            expect(getContainer().children).toHaveLength(3);
            await expect(tryRestoreView({ url: '/a' })).rejects.toBeInstanceOf(Error);
            await expect(tryRestoreView({ url: '/d' })).resolves.toBe(fourth);
        });

        it('should return nothing and leave the page untouched when cancelled', () => {
            expect(loadView({ url: '/a', view: pageHtml('a'), cancel: true })).toBeUndefined();
            expect(getContainer().children).toHaveLength(0);
        });

        it.each([
            ['a non-div page element', '<span data-role="page"></span>'],
            // Views with scripts are parsed separately, and only a div page element is looked up
            ['a script but no div page element', '<section data-role="page"><script></script></section>']
        ])('should not destroy the cached page when the new view has %s', async (_, html) => {
            const [first] = await loadViews('a', 'b', 'c');
            // The next view would replace the first cached page
            const onDestroy = vi.fn();
            first?.addEventListener('viewdestroy', onDestroy);

            expect(() => loadView({ url: '/broken', view: html })).toThrow(/view element is not present/);

            expect(onDestroy).not.toHaveBeenCalled();
            expect(getContainer().contains(first as HTMLElement)).toBe(true);
            await expect(tryRestoreView({ url: '/a' })).resolves.toBe(first);
        });

        it('should not destroy the cached page when the page container is missing', async () => {
            const [first] = await loadViews('a', 'b', 'c');
            const onDestroy = vi.fn();
            first?.addEventListener('viewdestroy', onDestroy);
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
            getContainer().remove();

            expect(loadView({ url: '/d', view: pageHtml('d') })).toBeUndefined();

            expect(warn).toHaveBeenCalledWith(expect.stringContaining('main animated pages element is not present'));
            expect(onDestroy).not.toHaveBeenCalled();
        });

        // Known issue: overlapping loads are not ordered, so a slower earlier load can still
        // complete after a later one. Remove `.fails` once loads are guarded against this.
        it.fails('should ignore a load that was superseded by a later load', async () => {
            let resolveFirst!: (value: unknown) => void;
            vi.mocked(importModule).mockReturnValueOnce(new Promise(resolve => {
                resolveFirst = resolve;
            }));

            const first = loadView({ url: '/plugin', view: controllerPageHtml('plugin') });
            const second = await loadView({ url: '/b', view: pageHtml('b') });
            resolveFirst({});
            await first;

            await expect(tryRestoreView({ url: '/b' })).resolves.toBe(second);
            await expect(tryRestoreView({ url: '/plugin' })).rejects.toBeInstanceOf(Error);
        });
    });

    describe('script views', () => {
        // Scripts run in the jsdom window rather than the test global, so they mark the shared document instead
        const markScript = '<script>document.body.dataset.scriptRan = "true";</script>';

        it('should run the scripts of the view', async () => {
            await loadView({ url: '/a', view: pageHtml('a', '', markScript) });

            expect(document.body.dataset.scriptRan).toBe('true');
        });

        it('should uncomment and run commented out scripts', async () => {
            const view = await loadView({ url: '/a', view: pageHtml('a', '', `<!--${markScript}-->`) });

            expect(document.body.dataset.scriptRan).toBe('true');
            expect(view?.id).toBe('a');
        });

        it('should append the view after removing the replaced page', async () => {
            const [first] = await loadViews('a', 'b', 'c');

            const fourth = await loadView({ url: '/d', view: pageHtml('d', '', '<script></script>') });

            expect(getContainer().contains(first as HTMLElement)).toBe(false);
            // Appended at the end rather than replaced in place
            expect(getContainer().lastElementChild).toBe(fourth);
            expect(getContainer().children).toHaveLength(3);
        });

        it('should insert the view in place when the html only mentions a script', async () => {
            await loadViews('a', 'b', 'c');

            const fourth = await loadView({ url: '/d', view: pageHtml('d', 'title="<script"') });

            expect(getContainer().firstElementChild).toBe(fourth);
        });
    });

    describe('controllers', () => {
        it('should import the plugin controller from the server', async () => {
            const controller = vi.fn();
            vi.mocked(importModule).mockResolvedValueOnce(controller);
            const options = { url: '/plugin', view: controllerPageHtml('plugin') };

            await loadView(options);

            expect(importModule).toHaveBeenCalledExactlyOnceWith(CONTROLLER_URL);
            expect(options).toHaveProperty('controllerFactory', controller);
        });

        it('should import a controller without the plugin prefix', async () => {
            await loadView({ url: '/plugin', view: controllerPageHtml('plugin', 'controller.js') });

            expect(importModule).toHaveBeenCalledExactlyOnceWith(CONTROLLER_URL);
        });

        it('should not import a controller when one is already given', async () => {
            await loadView({ url: '/plugin', view: controllerPageHtml('plugin'), controllerFactory: vi.fn() });

            expect(importModule).not.toHaveBeenCalled();
        });

        it('should show the view, log and toast when the controller fails to load', async () => {
            const error = new Error('Failed to import');
            vi.mocked(importModule).mockRejectedValueOnce(error);
            const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);

            const view = await loadView({ url: '/plugin', view: controllerPageHtml('plugin') });

            expect(view?.id).toBe('plugin');
            expect(getVisiblePages()).toEqual([view]);
            expect(consoleError).toHaveBeenCalledWith(expect.stringContaining('[viewContainer]'), error);
            expect(toast).toHaveBeenCalledExactlyOnceWith('PluginControllerLoadError');
        });

        it('should not restore a view whose controller failed to load', async () => {
            vi.mocked(importModule).mockRejectedValueOnce(new Error('Failed to import'));
            vi.spyOn(console, 'error').mockImplementation(() => undefined);

            await loadView({ url: '/plugin', view: controllerPageHtml('plugin') });

            await expect(tryRestoreView({ url: '/plugin' })).rejects.toBeInstanceOf(Error);
        });

        it('should reject and not cache the view when no server is available', async () => {
            vi.mocked(ServerConnections.getApi).mockReturnValueOnce(undefined);

            await expect(loadView({ url: '/plugin', view: controllerPageHtml('plugin') })).rejects.toThrow(/No server available/);

            expect(importModule).not.toHaveBeenCalled();
            await expect(tryRestoreView({ url: '/plugin' })).rejects.toBeInstanceOf(Error);
        });

        it('should not import the controller again when restoring an initialised view', async () => {
            const view = await loadView({ url: '/plugin', view: controllerPageHtml('plugin') });

            await expect(tryRestoreView({ url: '/plugin' })).resolves.toBe(view);
            expect(importModule).toHaveBeenCalledOnce();
        });

        it('should import the controller again when restoring a view that was not initialised', async () => {
            // Without viewManager, nothing marks the view as initialised
            setOnBeforeChange(vi.fn());
            const view = await loadView({ url: '/plugin', view: controllerPageHtml('plugin') });

            await expect(tryRestoreView({ url: '/plugin' })).resolves.toBe(view);
            expect(importModule).toHaveBeenCalledTimes(2);
        });
    });

    describe('tryRestoreView', () => {
        it('should show the restored view and hide the others', async () => {
            const [first, second, third] = await loadViews('a', 'b', 'c');
            const options = { url: '/a' };

            await expect(tryRestoreView(options)).resolves.toBe(first);

            expect(getVisiblePages()).toEqual([first]);
            expect(second?.classList.contains('hide')).toBe(true);
            expect(third?.classList.contains('hide')).toBe(true);
            expect(onBeforeChange).toHaveBeenLastCalledWith(first, true, options);
        });

        it('should return nothing and leave the views untouched when cancelled', async () => {
            const [, , third] = await loadViews('a', 'b', 'c');
            onBeforeChange.mockClear();

            expect(tryRestoreView({ url: '/a', cancel: true })).toBeUndefined();

            expect(getVisiblePages()).toEqual([third]);
            expect(onBeforeChange).not.toHaveBeenCalled();
        });

        it('should reject with an error that is not cancelled when no view is cached', async () => {
            const error = await tryRestoreView({ url: '/missing' })?.catch((err: RestoreViewFailResponse) => err);

            expect(error).toBeInstanceOf(Error);
            expect((error as RestoreViewFailResponse).cancelled).toBeUndefined();
        });
    });

    describe('reset', () => {
        it('should clear the cached views', async () => {
            await loadViews('a', 'b');

            reset();

            expect(getContainer().children).toHaveLength(0);
            await expect(tryRestoreView({ url: '/a' })).rejects.toBeInstanceOf(Error);
        });

        it('should start again from the first page slot', async () => {
            await loadViews('a', 'b');
            reset();

            const [, second] = await loadViews('c', 'd');

            // Without the reset, the second view would go in a fresh third slot rather than replacing
            expect(getContainer().children).toHaveLength(2);
            expect(getContainer().lastElementChild).toBe(second);
        });
    });
});

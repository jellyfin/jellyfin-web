import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { renderSeriesAirTime } from './renderSeriesAirTime';

const mocks = vi.hoisted(() => ({
    getSeriesAirTimeText: vi.fn(),
    whenLocaleReady: vi.fn()
}));

vi.mock('utils/dateFnsLocale', () => ({ whenLocaleReady: mocks.whenLocaleReady }));
vi.mock('utils/seriesAirTime', () => ({ getSeriesAirTimeText: mocks.getSeriesAirTimeText }));

/** Returns a promise and its resolver, to control when the locale is "ready". */
function createDeferred() {
    let resolve: () => void = () => undefined;
    const promise = new Promise<void>(r => {
        resolve = r;
    });
    return { promise, resolve };
}

describe('renderSeriesAirTime', () => {
    let element: HTMLElement;

    beforeEach(() => {
        element = document.createElement('p');
        element.classList.add('hide');
        mocks.whenLocaleReady.mockResolvedValue(undefined);
        mocks.getSeriesAirTimeText.mockReturnValue('Airs on Monday at 8:00 PM');
    });

    afterEach(() => {
        vi.resetAllMocks();
    });

    it('Should hide the element for items that are not series', async () => {
        element.classList.remove('hide');
        await renderSeriesAirTime(element, { Type: BaseItemKind.Movie });

        expect(element.classList.contains('hide')).toBe(true);
        expect(mocks.getSeriesAirTimeText).not.toHaveBeenCalled();
    });

    it('Should show the air time as text', async () => {
        mocks.getSeriesAirTimeText.mockReturnValue('<b>Airs</b>');
        await renderSeriesAirTime(element, { Type: BaseItemKind.Series });

        expect(element.textContent).toBe('<b>Airs</b>');
        expect(element.children).toHaveLength(0);
        expect(element.classList.contains('hide')).toBe(false);
    });

    it('Should hide the element when there is no schedule', async () => {
        element.classList.remove('hide');
        mocks.getSeriesAirTimeText.mockReturnValue('');
        await renderSeriesAirTime(element, { Type: BaseItemKind.Series });

        expect(element.classList.contains('hide')).toBe(true);
    });

    it('Should clear stale text when there is no schedule', async () => {
        element.textContent = 'old';
        element.classList.remove('hide');
        mocks.getSeriesAirTimeText.mockReturnValue('');
        await renderSeriesAirTime(element, { Type: BaseItemKind.Series });

        expect(element.textContent).toBe('');
        expect(element.classList.contains('hide')).toBe(true);
    });

    it('Should format the rendered item', async () => {
        const item = { Type: BaseItemKind.Series, AirTime: '20:00' };
        await renderSeriesAirTime(element, item);

        expect(mocks.getSeriesAirTimeText).toHaveBeenCalledWith(item);
    });

    it('Should wait for the locale before formatting', async () => {
        const locale = createDeferred();
        mocks.whenLocaleReady.mockReturnValue(locale.promise);

        const render = renderSeriesAirTime(element, { Type: BaseItemKind.Series });
        await Promise.resolve();
        expect(mocks.getSeriesAirTimeText).not.toHaveBeenCalled();

        locale.resolve();
        await render;
        expect(mocks.getSeriesAirTimeText).toHaveBeenCalledOnce();
        expect(element.textContent).toBe('Airs on Monday at 8:00 PM');
    });

    it('Should drop an outdated render when the element is re-rendered', async () => {
        const locale = createDeferred();
        mocks.whenLocaleReady.mockReturnValue(locale.promise);

        const firstRender = renderSeriesAirTime(element, { Type: BaseItemKind.Series, Name: 'First' });
        const secondRender = renderSeriesAirTime(element, { Type: BaseItemKind.Movie, Name: 'Second' });

        locale.resolve();
        await Promise.all([ firstRender, secondRender ]);

        expect(mocks.getSeriesAirTimeText).not.toHaveBeenCalled();
        expect(element.textContent).toBe('');
        expect(element.classList.contains('hide')).toBe(true);
    });

    it('Should hide the element and log when formatting fails', async () => {
        const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
        element.classList.remove('hide');
        mocks.getSeriesAirTimeText.mockImplementation(() => {
            throw new RangeError('bad');
        });

        await expect(renderSeriesAirTime(element, { Type: BaseItemKind.Series })).resolves.toBeUndefined();

        expect(element.classList.contains('hide')).toBe(true);
        expect(consoleError).toHaveBeenCalled();
    });
});

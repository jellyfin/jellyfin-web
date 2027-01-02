import { beforeEach, describe, expect, it, vi } from 'vitest';

import liveTvTunerController from './livetvtuner';

const addTunerHostMock = vi.fn();

vi.mock('@jellyfin/sdk/lib/utils/api/live-tv-api', () => ({
    getLiveTvApi: () => ({ addTunerHost: addTunerHostMock })
}));

vi.mock('lib/jellyfin-apiclient', () => ({
    ServerConnections: { getApi: () => ({}) }
}));

vi.mock('lib/globalize', () => ({
    default: { translate: (key: string) => key }
}));

vi.mock('components/loading/loading', () => ({
    default: { show: vi.fn(), hide: vi.fn() }
}));

vi.mock('utils/dashboard', () => ({
    default: {
        alert: vi.fn(),
        navigate: vi.fn(),
        processServerConfigurationUpdateResult: vi.fn()
    }
}));

vi.mock('elements/emby-input/emby-input', () => ({}));
vi.mock('elements/emby-button/emby-button', () => ({}));
vi.mock('elements/emby-checkbox/emby-checkbox', () => ({}));
vi.mock('elements/emby-select/emby-select', () => ({}));

const createView = () => {
    const view = document.createElement('div');
    view.className = 'page';
    view.innerHTML = `
        <form>
            <select class="selectType"><option value="m3u">M3U</option></select>
            <button class="btnDetect hide"></button>
            <input class="txtFriendlyName" />
            <input class="txtDevicePath" />
            <button class="btnSelectPath"></button>
            <input class="txtUserAgent" />
            <input class="fldDeviceId" />
            <input class="txtTunerCount" />
            <input class="txtFallbackMaxStreamingBitrate" />
            <input type="checkbox" class="chkFavorite" />
            <input type="checkbox" class="chkTranscode" />
            <input type="checkbox" class="chkFmp4Container" />
            <input type="checkbox" class="chkStreamSharing" />
            <input type="checkbox" class="chkStreamLoop" />
            <input type="checkbox" class="chkIgnoreDts" />
            <input type="checkbox" class="chkReadInputAtNativeFramerate" />
        </form>
    `;
    return view;
};

describe('livetvtuner', () => {
    beforeEach(() => {
        addTunerHostMock.mockReset();
        addTunerHostMock.mockResolvedValue({ data: {} });
    });

    it('sends the tuner host info when saving', () => {
        const view = createView();
        liveTvTunerController(view, {});

        view.querySelector<HTMLSelectElement>('.selectType')!.value = 'm3u';
        view.querySelector<HTMLInputElement>('.txtDevicePath')!.value = '/config/tv.m3u';
        view.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));

        expect(addTunerHostMock).toHaveBeenCalledTimes(1);
        expect(addTunerHostMock).toHaveBeenCalledWith({
            tunerHostInfo: expect.objectContaining({
                Type: 'm3u',
                Url: '/config/tv.m3u'
            })
        });
    });
});

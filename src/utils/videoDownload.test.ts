import { Api } from '@jellyfin/sdk/lib/api';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { canDownloadConverted, getDownloadPlaybackInfo, getDownloadQualities, getVideoDownload, saveConvertedDownload } from './videoDownload';

const getPostedPlaybackInfoMock = vi.fn();

// The real list needs translations, which aren't loaded in tests
vi.mock('components/qualityOptions', () => ({
    getVideoQualityOptions: () => [
        { name: '8 Mbps', bitrate: 8_000_000 },
        { name: '4 Mbps', bitrate: 4_000_000 },
        { name: '1.5 Mbps', bitrate: 1_500_000 }
    ]
}));

vi.mock('@jellyfin/sdk/lib/utils/api/media-info-api', () => ({
    getMediaInfoApi: () => ({ getPostedPlaybackInfo: getPostedPlaybackInfoMock })
}));

describe('getDownloadPlaybackInfo()', () => {
    it('sends the item page\'s track choices as numbers, with the version they belong to', () => {
        // The page's selects give strings; the server ignores the tracks without the version
        expect(getDownloadPlaybackInfo({ mediaSourceId: 'hd', userId: 'user', audioStreamIndex: '2', subtitleStreamIndex: '-1' }, 1_500_000))
            .toMatchObject({ MediaSourceId: 'hd', AudioStreamIndex: 2, SubtitleStreamIndex: -1, MaxStreamingBitrate: 1_500_000 });
        const info = getDownloadPlaybackInfo({ userId: 'user', audioStreamIndex: '', subtitleStreamIndex: null }, 1_500_000);
        expect(info.AudioStreamIndex).toBeUndefined();
        expect(info.SubtitleStreamIndex).toBeUndefined();
    });
});

describe('canDownloadConverted()', () => {
    const app = { name: 'test', version: '1' };
    const device = { name: 'test', id: 'test' };
    const sameOrigin = new Api(`${window.location.origin}/jellyfin`, app, device);

    afterEach(() => {
        delete window.NativeShell;
    });

    it('allows converted downloads only from a server on the page\'s origin', () => {
        // A cross-origin link ignores download and plays the stream in place of the app
        expect(canDownloadConverted(sameOrigin)).toBe(true);
        expect(canDownloadConverted(new Api('https://media.example.com', app, device))).toBe(false);
    });

    it('leaves downloads to the native apps, which fetch items by id', () => {
        window.NativeShell = { downloadFiles: vi.fn() } as unknown as typeof window.NativeShell;
        expect(canDownloadConverted(sameOrigin)).toBe(false);
    });
});

describe('getDownloadQualities()', () => {
    it('offers only qualities below the source', () => {
        const names = getDownloadQualities({ Bitrate: 5_000_000 }).map(quality => quality.name);
        expect(names).toContain('4 Mbps');
        expect(names).not.toContain('8 Mbps');
    });

    it('offers none for a remote source, whose bitrate the server never caps', () => {
        expect(getDownloadQualities({ Bitrate: 5_000_000, IsRemote: true })).toEqual([]);
    });
});

describe('saveConvertedDownload()', () => {
    it('saves through a named link, not the iframe the shared downloader uses on iOS', () => {
        const saved: { href: string; download: string }[] = [];
        vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
            saved.push({ href: this.href, download: this.download });
        });
        saveConvertedDownload({ url: 'https://example.com/videos/hd/stream.mp4', filename: 'Clip (4 Mbps).mp4', converted: true });
        expect(saved).toEqual([{ href: 'https://example.com/videos/hd/stream.mp4', download: 'Clip (4 Mbps).mp4' }]);
        expect(document.querySelector('iframe')).toBeNull();
        vi.restoreAllMocks();
    });
});

describe('getVideoDownload()', () => {
    // Behind a reverse proxy at /jellyfin; two versions, one on a Windows server
    const api = new Api('https://example.com/jellyfin', { name: 'test', version: '1' }, { name: 'test', id: 'test' }, 'token');
    const item = {
        Id: 'item',
        MediaSources: [
            { Id: 'uhd', Path: 'D:\\Media\\Clip\\Clip - 2160p.mkv' },
            { Id: 'hd', Path: '/media/Clip/Clip - 1080p.mkv' }
        ]
    };
    const hd = { mediaSourceId: 'hd', userId: 'user' };
    const fourMbps = { bitrate: 4_000_000, name: '4 Mbps' };
    const reply = (data: object) => getPostedPlaybackInfoMock.mockResolvedValue({ data });

    beforeEach(() => {
        getPostedPlaybackInfoMock.mockReset();
    });

    it('converts the chosen version, keeping the server\'s base path', async () => {
        reply({ MediaSources: [{ Id: 'hd', TranscodingUrl: '/videos/hd/stream.mp4?ApiKey=token', TranscodingContainer: 'mp4' }] });
        expect(await getVideoDownload(api, item, hd, fourMbps)).toEqual({
            url: 'https://example.com/jellyfin/videos/hd/stream.mp4?ApiKey=token',
            filename: 'Clip - 1080p (4 Mbps).mp4',
            converted: true
        });
        expect(getPostedPlaybackInfoMock.mock.calls[0][0].playbackInfoDto.MediaSourceId).toBe('hd');
    });

    it('sends the chosen version unchanged for Original, or when it already fits', async () => {
        const original = await getVideoDownload(api, item, hd);
        expect(getPostedPlaybackInfoMock).not.toHaveBeenCalled();
        expect(original.url).toMatch(/^https:\/\/example\.com\/jellyfin\/Items\/hd\/Download\?/);
        expect(original.filename).toBe('Clip - 1080p.mkv');
        expect(original.converted).toBe(false);

        reply({ MediaSources: [{ Id: 'hd', SupportsDirectPlay: true }] });
        expect(await getVideoDownload(api, item, hd, fourMbps)).toEqual(original);

        // No version chosen, as from a library grid
        expect((await getVideoDownload(api, item, { userId: 'user' })).filename).toBe('Clip - 2160p.mkv');
    });

    it('fails rather than sending the original when the server can\'t convert', async () => {
        reply({ ErrorCode: 'NotAllowed', MediaSources: [] });
        await expect(getVideoDownload(api, item, hd, fourMbps)).rejects.toThrow(/NotAllowed/);
        reply({ MediaSources: [{ Id: 'hd' }] });
        await expect(getVideoDownload(api, item, hd, fourMbps)).rejects.toThrow(/No conversion/);
    });
});

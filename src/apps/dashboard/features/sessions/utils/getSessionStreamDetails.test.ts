import type { SessionInfoDto } from '@jellyfin/sdk/lib/generated-client/models/session-info-dto';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('lib/globalize', () => ({
    default: {
        translate: (key: string) => key
    }
}));

import getSessionStreamDetails, { getConnectionInfo, getConnectionLabel } from './getSessionStreamDetails';

const baseSession = (): SessionInfoDto => ({
    Id: 'session',
    RemoteEndPoint: '127.0.0.1',
    NowPlayingItem: {
        Id: 'item',
        Name: 'Rio',
        MediaType: 'Video',
        Container: 'mkv',
        MediaStreams: [
            {
                Type: 'Video',
                Index: 0,
                Codec: 'hevc',
                Width: 3840,
                Height: 1600,
                BitDepth: 10,
                AverageFrameRate: 23.976025,
                BitRate: 5229901,
                VideoRangeType: 'DOVIWithHDR10Plus'
            },
            { Type: 'Audio', Index: 1, Codec: 'ac3', Channels: 6, ChannelLayout: '5.1', BitRate: 448000 },
            { Type: 'Subtitle', Index: 2, Codec: 'subrip', Language: 'eng' }
        ]
    },
    PlayState: {
        AudioStreamIndex: 1,
        SubtitleStreamIndex: 2,
        PlayMethod: 'DirectPlay'
    }
});

describe('getSessionStreamDetails', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('returns direct-play video, audio, metadata and connection details', () => {
        const details = getSessionStreamDetails(baseSession());

        expect(details).toMatchObject({
            method: 'DirectPlaying',
            connection: 'StreamConnectionProxyOrLoopback',
            endpoint: '127.0.0.1',
            video: {
                kind: 'video',
                label: 'Video',
                source: '3840×1600 · HEVC · Dolby Vision / HDR10+',
                mode: 'Copy',
                modeKind: 'copy'
            },
            audio: {
                kind: 'audio',
                label: 'Audio',
                source: 'AC-3 · 5.1',
                mode: 'Copy',
                modeKind: 'copy'
            },
            meta: ['MKV', '10-bit · 23.98 fps · 5.23 Mbps · 448 kbps audio', 'Subtitles · SRT · eng']
        });
        expect(details?.video?.target).toBeUndefined();
        expect(details?.audio?.target).toBeUndefined();
    });

    it('returns hardware transcode output details and selected streams', () => {
        const session = baseSession();
        session.PlayState = { AudioStreamIndex: 1, SubtitleStreamIndex: -1, PlayMethod: 'Transcode' };
        session.TranscodingInfo = {
            Container: 'mp4',
            VideoCodec: 'hevc',
            AudioCodec: 'aac',
            IsVideoDirect: false,
            IsAudioDirect: false,
            Width: 1920,
            Height: 1080,
            Bitrate: 8000000,
            Framerate: 23.976025,
            AudioChannels: 6,
            HardwareAccelerationType: 'nvenc'
        };

        const details = getSessionStreamDetails(session);

        expect(details).toMatchObject({
            method: 'Transcoding',
            video: {
                target: '1920×1080 · HEVC · 8.00 Mbps',
                mode: 'StreamHardware · NVENC',
                modeKind: 'hardware'
            },
            audio: {
                target: 'AAC · 5.1',
                mode: 'StreamSoftware · CPU',
                modeKind: 'software'
            },
            meta: ['MKV → MP4', '10-bit · 23.98 fps · 5.23 Mbps · 448 kbps audio']
        });
    });

    it('distinguishes direct stream and remux playback', () => {
        const directStream = baseSession();
        directStream.PlayState = { AudioStreamIndex: 1, SubtitleStreamIndex: -1, PlayMethod: 'Transcode' };
        directStream.TranscodingInfo = {
            VideoCodec: 'hevc',
            AudioCodec: 'aac',
            IsVideoDirect: true,
            IsAudioDirect: false,
            AudioChannels: 6
        };

        expect(getSessionStreamDetails(directStream)).toMatchObject({
            method: 'DirectStreaming',
            video: { mode: 'Copy', modeKind: 'copy' },
            audio: { target: 'AAC · 5.1', mode: 'StreamSoftware · CPU' }
        });

        const remux = baseSession();
        remux.PlayState = { AudioStreamIndex: 1, SubtitleStreamIndex: -1, PlayMethod: 'Transcode' };
        remux.TranscodingInfo = {
            Container: 'ts',
            VideoCodec: 'hevc',
            AudioCodec: 'ac3',
            IsVideoDirect: true,
            IsAudioDirect: true
        };

        expect(getSessionStreamDetails(remux)).toMatchObject({
            method: 'Remuxing',
            video: { mode: 'Copy', modeKind: 'copy' },
            audio: { mode: 'Copy', modeKind: 'copy' },
            meta: ['MKV → TS', '10-bit · 23.98 fps · 5.23 Mbps · 448 kbps audio']
        });
    });

    it('returns undefined when nothing is playing', () => {
        expect(getSessionStreamDetails({
            Id: 'idle-session',
            PlayState: { PlayMethod: 'DirectPlay' }
        })).toBeUndefined();
    });

    it('labels connection categories and returns the normalized IP address', () => {
        expect(getConnectionLabel('127.0.0.1:8096')).toBe('StreamConnectionProxyOrLoopback');
        expect(getConnectionLabel('::ffff:192.168.10.5:443')).toBe('StreamConnectionLocalNetwork');
        // eslint-disable-next-line sonarjs/no-hardcoded-ip
        expect(getConnectionLabel('10.0.0.5')).toBe('StreamConnectionLocalNetwork');
        expect(getConnectionLabel('203.0.113.8:1234')).toBe('StreamConnectionRemoteNetwork');
        // eslint-disable-next-line sonarjs/no-hardcoded-ip
        expect(getConnectionLabel('fd01::5')).toBe('StreamConnectionLocalNetwork');
        expect(getConnectionLabel('2001:db8::5')).toBe('StreamConnectionRemoteNetwork');
        expect(getConnectionLabel()).toBeUndefined();

        expect(getConnectionInfo('127.0.0.1:8096')).toEqual({
            label: 'StreamConnectionProxyOrLoopback',
            address: '127.0.0.1'
        });
        expect(getConnectionInfo('::ffff:192.168.10.5:443')).toEqual({
            label: 'StreamConnectionLocalNetwork',
            // eslint-disable-next-line sonarjs/no-hardcoded-ip
            address: '192.168.10.5'
        });
        expect(getConnectionInfo('203.0.113.8:1234')).toEqual({
            label: 'StreamConnectionRemoteNetwork',
            address: '203.0.113.8'
        });
        expect(getConnectionInfo('2001:db8::5')).toEqual({
            label: 'StreamConnectionRemoteNetwork',
            address: '2001:db8::5'
        });
        expect(getConnectionInfo()).toBeUndefined();
    });
});

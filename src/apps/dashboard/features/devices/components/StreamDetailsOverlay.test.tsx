import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import StreamDetailsOverlay from './StreamDetailsOverlay';

describe('StreamDetailsOverlay', () => {
    it('renders direct-play tracks and metadata', () => {
        render(
            <StreamDetailsOverlay
                details={{
                    method: 'Direct playing',
                    connection: 'Proxy / loopback',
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
                    meta: [ 'MKV', '10-bit · 23.98 fps · 5.23 Mbps · 448 kbps audio', 'Subtitles · SRT · eng' ]
                }}
            />
        );

        expect(screen.getByText('Direct playing')).toBeVisible();
        expect(screen.getByText('Proxy / loopback · 127.0.0.1')).toBeVisible();
        expect(screen.getByText('3840×1600 · HEVC · Dolby Vision / HDR10+')).toBeVisible();
        expect(screen.getByText('AC-3 · 5.1')).toBeVisible();
        expect(screen.getAllByText('Copy')).toHaveLength(2);
        expect(screen.getByText('MKV · 10-bit · 23.98 fps · 5.23 Mbps · 448 kbps audio · Subtitles · SRT · eng')).toBeVisible();
    });

    it('renders transcode source and target tracks with hardware mode', () => {
        render(
            <StreamDetailsOverlay
                details={{
                    method: 'Transcoding',
                    connection: 'Local network',
                    // eslint-disable-next-line sonarjs/no-hardcoded-ip
                    endpoint: '10.0.33.45',
                    video: {
                        kind: 'video',
                        label: 'Video',
                        source: '3840×1600 · HEVC',
                        target: '1920×1080 · HEVC · 8.00 Mbps',
                        mode: 'HW · NVENC',
                        modeKind: 'hardware'
                    },
                    audio: {
                        kind: 'audio',
                        label: 'Audio',
                        source: 'AC-3 · 5.1',
                        target: 'AAC · 5.1',
                        mode: 'SW · CPU',
                        modeKind: 'software'
                    },
                    meta: [ 'MKV → MP4' ]
                }}
            />
        );

        expect(screen.getByText('Transcoding')).toBeVisible();
        expect(screen.getByText('HW · NVENC')).toBeVisible();
        expect(screen.getByText('SW · CPU')).toBeVisible();
        expect(screen.getByText('1920×1080 · HEVC · 8.00 Mbps')).toBeVisible();
        expect(screen.getByText('AAC · 5.1')).toBeVisible();
        expect(screen.getByText('MKV → MP4')).toBeVisible();
    });
});

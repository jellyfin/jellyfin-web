import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import browser from './browser';
import { canSelectHlsJs, canSelectHlsPlayerType, getHlsPlayerType, HlsPlayerType, isHlsJsPlayerType } from './hlsPlayerType';
import appSettings from './settings/appSettings';

type MutableBrowser = { web0s?: boolean, web0sVersion?: number };

describe('hlsPlayerType', () => {
    const mutableBrowser = browser as unknown as MutableBrowser;
    let savedType: string;

    beforeEach(() => {
        savedType = HlsPlayerType.Auto;
        vi.spyOn(appSettings, 'hlsPlayerType').mockImplementation(() => savedType);
        vi.stubGlobal('MediaSource', function MediaSource() { /* no-op */ });
        mutableBrowser.web0s = true;
        mutableBrowser.web0sVersion = 24;
    });

    afterEach(() => {
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
        mutableBrowser.web0s = false;
        mutableBrowser.web0sVersion = undefined;
    });

    it('should identify the hls.js variants', () => {
        expect(isHlsJsPlayerType(HlsPlayerType.HlsJs)).toBe(true);
        expect(isHlsJsPlayerType(HlsPlayerType.HlsJsPassthrough)).toBe(true);
        expect(isHlsJsPlayerType(HlsPlayerType.Native)).toBe(false);
        expect(isHlsJsPlayerType(HlsPlayerType.Auto)).toBe(false);
    });

    it('should ignore the setting on devices other than webOS', () => {
        mutableBrowser.web0s = false;
        mutableBrowser.web0sVersion = undefined;
        savedType = HlsPlayerType.HlsJs;

        expect(canSelectHlsPlayerType()).toBe(false);
        expect(canSelectHlsJs()).toBe(false);
        expect(getHlsPlayerType()).toBe(HlsPlayerType.Auto);
    });

    it('should return the selected type on webOS', () => {
        expect(getHlsPlayerType()).toBe(HlsPlayerType.Auto);

        for (const type of [HlsPlayerType.Native, HlsPlayerType.HlsJs, HlsPlayerType.HlsJsPassthrough]) {
            savedType = type;
            expect(getHlsPlayerType()).toBe(type);
        }
    });

    it('should fall back to auto for unknown values', () => {
        savedType = 'shaka';
        expect(getHlsPlayerType()).toBe(HlsPlayerType.Auto);
    });

    it('should not allow hls.js on webOS older than 4', () => {
        mutableBrowser.web0sVersion = 3;
        savedType = HlsPlayerType.HlsJs;

        expect(canSelectHlsJs()).toBe(false);
        expect(getHlsPlayerType()).toBe(HlsPlayerType.Auto);

        // Nothing to choose from without hls.js
        savedType = HlsPlayerType.Native;
        expect(getHlsPlayerType()).toBe(HlsPlayerType.Auto);
    });

    it('should not allow hls.js without Media Source Extensions', () => {
        vi.stubGlobal('MediaSource', undefined);
        savedType = HlsPlayerType.HlsJsPassthrough;

        expect(canSelectHlsJs()).toBe(false);
        expect(getHlsPlayerType()).toBe(HlsPlayerType.Auto);
    });

    it('should allow hls.js when the webOS version is unknown', () => {
        mutableBrowser.web0sVersion = undefined;
        savedType = HlsPlayerType.HlsJs;

        expect(canSelectHlsJs()).toBe(true);
        expect(getHlsPlayerType()).toBe(HlsPlayerType.HlsJs);
    });
});

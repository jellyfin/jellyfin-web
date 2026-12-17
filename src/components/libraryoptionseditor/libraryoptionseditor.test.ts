/// <reference types="vite/client" />

import { describe, expect, it, vi } from 'vitest';

import { getLibraryOptions, setContentType, setLibraryOptions } from './libraryoptionseditor';
import template from './libraryoptionseditor.template.html?raw';

const getLibraryOptionsInfo = vi.hoisted(() => vi.fn());

vi.mock('@jellyfin/sdk/lib/utils/api/library-api', () => ({
    getLibraryApi: () => ({ getLibraryOptionsInfo })
}));
vi.mock('lib/jellyfin-apiclient', () => ({ ServerConnections: { getApi: vi.fn() } }));
vi.mock('../../lib/globalize', () => ({ default: { translate: vi.fn() } }));
vi.mock('../../elements/emby-checkbox/emby-checkbox', () => ({}));
vi.mock('../../elements/emby-select/emby-select', () => ({}));
vi.mock('../../elements/emby-input/emby-input', () => ({}));
vi.mock('../../elements/emby-textarea/emby-textarea', () => ({}));

async function createEditor(supported: boolean) {
    getLibraryOptionsInfo.mockResolvedValueOnce({
        data: {
            MetadataSavers: [],
            MetadataReaders: [],
            SubtitleFetchers: [],
            LyricFetchers: [],
            MediaSegmentProviders: [],
            TypeOptions: [],
            ...(supported ? { SupportsChapterImageHardwareAcceleration: true } : {})
        }
    });

    const parent = document.createElement('div');
    parent.innerHTML = template;
    await setContentType(parent, 'movies');
    const field = parent.querySelector('.fldChapterImageHardwareAcceleration');
    const checkbox = parent.querySelector<HTMLInputElement>('.chkChapterImageHardwareAcceleration')!;
    return { parent, field, checkbox };
}

describe('chapter image hardware acceleration', () => {
    it('saves an independent opt-in for the first library and can disable it on edit', async () => {
        const { parent, field, checkbox } = await createEditor(true);
        expect(field).not.toHaveClass('hide');
        expect(checkbox).not.toBeChecked();
        checkbox.checked = true;
        const options = getLibraryOptions(parent);
        expect(options).toMatchObject({
            EnableChapterImageHardwareAcceleration: true,
            EnableChapterImageExtraction: false
        });

        const edit = await createEditor(true);
        setLibraryOptions(edit.parent, options);
        expect(edit.checkbox).toBeChecked();
        edit.checkbox.checked = false;
        expect(getLibraryOptions(edit.parent)).toHaveProperty('EnableChapterImageHardwareAcceleration', false);
    });

    it('hides and omits the option on create and edit for an older server', async () => {
        const { parent, field, checkbox } = await createEditor(false);
        expect(field).toHaveClass('hide');
        checkbox.checked = true;
        const options = getLibraryOptions(parent);
        expect(options).not.toHaveProperty('EnableChapterImageHardwareAcceleration');

        setLibraryOptions(parent, options);
        expect(field).toHaveClass('hide');
        expect(getLibraryOptions(parent)).not.toHaveProperty('EnableChapterImageHardwareAcceleration');
    });
});

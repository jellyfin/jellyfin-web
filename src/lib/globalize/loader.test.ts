import { describe, expect, it, vi } from 'vitest';

import { getTranslationFile, LOCALES } from 'constants/locales';

import globalize from './index';
import { loadCoreDictionary } from './loader';

vi.mock('./index', () => ({
    default: {
        defaultModule: vi.fn(),
        loadStrings: vi.fn(() => Promise.resolve())
    }
}));

describe('Lib: globalize/loader', () => {
    describe('Function: loadCoreDictionary', () => {
        it('Should register the translation file of every locale', async () => {
            await loadCoreDictionary();

            expect(globalize.defaultModule).toHaveBeenCalledWith('core');
            expect(globalize.loadStrings).toHaveBeenCalledWith({
                name: 'core',
                translations: LOCALES.map(locale => ({
                    lang: locale.code,
                    path: `${getTranslationFile(locale)}.json`
                }))
            });
        });
    });
});

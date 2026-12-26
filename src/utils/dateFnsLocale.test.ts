import { beforeEach, describe, expect, it, vi } from 'vitest';

type DateFnsLocaleModule = typeof import('./dateFnsLocale');

describe('Utils: dateFnsLocale', () => {
    // The current locale is module state, so load a fresh module for every test
    let dateFnsLocale: DateFnsLocaleModule;

    beforeEach(async () => {
        vi.resetModules();
        dateFnsLocale = await import('./dateFnsLocale');
    });

    describe('Function: fetchLocale', () => {
        it('Should reject a locale that has no importer', async () => {
            await expect(dateFnsLocale.fetchLocale('xx-XX')).rejects.toThrow('Unsupported date-fns locale: xx-XX');
        });
    });

    describe('Function: getLocale', () => {
        it('Should return "en-US" by default', () => {
            const { code } = dateFnsLocale.getLocale();
            expect(code).toEqual('en-US');
        });
    });

    describe('Function: getLocaleWithSuffix', () => {
        it('Should return "en-US" by default with addSuffix to true', () => {
            const { addSuffix, locale } = dateFnsLocale.getLocaleWithSuffix();

            expect(addSuffix).toEqual(true);
            expect(locale.code).toEqual('en-US');
        });
    });

    describe('Function: normalizeLocale', () => {
        it.each([
            [ 'pt-br', 'pt-BR' ],
            [ 'pt_BR', 'pt-BR' ],
            [ 'pt', 'pt' ],
            [ 'pt-pt', 'pt' ],
            [ 'es', 'es' ],
            [ 'es-mx', 'es' ],
            [ 'es_DO', 'es' ],
            [ 'es-419', 'es' ],
            [ 'fa', 'fa-IR' ],
            [ 'bn_BD', 'bn' ],
            [ 'is-is', 'is' ],
            [ 'gsw', 'de' ],
            [ 'sq', 'sq' ],
            [ 'sr', 'sr' ],
            // Not offered as a date/time locale, but still mapped for the display language
            [ 'eu', 'eu' ]
        ])('Should resolve locale "%s" to the date-fns locale "%s"', (input, expected) => {
            expect(dateFnsLocale.normalizeLocale(input)).toEqual(expected);
        });

        it.each([
            // Base language of a single regional locale
            [ 'bn', 'bn' ],
            [ 'is', 'is' ],
            [ 'be', 'be' ],
            // Unknown region of a known language
            [ 'de-at', 'de' ],
            [ 'ar-sa', 'ar' ]
        ])('Should resolve browser language "%s" to the date-fns locale "%s"', (input, expected) => {
            expect(dateFnsLocale.normalizeLocale(input)).toEqual(expected);
        });

        it.each([
            // Ambiguous base languages
            'en',
            'zh',
            // Locales without a date-fns locale
            'fil',
            'ml',
            'ur_PK',
            'unknown'
        ])('Should fall back to "en-US" for "%s"', input => {
            expect(dateFnsLocale.normalizeLocale(input)).toEqual('en-US');
        });
    });

    describe('Function: updateLocale', () => {
        it('Should keep the most recently requested locale when an older request finishes last', async () => {
            // "en-US" resolves immediately, while "de" has to load its chunk first
            const older = dateFnsLocale.updateLocale('de');
            const newer = dateFnsLocale.updateLocale('en-US');
            await Promise.all([ older, newer ]);

            expect(dateFnsLocale.getLocale().code).toEqual('en-US');
            expect(dateFnsLocale.getLocaleWithSuffix().locale.code).toEqual('en-US');
        });

        it('Should import "fr-ca" locale', async () => {
            const expectedCode = 'fr-CA';

            await dateFnsLocale.updateLocale('fr-ca');
            const { code } = dateFnsLocale.getLocale();
            const { locale: localeWithSuffix } =
                dateFnsLocale.getLocaleWithSuffix();

            expect(code).toEqual(expectedCode);
            expect(localeWithSuffix.code).toEqual(expectedCode);
        });

        it('Should import "fr" locale', async () => {
            const expectedCode = 'fr';

            await dateFnsLocale.updateLocale('fr-fr');
            const { code } = dateFnsLocale.getLocale();
            const { locale: localeWithSuffix } =
                dateFnsLocale.getLocaleWithSuffix();

            expect(code).toEqual(expectedCode);
            expect(localeWithSuffix.code).toEqual(expectedCode);
        });

        it('Should import "en-US" locale if given locale is not found', async () => {
            const expectedCode = 'en-US';

            // Switch away from the default first, so the fallback is observable
            await dateFnsLocale.updateLocale('fr');
            await dateFnsLocale.updateLocale('unknown-unknown');
            const { code } = dateFnsLocale.getLocale();
            const { locale: localeWithSuffix } =
                dateFnsLocale.getLocaleWithSuffix();

            expect(code).toEqual(expectedCode);
            expect(localeWithSuffix.code).toEqual(expectedCode);
        });
    });
});

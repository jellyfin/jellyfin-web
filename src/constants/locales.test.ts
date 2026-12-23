import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { fetchLocale } from 'utils/dateFnsLocale';

import {
    DATE_TIME_LOCALES,
    getDateFnsLocaleId,
    getTranslationFile,
    LOCALES,
    normalizeLocaleCode
} from './locales';

// Read the directory instead of checking paths, so the comparison is
// case-sensitive even on case-insensitive file systems
const translationFiles = new Set(
    readdirSync(resolve(__dirname, '../strings'))
        .filter(file => file.endsWith('.json'))
        .map(file => file.slice(0, -'.json'.length))
);

/**
 * Translation files in `src/strings` that are deliberately not offered,
 * mostly languages with very few translated strings on Weblate.
 * Offering one means adding it to `LOCALES` and removing it here.
 */
const UNOFFERED_TRANSLATION_FILES = [
    'ab', 'ar_SA', 'as', 'az', 'bn', 'br', 'bs', 'ch', 'ckb', 'dv', 'en_US', 'fo', 'ga',
    'gu', 'he_IL', 'ht', 'hy', 'jbo', 'ka', 'kab', 'km', 'kn', 'kw', 'ky', 'lb', 'mg',
    'mi', 'mn', 'mt', 'my', 'nds', 'oc', 'si', 'so', 'sw', 'ug', 'uz', 'zu'
];

const translationCases = LOCALES.map(locale => ({ code: locale.code, file: getTranslationFile(locale) }));

const dateFnsCases = LOCALES
    .map(locale => ({ code: locale.code, id: getDateFnsLocaleId(locale) }))
    .filter((entry): entry is { code: string, id: string } => entry.id !== null);

describe('Constants: locales', () => {
    describe('Constant: LOCALES', () => {
        it.each(translationCases)('$code should load $file.json', ({ file }) => {
            expect(translationFiles).toContain(file);
        });

        it('should offer every translation file not explicitly excluded', () => {
            const offered = new Set(translationCases.map(({ file }) => file));
            const unoffered = [ ...translationFiles ].filter(file => !offered.has(file));

            expect(new Set(unoffered)).toEqual(new Set(UNOFFERED_TRANSLATION_FILES));
        });

        it.each(dateFnsCases)('$code should load the date-fns locale "$id"', async ({ id }) => {
            const locale = await fetchLocale(id);
            expect(locale.code).toEqual(id);
        });

        it('should not set `file` or `dateFns` to the default value', () => {
            const redundant = LOCALES.filter(({ code, file, dateFns }) => file === code || dateFns === code);
            expect(redundant).toEqual([]);
        });

        it('should not contain duplicate codes', () => {
            const codes = LOCALES.map(({ code }) => normalizeLocaleCode(code));
            expect(new Set(codes).size).toEqual(codes.length);
        });

        it('should be sorted by code', () => {
            const codes = LOCALES.map(({ code }) => normalizeLocaleCode(code));
            const isSorted = codes.every((code, i) => i === 0 || codes[i - 1] < code);
            expect(isSorted).toBe(true);
        });
    });

    describe('Constant: DATE_TIME_LOCALES', () => {
        it('should contain every locale except Euskara', () => {
            expect(DATE_TIME_LOCALES).toEqual(LOCALES.filter(({ code }) => code !== 'eu'));
        });
    });

    describe('Function: normalizeLocaleCode', () => {
        it.each([
            [ 'pt-BR', 'pt-br' ],
            [ 'pt_BR', 'pt-br' ],
            [ 'es_419', 'es-419' ],
            [ 'zh_Hant_TW', 'zh-hant-tw' ],
            [ 'gsw', 'gsw' ],
            [ '', '' ]
        ])('should normalize "%s" to "%s"', (input, expected) => {
            expect(normalizeLocaleCode(input)).toEqual(expected);
        });
    });
});

import { describe, expect, it, vi } from 'vitest';

import { DATE_TIME_LOCALES, LOCALES } from 'constants/locales';

import { DATE_LOCALE_OPTIONS, LANGUAGE_OPTIONS } from './locales';

vi.mock('lib/globalize', () => ({
    default: {
        translate: (key: string) => `translated:${key}`
    }
}));

const AUTO_OPTION = { value: 'auto', label: 'translated:Auto' };

describe('Modern preferences: locale options', () => {
    it('Should offer "auto" and every locale as a language', () => {
        expect(LANGUAGE_OPTIONS).toEqual([
            AUTO_OPTION,
            ...LOCALES.map(({ code, name }) => ({ value: code, label: name }))
        ]);
    });

    it('Should offer "auto" and every date/time locale as a date/time locale', () => {
        expect(DATE_LOCALE_OPTIONS).toEqual([
            AUTO_OPTION,
            ...DATE_TIME_LOCALES.map(({ code, name }) => ({ value: code, label: name }))
        ]);
    });
});

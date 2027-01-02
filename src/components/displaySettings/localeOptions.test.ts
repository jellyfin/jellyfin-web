import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { LOCALES } from 'constants/locales';

import { appendLocaleOptions } from './localeOptions';

const createSelect = () => {
    const select = document.createElement('select');
    select.innerHTML = '<option value="">Auto</option>';
    return select;
};

describe('Display settings: locale options', () => {
    describe('Function: appendLocaleOptions', () => {
        it('Should append an option for every locale after the existing ones', () => {
            const select = createSelect();

            appendLocaleOptions(select, LOCALES);

            const options = [ ...select.options ].map(({ value, text }) => ({ value, text }));
            expect(options).toEqual([
                { value: '', text: 'Auto' },
                ...LOCALES.map(({ code, name }) => ({ value: code, text: name }))
            ]);
        });

        it('Should escape locale codes and names', () => {
            const select = createSelect();

            appendLocaleOptions(select, [ { code: 'x"y', name: '<b>A & B</b>' } ]);

            expect(select.options).toHaveLength(2);
            expect(select.options[1].value).toEqual('x"y');
            expect(select.options[1].text).toEqual('<b>A & B</b>');
        });
    });

    describe('Template', () => {
        // displaySettings.js fills these pickers by selector when the template is embedded
        const template = document.createElement('div');
        template.innerHTML = readFileSync(resolve(__dirname, 'displaySettings.template.html'), 'utf8');

        it.each([ '#selectLanguage', '.selectDateTimeLocale' ])('Should contain the "%s" picker with only the "auto" option', selector => {
            const select = template.querySelector<HTMLSelectElement>(selector);

            expect(select).toBeInstanceOf(HTMLSelectElement);
            expect([ ...select!.options ].map(({ value }) => value)).toEqual([ '' ]);
        });
    });
});

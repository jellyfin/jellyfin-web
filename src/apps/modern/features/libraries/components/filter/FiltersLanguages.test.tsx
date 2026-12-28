import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { getDefaultLibraryViewSettings } from 'apps/modern/features/libraries/utils/settings';
import { LibraryTab } from 'types/libraryTab';

import FiltersLanguages from './FiltersLanguages';

const options = [
    { Name: 'English (en)', Value: 'en' },
    { Name: 'English (eng)', Value: 'eng' },
    { Name: 'Spanish (spa)', Value: 'spa' }
];

describe('Language filters', () => {
    it('keeps regional variants and non-standard tags separate', () => {
        const variants = [
            { Name: 'Portuguese (pt-BR)', Value: 'pt-BR' },
            { Name: 'Portuguese (pt-PT)', Value: 'pt-PT' },
            { Name: 'Custom', Value: 'custom_tag' }
        ];
        render(
            <FiltersLanguages
                filter='AudioLanguages'
                options={variants}
                libraryViewSettings={getDefaultLibraryViewSettings(LibraryTab.Movies)}
                setLibraryViewSettings={vi.fn()}
            />
        );

        expect(screen.getAllByRole('checkbox')).toHaveLength(3);
    });

    it.each([ 'AudioLanguages', 'SubtitleLanguages' ] as const)('toggles all equivalent codes in %s together', async (filter) => {
        const user = userEvent.setup();
        const settings = {
            ...getDefaultLibraryViewSettings(LibraryTab.Movies),
            StartIndex: 100,
            Filters: { [filter]: [ 'spa' ] }
        };
        const setSettings = vi.fn();
        const props = { filter, options, setLibraryViewSettings: setSettings };
        const { rerender } = render(<FiltersLanguages {...props} libraryViewSettings={settings} />);

        expect(screen.getAllByRole('checkbox')).toHaveLength(2);
        const english = screen.getByRole('checkbox', { name: 'English' });
        await user.click(english);
        const selected = setSettings.mock.calls[0][0](settings);
        expect(selected.StartIndex).toBe(0);
        expect(selected.Filters[filter]).toEqual([ 'spa', 'en', 'eng' ]);

        rerender(<FiltersLanguages {...props} libraryViewSettings={selected} />);
        expect(english).toBeChecked();
        await user.click(english);
        expect(setSettings.mock.calls[1][0](selected).Filters[filter]).toEqual([ 'spa' ]);
    });
});

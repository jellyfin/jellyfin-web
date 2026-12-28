import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormGroup from '@mui/material/FormGroup';
import React, { type FC } from 'react';
import type { LibraryViewSettings } from 'types/library';

interface FiltersLanguagesProps {
    filter: 'AudioLanguages' | 'SubtitleLanguages';
    options: { Name?: string | null, Value?: string | null }[];
    libraryViewSettings: LibraryViewSettings;
    setLibraryViewSettings: React.Dispatch<React.SetStateAction<LibraryViewSettings>>;
}

function languageKey(code: string) {
    try {
        return Intl.getCanonicalLocales(code)[0];
    } catch {
        // Media files can contain non-standard language tags.
        return code;
    }
}

function groupLanguages(options: FiltersLanguagesProps['options']) {
    const groups = new Map<string, { label: string, codes: string[] }>();
    for (const option of options) {
        if (option?.Value == null) continue;

        const code = option.Value;
        const key = languageKey(code);
        const group = groups.get(key);
        if (group) {
            group.codes.push(code);
        } else {
            groups.set(key, { label: option.Name ?? code, codes: [ code ] });
        }
    }
    return groups;
}

const FiltersLanguages: FC<FiltersLanguagesProps> = ({ filter, options, libraryViewSettings, setLibraryViewSettings }) => {
    const selected = libraryViewSettings.Filters?.[filter] ?? [];

    const toggleLanguage = (codes: string[], checked: boolean) => {
        setLibraryViewSettings(prev => {
            const remaining = (prev.Filters?.[filter] ?? []).filter(code => !codes.includes(code));
            const updated = checked ? [ ...remaining, ...codes ] : remaining;
            return {
                ...prev,
                StartIndex: 0,
                Filters: { ...prev.Filters, [filter]: updated.length ? updated : undefined }
            };
        });
    };

    return (
        <FormGroup>
            {Array.from(groupLanguages(options), ([ key, { label, codes } ]) => {
                const selectedCount = codes.filter(code => selected.includes(code)).length;
                const suffix = ` (${codes[0]})`;
                return (
                    <FormControlLabel
                        key={key}
                        label={codes.length > 1 && label.endsWith(suffix) ? label.slice(0, -suffix.length) : label}
                        control={
                            <Checkbox
                                checked={selectedCount === codes.length}
                                indeterminate={selectedCount > 0 && selectedCount < codes.length}
                                onChange={(_, checked) => toggleLanguage(codes, checked)}
                            />
                        }
                    />
                );
            })}
        </FormGroup>
    );
};

export default FiltersLanguages;

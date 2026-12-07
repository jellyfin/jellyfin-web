import { DayOfWeek } from '@jellyfin/sdk/lib/generated-client/models/day-of-week';
import { SeriesStatus } from '@jellyfin/sdk/lib/generated-client/models/series-status';
import type { Locale } from 'date-fns';
import de from 'date-fns/locale/de';
import enAU from 'date-fns/locale/en-AU';
import enUS from 'date-fns/locale/en-US';
import faIR from 'date-fns/locale/fa-IR';
import fi from 'date-fns/locale/fi';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import strings from 'strings/en-us.json';
import { updateLocale } from './dateFnsLocale';
import { AIR_TIME_KEYS, getSeriesAirTimeText, localizeAirTime, localizeDayOfWeek } from './seriesAirTime';

const STRINGS: Record<string, string> = strings;

const mocks = vi.hoisted(() => ({ uiLocale: 'en-us' as string | undefined }));

// Mirrors lib/globalize translate(): replaces {n} with each argument's toLocaleString()
// and returns the key itself when it is missing from the dictionary
vi.mock('lib/globalize', () => ({
    default: {
        getCurrentLocale: () => mocks.uiLocale,
        translate: (key: string, ...args: string[]) =>
            args.reduce(
                (val, arg, i) => val.split(`{${i}}`).join(arg.toLocaleString()),
                STRINGS[key] ?? key
            )
    }
}));

/** A fake Intl.ListFormat that records its arguments and joins with " & ". */
class FakeListFormat {
    static readonly calls: { locale: string | undefined, options: object }[] = [];

    constructor(locale: string | undefined, options: object) {
        FakeListFormat.calls.push({ locale, options });
    }

    format(list: string[]) {
        return list.join(' & ');
    }
}

/** Replaces Intl.ListFormat, keeping the other Intl members. */
function stubListFormat(ListFormat: unknown) {
    vi.stubGlobal('Intl', Object.assign(Object.create(Intl), { ListFormat }));
}

/** Formats a list with the real Intl.ListFormat (not typed in the ES2015 lib). */
function formatListWithIntl(locale: string | undefined, list: string[]): string {
    const { ListFormat } = Intl as unknown as {
        ListFormat: new (locale?: string, options?: object) => { format: (list: string[]) => string }
    };
    return new ListFormat(locale, { style: 'long', type: 'conjunction' }).format(list);
}

const ALL_DAYS_EN = [ 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday' ];

describe('Utils: seriesAirTime', () => {
    beforeEach(() => {
        FakeListFormat.calls.length = 0;
        stubListFormat(FakeListFormat);
    });

    afterEach(() => {
        mocks.uiLocale = 'en-us';
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    describe('Constant: AIR_TIME_KEYS', () => {
        it('Should only reference keys that exist in en-us.json', () => {
            const keys = Object.values(AIR_TIME_KEYS).flatMap(group => Object.values(group));
            expect(keys).toHaveLength(10);
            for (const key of keys) {
                expect(STRINGS, key).toHaveProperty(key);
            }
        });
    });

    describe('Function: localizeAirTime', () => {
        it.each([
            [ '20:00', '8:00 PM' ],
            [ '0:00', '12:00 AM' ],
            [ '00:30', '12:30 AM' ],
            [ '20:00:00', '8:00 PM' ],
            [ '8:00 PM', '8:00 PM' ],
            [ '12:00 PM', '12:00 PM' ],
            [ '12:30 AM', '12:30 AM' ],
            [ '8:00PM', '8:00 PM' ], // h:mma
            [ '8 pm', '8:00 PM' ], // h a
            [ '8PM', '8:00 PM' ], // ha
            // The "a" token also accepts the dotted "a.m."/"p.m." forms
            [ '9:30 p.m.', '9:30 PM' ],
            [ ' 9:30 ', '9:30 AM' ]
        ])('Should localize "%s" as "%s" in en-US', (input, expected) => {
            expect(localizeAirTime(input, enUS)).toBe(expected);
        });

        it.each([
            [ de, '20:00' ],
            [ enAU, '8:00 PM' ]
        ])('Should use the locale time format (%#)', (locale, expected) => {
            expect(localizeAirTime('8:00 PM', locale)).toBe(expected);
        });

        it.each([ 'Primetime', '8 PM EST', '8', '2000', '24:00', '25:00', '8:60', '' ])(
            'Should return unparseable value "%s" unchanged',
            input => {
                expect(localizeAirTime(input, enUS)).toBe(input);
            }
        );
    });

    describe('Function: localizeDayOfWeek', () => {
        it('Should localize every day of the week', () => {
            expect(Object.values(DayOfWeek).map(day => localizeDayOfWeek(day, enUS)))
                .toEqual(ALL_DAYS_EN);
        });

        it('Should localize weekday names in other languages', () => {
            expect(localizeDayOfWeek(DayOfWeek.Sunday, de)).toBe('Sonntag');
            expect(localizeDayOfWeek(DayOfWeek.Saturday, de)).toBe('Samstag');
        });

        it('Should use the in-sentence (formatting) form', () => {
            // Finnish inflects weekdays inside a sentence ("on Wednesday"); the standalone
            // form would be "keskiviikko". Relies on date-fns 2.x Finnish locale data.
            expect(localizeDayOfWeek(DayOfWeek.Wednesday, fi)).toBe('keskiviikkona');
        });

        it.each([ 'Pacific/Auckland', 'America/Los_Angeles' ])(
            'Should not depend on the time zone (%s)',
            timeZone => {
                const previousTimeZone = process.env.TZ;
                process.env.TZ = timeZone;
                try {
                    expect(Object.values(DayOfWeek).map(day => localizeDayOfWeek(day, enUS)))
                        .toEqual(ALL_DAYS_EN);
                } finally {
                    process.env.TZ = previousTimeZone;
                }
            }
        );

        it('Should throw for an invalid day', () => {
            expect(() => localizeDayOfWeek('Someday' as DayOfWeek, enUS))
                .toThrow(new RangeError('Invalid day of week: Someday'));
        });
    });

    describe('Function: getSeriesAirTimeText', () => {
        it('Should return an empty string without schedule data', () => {
            expect(getSeriesAirTimeText({}, enUS)).toBe('');
            expect(getSeriesAirTimeText({ AirDays: null, AirTime: null }, enUS)).toBe('');
            expect(getSeriesAirTimeText({ AirDays: [], AirTime: ' ' }, enUS)).toBe('');
            expect(getSeriesAirTimeText({ AirDays: [ 'Someday' ] }, enUS)).toBe('');
            expect(getSeriesAirTimeText({ Status: SeriesStatus.Ended }, enUS)).toBe('');
        });

        it('Should use "daily" when airing every day', () => {
            expect(getSeriesAirTimeText({
                AirDays: Object.values(DayOfWeek),
                AirTime: '20:00'
            }, enUS)).toBe('Airs daily at 8:00 PM');
            expect(getSeriesAirTimeText({
                AirDays: Object.values(DayOfWeek),
                Status: SeriesStatus.Ended
            }, enUS)).toBe('Aired daily');
        });

        it('Should count seven distinct days in any case as daily', () => {
            expect(getSeriesAirTimeText({
                AirDays: ALL_DAYS_EN.map(day => day.toLowerCase())
            }, enUS)).toBe('Airs daily');
        });

        it('Should not count duplicate or invalid days towards daily', () => {
            expect(getSeriesAirTimeText({
                AirDays: Array<string>(7).fill(DayOfWeek.Monday)
            }, enUS)).toBe('Airs on Monday');
            expect(getSeriesAirTimeText({
                AirDays: [ ...ALL_DAYS_EN.slice(0, 6), 'Someday' ]
            }, enUS)).toBe('Airs on Sunday & Monday & Tuesday & Wednesday & Thursday & Friday');
        });

        it('Should use present tense for continuing series', () => {
            expect(getSeriesAirTimeText({
                AirDays: [ DayOfWeek.Friday ],
                AirTime: '20:00',
                Status: SeriesStatus.Continuing
            }, enUS)).toBe('Airs on Friday at 8:00 PM');
        });

        it('Should use past tense for ended series', () => {
            expect(getSeriesAirTimeText({
                AirDays: [ DayOfWeek.Friday ],
                Status: SeriesStatus.Ended
            }, enUS)).toBe('Aired on Friday');
            expect(getSeriesAirTimeText({
                AirDays: [ DayOfWeek.Friday ],
                AirTime: '20:00',
                Status: SeriesStatus.Ended
            }, enUS)).toBe('Aired on Friday at 8:00 PM');
            expect(getSeriesAirTimeText({
                AirTime: '20:00',
                Status: SeriesStatus.Ended
            }, enUS)).toBe('Aired at 8:00 PM');
        });

        it('Should show an unparseable air time as-is', () => {
            expect(getSeriesAirTimeText({
                AirDays: [ DayOfWeek.Monday ],
                AirTime: 'Primetime'
            }, enUS)).toBe('Airs on Monday at Primetime');
        });

        it('Should handle an air time without days', () => {
            expect(getSeriesAirTimeText({ AirTime: '20:00' }, de)).toBe('Airs at 20:00');
        });

        describe('Day order', () => {
            it('Should sort days, ignoring case and duplicates', () => {
                expect(getSeriesAirTimeText({
                    AirDays: [ DayOfWeek.Friday, 'wednesday', DayOfWeek.Monday, DayOfWeek.Monday ],
                    AirTime: '9:00 PM'
                }, enUS)).toBe('Airs on Monday & Wednesday & Friday at 9:00 PM');
            });

            it.each<[ string, Locale, string ]>([
                [ 'Sunday (en-US)', enUS, 'Airs on Sunday & Saturday' ],
                [ 'Monday (de)', de, 'Airs on Samstag & Sonntag' ],
                [ 'Saturday (fa-IR)', faIR, `Airs on ${localizeDayOfWeek(DayOfWeek.Saturday, faIR)} & ${localizeDayOfWeek(DayOfWeek.Sunday, faIR)}` ]
            ])('Should start the week on the locale\'s first day: %s', (_, locale, expected) => {
                expect(getSeriesAirTimeText({
                    AirDays: [ DayOfWeek.Saturday, DayOfWeek.Sunday ]
                }, locale)).toBe(expected);
            });

            it('Should start the week on Sunday when the locale has no week start', () => {
                const locale: Locale = { ...de, options: undefined };
                expect(getSeriesAirTimeText({
                    AirDays: [ DayOfWeek.Monday, DayOfWeek.Sunday ]
                }, locale)).toBe('Airs on Sonntag & Montag');
            });
        });

        describe('List formatting', () => {
            it('Should format the list in the UI language as a long conjunction', () => {
                mocks.uiLocale = 'de';
                getSeriesAirTimeText({ AirDays: [ DayOfWeek.Monday, DayOfWeek.Tuesday ] }, enUS);

                expect(FakeListFormat.calls).toEqual([
                    { locale: 'de', options: { style: 'long', type: 'conjunction' } }
                ]);
            });

            it('Should fall back to a comma-separated list without Intl.ListFormat', () => {
                stubListFormat(undefined);
                expect(getSeriesAirTimeText({
                    AirDays: [ DayOfWeek.Monday, DayOfWeek.Tuesday ]
                }, enUS)).toBe('Airs on Monday, Tuesday');
            });

            it('Should fall back to a comma-separated list for an invalid UI language', () => {
                vi.unstubAllGlobals();
                mocks.uiLocale = 'xx_invalid';
                expect(getSeriesAirTimeText({
                    AirDays: [ DayOfWeek.Monday, DayOfWeek.Tuesday ]
                }, enUS)).toBe('Airs on Monday, Tuesday');
            });

            it('Should use the default language when the UI language is not set', () => {
                vi.unstubAllGlobals();
                mocks.uiLocale = undefined;
                const expected = formatListWithIntl(undefined, [ 'Monday', 'Tuesday' ]);
                expect(getSeriesAirTimeText({
                    AirDays: [ DayOfWeek.Monday, DayOfWeek.Tuesday ]
                }, enUS)).toBe(`Airs on ${expected}`);
            });

            it('Should join with the real Intl.ListFormat (smoke test)', () => {
                vi.unstubAllGlobals();
                const expected = formatListWithIntl('en-us', [ 'Monday', 'Wednesday', 'Friday' ]);
                expect(getSeriesAirTimeText({
                    AirDays: [ DayOfWeek.Monday, DayOfWeek.Wednesday, DayOfWeek.Friday ]
                }, enUS)).toBe(`Airs on ${expected}`);
            });
        });

        it('Should use the active date-fns locale by default', async () => {
            vi.spyOn(console, 'debug').mockImplementation(() => undefined);
            try {
                await updateLocale('de');
                expect(getSeriesAirTimeText({
                    AirDays: [ DayOfWeek.Sunday, DayOfWeek.Monday ],
                    AirTime: '8:00 PM'
                })).toBe('Airs on Montag & Sonntag at 20:00');
            } finally {
                await updateLocale('en-us');
            }
        });
    });
});

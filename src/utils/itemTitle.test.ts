import { describe, expect, it, vi } from 'vitest';

import strings from 'strings/en-us.json';

import { getItemTitle, getItemTypeTitle } from './itemTitle';

vi.mock('lib/globalize', () => ({
    default: { translate: (key: keyof typeof strings) => strings[key] }
}));

describe('getItemTypeTitle', () => {
    it.each([
        [ 'Audio', 'Song' ],
        [ 'AudioBook', 'Audiobook' ],
        [ 'Book', 'Book' ],
        [ 'BoxSet', 'Collection' ],
        [ 'CollectionFolder', 'Library' ],
        [ 'Episode', 'Series' ],
        [ 'Folder', 'Folder' ],
        [ 'Genre', 'Genre' ],
        [ 'Movie', 'Movie' ],
        [ 'MusicAlbum', 'Album' ],
        [ 'MusicArtist', 'Artist' ],
        [ 'MusicVideo', 'Music Video' ],
        [ 'Person', 'Person' ],
        [ 'Photo', 'Photo' ],
        [ 'Playlist', 'Playlist' ],
        [ 'Program', 'Live TV' ],
        [ 'Series', 'Series' ],
        [ 'Studio', 'Studio' ],
        [ 'Trailer', 'Trailer' ],
        [ 'Video', 'Video' ],
        [ 'Unknown', '' ]
    ])('Should return the name of %s', (Type, title) => {
        expect(getItemTypeTitle({ Type })).toBe(title);
    });

    it('Should be empty without an item', () => {
        expect(getItemTypeTitle(null)).toBe('');
    });
});

describe('getItemTitle', () => {
    it('Should only use the display name for items without a show', () => {
        expect(getItemTitle({ Type: 'Movie', Name: 'Alien' }, 'Alien')).toBe('Alien');
    });

    it('Should include the name of the show', () => {
        expect(getItemTitle({ Type: 'Episode', Name: 'Pilot', SeriesName: 'Lost' }, 'S1:E1 - Pilot'))
            .toBe('Lost - S1:E1 - Pilot');
        expect(getItemTitle({ Type: 'Program', Name: 'Lost', EpisodeTitle: 'Pilot' }, 'Pilot')).toBe('Lost - Pilot');
        expect(getItemTitle({ Type: 'Program', Name: 'Lost', IsSeries: true }, '')).toBe('Lost');
    });
});

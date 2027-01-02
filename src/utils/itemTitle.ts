import globalize from 'lib/globalize';

/** Translation keys for the names of item types. */
const ITEM_TYPE_KEYS: Record<string, string> = {
    Audio: 'Song',
    AudioBook: 'AudioBook',
    Book: 'Book',
    BoxSet: 'LabelCollection',
    CollectionFolder: 'Library',
    // The titles of episodes and seasons already include their number or name
    Episode: 'Series',
    Folder: 'LabelFolder',
    Genre: 'Genre',
    Movie: 'Movie',
    MusicAlbum: 'Album',
    MusicArtist: 'Artist',
    MusicGenre: 'Genre',
    MusicVideo: 'MusicVideo',
    Person: 'Person',
    Photo: 'Photo',
    PhotoAlbum: 'Album',
    Playlist: 'LabelPlaylist',
    Program: 'LiveTV',
    Recording: 'LiveTV',
    Season: 'Series',
    Series: 'Series',
    SeriesTimer: 'LiveTV',
    Studio: 'Studio',
    Trailer: 'Trailer',
    TvChannel: 'LiveTV',
    UserView: 'Library',
    Video: 'Video'
};

interface TitleItem {
    Type?: string | null
    Name?: string | null
    SeriesName?: string | null
    IsSeries?: boolean | null
    EpisodeTitle?: string | null
}

/**
 * Gets the translated name of the type of an item.
 * @param item The item.
 * @returns The name, or an empty string if the type has none.
 */
export function getItemTypeTitle(item?: TitleItem | null) {
    const key = item?.Type && ITEM_TYPE_KEYS[item.Type];
    return key ? globalize.translate(key) : '';
}

/**
 * Gets the title of an item, including the name of the show it belongs to.
 * @param item The item.
 * @param displayName The display name of the item.
 */
export function getItemTitle(item: TitleItem, displayName: string) {
    // The display name of a program or recording is the episode title, so its name is the show
    const isEpisodic = item.IsSeries || item.EpisodeTitle;
    const isProgram = item.Type === 'Program' || item.Type === 'Recording';
    const showName = item.SeriesName || (isProgram && isEpisodic ? item.Name : '');

    return [ showName, displayName ].filter(Boolean).join(' - ');
}

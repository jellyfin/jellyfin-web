/**
 * Gets the sorting parameters of the channel query of the guide.
 * @param channelOrder - Value of the "Sort channels by" setting.
 */
export function getChannelSortQuery(channelOrder?: string | null) {
    switch (channelOrder) {
        case 'Name':
        case 'IndexNumber': // Position of the channel in the feed
            return { SortBy: channelOrder, SortOrder: 'Ascending' };
        case 'DatePlayed':
            return { SortBy: channelOrder, SortOrder: 'Descending' };
        default:
            // The server sorts by channel number
            return { SortBy: null, SortOrder: null };
    }
}

import { describe, expect, it } from 'vitest';

import { getChannelSortQuery } from './channelSort';

describe('getChannelSortQuery', () => {
    it.each([ 'Name', 'IndexNumber' ])('should sort by %s in ascending order', order => {
        expect(getChannelSortQuery(order)).toEqual({ SortBy: order, SortOrder: 'Ascending' });
    });

    it('should place the most recently watched channels first', () => {
        expect(getChannelSortQuery('DatePlayed')).toEqual({ SortBy: 'DatePlayed', SortOrder: 'Descending' });
    });

    it.each([ 'Number', 'unknown', null, undefined ])('should use the order of the server for %s', order => {
        expect(getChannelSortQuery(order)).toEqual({ SortBy: null, SortOrder: null });
    });
});

import type { Api } from '@jellyfin/sdk';
import { getLibraryApi } from '@jellyfin/sdk/lib/utils/api/library-api';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getCollectionDuration } from './collectionDuration';

vi.mock('@jellyfin/sdk/lib/utils/api/library-api', () => ({ getLibraryApi: vi.fn() }));

const api = {} as Api;
const getItems = vi.fn();

beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(getLibraryApi).mockReturnValue({ getItems } as unknown as ReturnType<typeof getLibraryApi>);
});

describe('getCollectionDuration', () => {
    it('sums visible media through nested collections and series once', async () => {
        const children: Record<string, object[]> = {
            root: [
                { Id: 'movie', MediaType: 'Video', RunTimeTicks: 10 },
                { Id: 'nested', IsFolder: true },
                { Id: 'series', IsFolder: true }
            ],
            nested: [
                { Id: 'movie', MediaType: 'Video', RunTimeTicks: 10 },
                { Id: 'root', IsFolder: true }
            ],
            series: [{ Id: 'season', IsFolder: true }],
            season: [{ Id: 'episode', MediaType: 'Video', RunTimeTicks: 20 }]
        };
        getItems.mockImplementation(({ parentId }) => Promise.resolve({
            data: { Items: children[parentId], TotalRecordCount: children[parentId].length }
        }));

        expect(await getCollectionDuration(api, 'user', 'root')).toBe(30);
        expect(getItems).toHaveBeenCalledTimes(4);
        expect(getItems).toHaveBeenCalledWith(expect.objectContaining({ userId: 'user', parentId: 'root', recursive: false }));
    });

    it.each([
        [[{ Id: 'movie', MediaType: 'Video' }]],
        [[{ Id: 'photo', MediaType: 'Photo' }]],
        [[{ MediaType: 'Video', RunTimeTicks: 10 }]],
        [[]]
    ])('omits a total when contents are incomplete or unsupported', async items => {
        getItems.mockResolvedValue({ data: { Items: items, TotalRecordCount: items.length } });
        expect(await getCollectionDuration(api, 'user', 'root')).toBeUndefined();
    });

    it('omits a total if the server returned an incomplete page', async () => {
        getItems.mockResolvedValue({ data: { Items: [{ Id: 'one', MediaType: 'Video', RunTimeTicks: 10 }], TotalRecordCount: 2 } });
        expect(await getCollectionDuration(api, 'user', 'root')).toBeUndefined();
    });
});

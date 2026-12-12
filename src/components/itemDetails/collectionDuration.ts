import type { Api } from '@jellyfin/sdk';
import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { MediaType } from '@jellyfin/sdk/lib/generated-client/models/media-type';
import { getLibraryApi } from '@jellyfin/sdk/lib/utils/api/library-api';

function getMediaDuration(item: BaseItemDto): number | undefined {
    if (item.MediaType !== MediaType.Video && item.MediaType !== MediaType.Audio) return undefined;
    return item.RunTimeTicks && item.RunTimeTicks > 0 ? item.RunTimeTicks : undefined;
}

function collectDurations(items: BaseItemDto[], visited: Set<string>, pending: string[]): number[] | undefined {
    const durations: number[] = [];
    for (const item of items) {
        if (!item.Id) return undefined;
        if (visited.has(item.Id)) continue;
        visited.add(item.Id);

        if (item.IsFolder) {
            pending.push(item.Id);
        } else {
            const duration = getMediaDuration(item);
            if (!duration) return undefined;
            durations.push(duration);
        }
    }
    return durations;
}

/** Calculates the duration of the accessible media in a collection. */
export async function getCollectionDuration(api: Api, userId: string, collectionId: string): Promise<number | undefined> {
    const visited = new Set<string>([collectionId]);
    const pending = [collectionId];
    let total = 0;
    let mediaCount = 0;

    while (pending.length) {
        const parentId = pending.pop()!;
        const { data } = await getLibraryApi(api).getItems({
            userId,
            parentId,
            recursive: false,
            enableUserData: false,
            enableTotalRecordCount: true
        });
        if (!data.Items || data.TotalRecordCount !== data.Items.length) return undefined;

        const durations = collectDurations(data.Items, visited, pending);
        if (!durations) return undefined;
        for (const duration of durations) {
            total += duration;
            if (!Number.isSafeInteger(total)) return undefined;
            mediaCount++;
        }
    }

    return mediaCount ? total : undefined;
}

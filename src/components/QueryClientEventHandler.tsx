import { OutboundWebSocketMessageType } from '@jellyfin/sdk/lib/websocket';
import { type InvalidateQueryFilters, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, type FC } from 'react';

import { PlaybackManagerEvent } from 'apps/legacy/features/playback/constants/playbackManagerEvent';
import { playbackManager } from 'components/playback/playbackmanager';
import { EventType } from 'constants/eventType';
import { useApi } from 'hooks/useApi';
import Events, { type Event } from 'utils/events';

/**
 * Per-user query keys whose results depend on user data (played state, resume position, favorites).
 * These need to be invalidated when user data changes, otherwise the home sections keep serving the cached (and
 * persisted) results until they become stale.
 */
const USER_DATA_QUERY_KEYS = [
    'Items',
    'LatestMedia',
    'NextUp',
    'ResumeItems'
] as const;

/** Component that handles mapping events to query client actions. */
const QueryClientEventHandler: FC = () => {
    const queryClient = useQueryClient();
    const { api, user } = useApi();

    const clearQueries = useCallback(() => (
        queryClient.clear()
    ), [queryClient]);

    const invalidateUserDataQueries = useCallback((refetchType?: InvalidateQueryFilters['refetchType']) => (
        Promise.all(
            USER_DATA_QUERY_KEYS.map(key => queryClient.invalidateQueries({
                queryKey: ['User', user?.Id, key],
                refetchType
            }))
        )
    ), [queryClient, user?.Id]);

    const invalidateItemQueries = useCallback(() => (
        invalidateUserDataQueries()
    ), [invalidateUserDataQueries]);

    useEffect(() => {
        Events.on(document, EventType.LANGUAGE_CHANGE, clearQueries);

        return () => {
            Events.off(document, EventType.LANGUAGE_CHANGE, clearQueries);
        };
    }, [clearQueries]);

    useEffect(() => {
        Events.on(document, EventType.REFRESH_NEEDED, invalidateItemQueries);

        return () => {
            Events.off(document, EventType.REFRESH_NEEDED, invalidateItemQueries);
        };
    }, [invalidateItemQueries]);

    useEffect(() => (
        api?.subscribe([OutboundWebSocketMessageType.UserDataChanged], invalidateItemQueries)
    ), [api, invalidateItemQueries]);

    useEffect(() => {
        // The playback stop report is sent asynchronously after the playbackstop event, so invalidate once the server
        // has accepted it, since queries read before then could have cached the pre-stop state. Items containers
        // monitoring playback refresh shortly after the same event. Active queries are not refetched
        // here, the UserDataChanged message the server sends for the stop takes care of those.
        const onReportPlayback = (_e: Event, isServerItem: boolean, method?: string) => {
            if (isServerItem && method === 'reportPlaybackStopped') {
                void invalidateUserDataQueries('none');
            }
        };

        Events.on(playbackManager, PlaybackManagerEvent.ReportPlayback, onReportPlayback);

        return () => {
            Events.off(playbackManager, PlaybackManagerEvent.ReportPlayback, onReportPlayback);
        };
    }, [invalidateUserDataQueries]);

    return null;
};

export default QueryClientEventHandler;

import type { SessionInfoDto } from '@jellyfin/sdk/lib/generated-client/models/session-info-dto';

import playMethodHelper from 'components/playback/playMethodHelper';
import getSessionStreamDetails, {
    formatBitrate,
    getConnectionKind,
    type ConnectionKind,
    type SessionStreamDetails
} from 'utils/sessionStreamDetails';

export interface SessionSummaryItem {
    id: string
    session: SessionInfoDto
    title: string
    user?: string | null
    device?: string | null
    method?: string | null
    isTranscode: boolean
    connectionKind?: ConnectionKind
    bitrate: number
    details?: SessionStreamDetails
}

export interface SessionsSummary {
    items: SessionSummaryItem[]
    streamCount: number
    userCount: number
    directCount: number
    transcodeCount: number
    localCount: number
    remoteCount: number
    unknownCount: number
    localBitrate: number
    remoteBitrate: number
    unknownBitrate: number
    totalBitrate: number
    totalBitrateLabel?: string
    localBitrateLabel?: string
    remoteBitrateLabel?: string
}

const getSessionBitrate = (session: SessionInfoDto) => {
    if (session.TranscodingInfo?.Bitrate) {
        return session.TranscodingInfo.Bitrate;
    }

    const streams = session.NowPlayingItem?.MediaStreams ?? [];
    const videoStream = streams.find(stream => stream.Type === 'Video');
    if (videoStream?.BitRate) {
        return videoStream.BitRate;
    }

    return streams.find(stream => stream.Type === 'Audio')?.BitRate ?? 0;
};

const getSessionTitle = (session: SessionInfoDto) => {
    const item = session.NowPlayingItem;
    if (!item) return '';

    return item.SeriesName ? `${item.SeriesName} — ${item.Name}` : (item.Name ?? '');
};

/**
 * Builds the live-session summary shared by the dashboard and the app-bar status menu.
 * Only sessions with a NowPlayingItem are counted as active streams.
 */
export const getSessionsSummary = (sessions: SessionInfoDto[] = []): SessionsSummary => {
    const items = sessions
        .filter(session => !!session.NowPlayingItem)
        .map((session): SessionSummaryItem => {
            const displayPlayMethod = playMethodHelper.getDisplayPlayMethod(session);
            const details = getSessionStreamDetails(session);

            return {
                id: session.Id ?? session.DeviceId ?? session.UserId ?? 'session',
                session,
                title: getSessionTitle(session),
                user: session.UserName,
                device: session.DeviceName,
                method: details?.method ?? displayPlayMethod ?? undefined,
                isTranscode: displayPlayMethod === 'Transcode',
                connectionKind: getConnectionKind(session.RemoteEndPoint),
                bitrate: getSessionBitrate(session),
                details
            };
        });

    const userKeys = new Set(items.map(item => (
        item.session.UserId ?? item.session.UserName ?? item.session.DeviceId ?? item.id
    )));
    const transcodeCount = items.filter(item => item.isTranscode).length;
    const localItems = items.filter(item => item.connectionKind === 'local' || item.connectionKind === 'proxy');
    const remoteItems = items.filter(item => item.connectionKind === 'remote');
    const unknownItems = items.filter(item => !item.connectionKind || item.connectionKind === 'unknown');
    const localBitrate = localItems.reduce((total, item) => total + item.bitrate, 0);
    const remoteBitrate = remoteItems.reduce((total, item) => total + item.bitrate, 0);
    const unknownBitrate = unknownItems.reduce((total, item) => total + item.bitrate, 0);
    const totalBitrate = localBitrate + remoteBitrate + unknownBitrate;

    return {
        items,
        streamCount: items.length,
        userCount: userKeys.size,
        directCount: items.length - transcodeCount,
        transcodeCount,
        localCount: localItems.length,
        remoteCount: remoteItems.length,
        unknownCount: unknownItems.length,
        localBitrate,
        remoteBitrate,
        unknownBitrate,
        totalBitrate,
        totalBitrateLabel: totalBitrate > 0 ? formatBitrate(totalBitrate) : undefined,
        localBitrateLabel: localBitrate > 0 ? formatBitrate(localBitrate) : undefined,
        remoteBitrateLabel: remoteBitrate > 0 ? formatBitrate(remoteBitrate) : undefined
    };
};

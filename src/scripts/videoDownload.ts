import type { Api } from '@jellyfin/sdk/lib/api';
import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import type { MediaSourceInfo } from '@jellyfin/sdk/lib/generated-client/models/media-source-info';
import type { DeviceProfile } from '@jellyfin/sdk/lib/generated-client/models/device-profile';
import type { PlaybackInfoDto } from '@jellyfin/sdk/lib/generated-client/models/playback-info-dto';
import { DlnaProfileType } from '@jellyfin/sdk/lib/generated-client/models/dlna-profile-type';
import { EncodingContext } from '@jellyfin/sdk/lib/generated-client/models/encoding-context';
import { MediaStreamProtocol } from '@jellyfin/sdk/lib/generated-client/models/media-stream-protocol';
import { SubtitleDeliveryMethod } from '@jellyfin/sdk/lib/generated-client/models/subtitle-delivery-method';
import { getLibraryApi } from '@jellyfin/sdk/lib/utils/api/library-api';
import { getMediaInfoApi } from '@jellyfin/sdk/lib/utils/api/media-info-api';
import { TICKS_PER_SECOND } from 'constants/time';

export interface DownloadRequest {
    mediaSourceId?: string | null;
    userId: string;
    audioStreamIndex?: number | string | null;
    /** -1 for none */
    subtitleStreamIndex?: number | string | null;
}

export interface VideoDownload {
    url: string;
    filename: string;
}

// The server can't embed subtitles in an MP4 while converting, so they're burned in
function getDownloadProfile(maxBitrate: number): DeviceProfile {
    return {
        Name: 'Jellyfin Web Download',
        MaxStreamingBitrate: maxBitrate,
        MaxStaticBitrate: maxBitrate,
        DirectPlayProfiles: [{ Type: DlnaProfileType.Video }],
        TranscodingProfiles: [{
            Container: 'mp4',
            Type: DlnaProfileType.Video,
            VideoCodec: 'h264',
            AudioCodec: 'aac',
            Context: EncodingContext.Streaming,
            Protocol: MediaStreamProtocol.Http
        }],
        SubtitleProfiles: [{ Method: SubtitleDeliveryMethod.Encode }]
    };
}

// Servers on Windows use backslashes
function getFileName(path: string) {
    return path.split(/[\\/]/).pop() ?? path;
}

function getDownloadFilename(path: string, container: string, quality: string) {
    return `${getFileName(path).replace(/\.[^.]*$/, '')} (${quality}).${container}`;
}

export function getEstimatedSize(bitrate: number, runTimeTicks?: number | null) {
    return runTimeTicks ? bitrate * (runTimeTicks / TICKS_PER_SECOND) / 8 : undefined;
}

// Only a same-origin <a download> saves a converted stream; elsewhere the browser plays it
export function canDownloadConverted(api: Api) {
    return 'download' in document.createElement('a')
        && new URL(api.basePath, window.location.href).origin === window.location.origin;
}

export function getDownloadSource(item: BaseItemDto, mediaSourceId?: string | null): MediaSourceInfo | undefined {
    return item.MediaSources?.find(source => source.Id === mediaSourceId) ?? item.MediaSources?.[0];
}

function toIndex(value: number | string | null | undefined) {
    if (value == null || value === '') return undefined;
    const index = Number(value);
    return Number.isInteger(index) ? index : undefined;
}

// The server ignores the chosen tracks unless the media source is named too
export function getDownloadPlaybackInfo(request: DownloadRequest, maxBitrate: number): PlaybackInfoDto {
    return {
        UserId: request.userId,
        MediaSourceId: request.mediaSourceId,
        AudioStreamIndex: toIndex(request.audioStreamIndex),
        SubtitleStreamIndex: toIndex(request.subtitleStreamIndex),
        MaxStreamingBitrate: maxBitrate,
        StartTimeTicks: 0,
        AutoOpenLiveStream: false,
        DeviceProfile: getDownloadProfile(maxBitrate)
    };
}

// Throws when the server can't convert, rather than sending the much bigger original
export async function getVideoDownload(
    api: Api,
    item: BaseItemDto,
    request: DownloadRequest,
    quality?: { bitrate: number; name: string }
): Promise<VideoDownload> {
    const itemId = item.Id ?? '';
    const chosen = getDownloadSource(item, request.mediaSourceId);
    const path = chosen?.Path ?? item.Path ?? item.Name ?? itemId;
    const original = {
        url: getLibraryApi(api).getDownloadUrl({ itemId: chosen?.Id ?? itemId }),
        filename: getFileName(path)
    };
    if (!quality) return original;

    const { data } = await getMediaInfoApi(api).getPostedPlaybackInfo({
        itemId,
        playbackInfoDto: getDownloadPlaybackInfo({ ...request, mediaSourceId: chosen?.Id }, quality.bitrate)
    });

    const source = data.MediaSources?.[0];
    if (data.ErrorCode || !source) {
        throw new Error(`No download from the server: ${data.ErrorCode ?? 'no media source'}`);
    }
    if (source.SupportsDirectPlay) return original;
    if (!source.TranscodingUrl) throw new Error('No conversion from the server');

    return {
        // getUri keeps the server's base path, such as /jellyfin
        url: api.getUri(source.TranscodingUrl),
        filename: getDownloadFilename(path, source.TranscodingContainer || 'mp4', quality.name)
    };
}

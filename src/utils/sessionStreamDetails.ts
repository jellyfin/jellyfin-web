import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import type { MediaStream } from '@jellyfin/sdk/lib/generated-client/models/media-stream';
import type { SessionInfoDto } from '@jellyfin/sdk/lib/generated-client/models/session-info-dto';
import type { TranscodingInfo } from '@jellyfin/sdk/lib/generated-client/models/transcoding-info';
import playMethodHelper from 'components/playback/playMethodHelper';
import globalize from 'lib/globalize';

export type StreamModeKind = 'copy' | 'hardware' | 'software' | 'transcode';

export type SessionStreamDetailTrack = {
    kind: 'video' | 'audio';
    label: string;
    source: string;
    target?: string;
    mode: string;
    modeKind: StreamModeKind;
};

export type ConnectionKind = 'proxy' | 'local' | 'remote' | 'unknown';

export type SessionConnectionDetails = {
    label: string;
    address?: string;
};

export type SessionStreamDetails = {
    method: string;
    connection?: string;
    endpoint?: string;
    video?: SessionStreamDetailTrack;
    audio?: SessionStreamDetailTrack;
    meta: string[];
};

const CODEC_NAMES = new Map<string, string>([
    ['h264', 'H.264'],
    ['avc', 'H.264'],
    ['hevc', 'HEVC'],
    ['h265', 'HEVC'],
    ['av1', 'AV1'],
    ['vp8', 'VP8'],
    ['vp9', 'VP9'],
    ['mpeg2video', 'MPEG-2'],
    ['mpeg4', 'MPEG-4'],
    ['vc1', 'VC-1'],
    ['ac3', 'AC-3'],
    ['eac3', 'E-AC-3'],
    ['truehd', 'TrueHD'],
    ['dts', 'DTS'],
    ['dtshd', 'DTS-HD'],
    ['aac', 'AAC'],
    ['flac', 'FLAC'],
    ['opus', 'Opus'],
    ['mp3', 'MP3'],
    ['subrip', 'SRT'],
    ['ass', 'ASS'],
    ['ssa', 'SSA'],
    ['webvtt', 'WebVTT'],
    ['hdmv_pgs_subtitle', 'PGS'],
    ['dvd_subtitle', 'VobSub'],
    ['vobsub', 'VobSub']
]);

const HARDWARE_NAMES: Record<string, string> = {
    nvenc: 'NVENC',
    qsv: 'Quick Sync',
    vaapi: 'VA-API',
    videotoolbox: 'VideoToolbox',
    amf: 'AMF',
    v4l2m2m: 'V4L2 M2M',
    rkmpp: 'RKMPP'
};

const VIDEO_RANGE_NAMES: Record<string, string> = {
    DOVI: 'Dolby Vision',
    DOVIWithEL: 'Dolby Vision / EL',
    DOVIWithELHDR10Plus: 'Dolby Vision / EL HDR10+',
    DOVIWithHDR10: 'Dolby Vision / HDR10',
    DOVIWithHDR10Plus: 'Dolby Vision / HDR10+',
    DOVIWithHLG: 'Dolby Vision / HLG',
    DOVIWithSDR: 'Dolby Vision / SDR',
    DOVIInvalid: 'Dolby Vision (invalid)',
    HDR10: 'HDR10',
    HDR10Plus: 'HDR10+',
    HLG: 'HLG',
    SDR: 'SDR'
};

const codecName = (codec?: string | null) => {
    if (!codec) return undefined;
    return CODEC_NAMES.get(codec.toLowerCase()) || codec.toUpperCase();
};

const resolutionName = (width?: number | null, height?: number | null) => {
    if (width && height) return `${width}×${height}`;
    if (height) return `${height}p`;
    return undefined;
};

export const formatBitrate = (bitrate?: number | null) => {
    if (!bitrate || bitrate <= 0) return undefined;
    if (bitrate >= 1000000) return `${(bitrate / 1000000).toFixed(2)} Mbps`;
    return `${Math.round(bitrate / 1000)} kbps`;
};

const framerateName = (framerate?: number | null) => {
    if (!framerate || !Number.isFinite(framerate)) return undefined;
    return `${Number(framerate.toFixed(2))} fps`;
};

const channelsName = (channels?: number | null) => {
    if (!channels) return undefined;
    return ({ 1: 'Mono', 2: 'Stereo', 6: '5.1', 8: '7.1' } as Record<number, string>)[channels] || `${channels} ch`;
};

const videoRangeName = (range?: string | null) => {
    if (!range || range === 'Unknown') return undefined;
    return VIDEO_RANGE_NAMES[range] || range;
};

const join = (...parts: Array<string | undefined>) => parts.filter(Boolean).join(' · ') || undefined;

const findStream = (streams: MediaStream[], type: string, index?: number | null) => {
    if (index != null && index >= 0) {
        const selected = streams.find(stream => stream.Type === type && stream.Index === index);
        if (selected) return selected;
    }
    const matching = streams.filter(stream => stream.Type === type);
    return matching.find(stream => stream.IsDefault) || matching[0];
};

const normalizeEndpoint = (endpoint?: string | null) => (
    String(endpoint || '')
        .trim()
        .toLowerCase()
        .replace(/^\[([^\]]+)\](?::\d+)?$/, '$1')
        .replace(/^::ffff:/, '')
        .replace(/^(\d+\.\d+\.\d+\.\d+):\d+$/, '$1')
        .replace(/^([a-z][a-z0-9.-]*):\d+$/, '$1')
);

const isIPv4 = (address: string) => {
    const parts = address.split('.');
    return parts.length === 4 && parts.every(part => /^\d{1,3}$/.test(part) && Number(part) <= 255);
};

const isLocalIPv4 = (address: string) => {
    if (!isIPv4(address)) return false;
    const [ first, second ] = address.split('.').map(Number);
    return first === 10
        || (first === 172 && second >= 16 && second <= 31)
        || (first === 192 && second === 168)
        || (first === 169 && second === 254);
};

const isIPv6 = (address: string) => address.includes(':') && /^[\da-f:.]+$/.test(address);
const isLocalIPv6 = (address: string) => isIPv6(address) && /^(f[cd][\da-f]{2}|fe[89ab][\da-f]):/.test(address);

export const getConnectionKind = (endpoint?: string | null): ConnectionKind | undefined => {
    const address = normalizeEndpoint(endpoint);
    if (!address) return undefined;

    if (address === '::1' || address === 'localhost' || (isIPv4(address) && address.startsWith('127.'))) {
        return 'proxy';
    }
    if (isLocalIPv4(address)) {
        return 'local';
    }
    if (isIPv4(address)) {
        return 'remote';
    }
    if (isIPv6(address)) {
        return isLocalIPv6(address) ? 'local' : 'remote';
    }

    return 'unknown';
};

export const getConnectionInfo = (endpoint?: string | null): SessionConnectionDetails | undefined => {
    const address = normalizeEndpoint(endpoint);
    if (!address) return undefined;

    if (address === '::1' || address === 'localhost' || (isIPv4(address) && address.startsWith('127.'))) {
        return {
            label: globalize.translate('StreamConnectionProxyOrLoopback'),
            address: address === 'localhost' ? undefined : address
        };
    }
    if (isLocalIPv4(address)) {
        return { label: globalize.translate('StreamConnectionLocalNetwork'), address };
    }
    if (isIPv4(address)) {
        return { label: globalize.translate('StreamConnectionRemoteNetwork'), address };
    }
    if (isIPv6(address)) {
        return {
            label: globalize.translate(isLocalIPv6(address) ? 'StreamConnectionLocalNetwork' : 'StreamConnectionRemoteNetwork'),
            address
        };
    }
    return { label: globalize.translate('StreamConnectionUnknown') };
};

export const getConnectionLabel = (endpoint?: string | null) => getConnectionInfo(endpoint)?.label;

const getPlayMethodLabel = (displayPlayMethod: string | null | undefined) => {
    switch (displayPlayMethod) {
        case 'DirectPlay':
            return globalize.translate('DirectPlaying');
        case 'Remux':
            return globalize.translate('Remuxing');
        case 'DirectStream':
            return globalize.translate('DirectStreaming');
        case 'Transcode':
            return globalize.translate('Transcoding');
        default:
            return undefined;
    }
};

const getVideoMode = (transcoding?: TranscodingInfo): Pick<SessionStreamDetailTrack, 'mode' | 'modeKind'> => {
    if (!transcoding || transcoding.IsVideoDirect === true || !transcoding.VideoCodec) {
        return {
            mode: globalize.translate('Copy'),
            modeKind: 'copy'
        };
    }

    const acceleration = transcoding.HardwareAccelerationType?.toLowerCase();
    if (acceleration && acceleration !== 'none') {
        return {
            mode: `${globalize.translate('StreamHardware')} · ${HARDWARE_NAMES[acceleration] || acceleration.toUpperCase()}`,
            modeKind: 'hardware'
        };
    }
    if (acceleration === 'none') {
        return {
            mode: `${globalize.translate('StreamSoftware')} · CPU`,
            modeKind: 'software'
        };
    }
    return {
        mode: globalize.translate('Transcoding'),
        modeKind: 'transcode'
    };
};

const getVideoTrack = (stream: MediaStream, transcoding?: TranscodingInfo): SessionStreamDetailTrack => {
    const copy = !transcoding || transcoding.IsVideoDirect === true || !transcoding.VideoCodec;
    const source = join(
        resolutionName(stream.Width, stream.Height),
        codecName(stream.Codec),
        videoRangeName(stream.VideoRangeType)
    ) || globalize.translate('Unknown');
    const target = copy ?
        undefined :
        join(
            resolutionName(transcoding?.Width, transcoding?.Height),
            codecName(transcoding?.VideoCodec),
            formatBitrate(transcoding?.Bitrate)
        );

    return {
        kind: 'video',
        label: globalize.translate('Video'),
        source,
        target,
        ...getVideoMode(transcoding)
    };
};

const getAudioTrack = (stream: MediaStream, transcoding?: TranscodingInfo): SessionStreamDetailTrack => {
    const copy = !transcoding || transcoding.IsAudioDirect === true || !transcoding.AudioCodec;
    const source = join(
        codecName(stream.Codec),
        stream.ChannelLayout || channelsName(stream.Channels)
    ) || globalize.translate('Unknown');
    const target = copy ?
        undefined :
        join(
            codecName(transcoding?.AudioCodec),
            channelsName(transcoding?.AudioChannels)
        );

    return {
        kind: 'audio',
        label: globalize.translate('Audio'),
        source,
        target,
        mode: copy ? globalize.translate('Copy') : `${globalize.translate('StreamSoftware')} · CPU`,
        modeKind: copy ? 'copy' : 'software'
    };
};

const getMetaLines = (
    item: BaseItemDto,
    transcoding: TranscodingInfo | undefined,
    videoStream: MediaStream | undefined,
    audioStream: MediaStream | undefined,
    subtitleStream: MediaStream | undefined
) => {
    const meta: string[] = [];
    const sourceContainer = item.Container?.split(',')[0]?.trim().toUpperCase();
    const outputContainer = transcoding?.Container?.trim().toUpperCase();
    if (sourceContainer) {
        if (outputContainer && outputContainer !== sourceContainer) {
            meta.push(`${sourceContainer} → ${outputContainer}`);
        } else {
            meta.push(sourceContainer);
        }
    }

    const sourceBits = join(
        videoStream?.BitDepth ? `${videoStream.BitDepth}-bit` : undefined,
        framerateName(videoStream?.AverageFrameRate || videoStream?.RealFrameRate || videoStream?.ReferenceFrameRate),
        formatBitrate(videoStream?.BitRate),
        audioStream?.BitRate ? `${formatBitrate(audioStream.BitRate)} audio` : undefined
    );
    if (sourceBits) meta.push(sourceBits);

    if (subtitleStream) {
        const subtitle = join(codecName(subtitleStream.Codec), subtitleStream.Language || undefined);
        if (subtitle) meta.push(`${globalize.translate('Subtitles')} · ${subtitle}`);
    }

    return meta;
};

export const getSessionStreamDetails = (session: SessionInfoDto): SessionStreamDetails | undefined => {
    const item = session.NowPlayingItem;
    const playState = session.PlayState;
    if (!item || !playState) return undefined;

    const method = getPlayMethodLabel(playMethodHelper.getDisplayPlayMethod(session));
    if (!method) return undefined;

    const streams = item.MediaStreams || [];
    const transcoding = session.TranscodingInfo;
    const videoStream = findStream(streams, 'Video');
    const audioStream = findStream(streams, 'Audio', playState.AudioStreamIndex);
    const subtitleStream = playState.SubtitleStreamIndex != null && playState.SubtitleStreamIndex >= 0 ?
        findStream(streams, 'Subtitle', playState.SubtitleStreamIndex) :
        undefined;

    const connection = getConnectionInfo(session.RemoteEndPoint);

    return {
        method,
        connection: connection?.label,
        endpoint: connection?.address,
        video: videoStream ? getVideoTrack(videoStream, transcoding) : undefined,
        audio: audioStream ? getAudioTrack(audioStream, transcoding) : undefined,
        meta: getMetaLines(item, transcoding, videoStream, audioStream, subtitleStream)
    };
};

export default getSessionStreamDetails;

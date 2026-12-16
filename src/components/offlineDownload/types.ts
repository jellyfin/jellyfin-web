import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';

export type OfflineQuality = '540p' | '720p' | '1080p';
export type OfflineSubtitleMode = 'none' | 'embed' | 'burn';

export interface OfflineTrackSelection {
    audioStreamIndex?: number | null;
    subtitleStreamIndex?: number | null;
    subtitleMode?: OfflineSubtitleMode;
}

export type OfflineJobStatus = 'Queued' | 'Preparing' | 'Ready' | 'Failed';

export interface OfflineDownloadJob {
    Id: string;
    Quality: OfflineQuality;
    AudioStreamIndex?: number | null;
    SubtitleStreamIndex?: number | null;
    SubtitleMode: OfflineSubtitleMode;
    Status: OfflineJobStatus;
    BytesProduced?: number;
    Size?: number;
    ETag?: string;
    Filename?: string;
    ExpiresAt: string;
    Error?: string;
}

export interface OfflineAudioTrack {
    Index: number;
    DisplayTitle?: string;
    Language?: string;
}

export interface OfflineSubtitleTrack {
    Index: number;
    DisplayTitle?: string;
    Language?: string;
    Codec?: string;
    CanEmbed?: boolean;
    CanBurn?: boolean;
}

export interface OfflineDownloadOptions {
    AudioTracks?: OfflineAudioTrack[];
    SubtitleTracks?: OfflineSubtitleTrack[];
}

export interface ResumableDownloadResult {
    status: 'completed' | 'paused' | 'discarded';
    bytes?: number;
    nativeHandedOff?: boolean;
}

export interface SaveFilePickerAcceptOption {
    description?: string;
    accept: Record<string, string[]>;
}

export interface SaveFilePickerOptions {
    suggestedName?: string;
    types?: SaveFilePickerAcceptOption[];
}

export interface PartialWritableStream {
    write(data: Uint8Array): Promise<void>;
    seek(position: number): Promise<void>;
    close(): Promise<void>;
    abort(): Promise<void>;
}

export interface SaveFileHandle {
    queryPermission?(descriptor: { mode: 'read' | 'readwrite' }): Promise<PermissionState>;
    requestPermission(descriptor: { mode: 'read' | 'readwrite' }): Promise<PermissionState>;
    getFile(): Promise<File>;
    createWritable(options?: { keepExistingData?: boolean }): Promise<PartialWritableStream>;
}

export interface OfflineResumeRecord {
    key: string;
    etag: string;
    size: number;
    offset: number;
    expiresAt: number;
    fileHandle?: SaveFileHandle;
    fileModified?: number;
}

export type WindowWithSavePicker = Window & {
    showSaveFilePicker?: (options?: SaveFilePickerOptions) => Promise<SaveFileHandle>;
};

export type OfflineItem = BaseItemDto;

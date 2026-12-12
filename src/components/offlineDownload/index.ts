import type { Api } from '@jellyfin/sdk';
import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';

import actionsheet from 'components/actionSheet/actionSheet';
import globalize from 'lib/globalize';

import {
    createOfflineDownload,
    discardOfflineDownload,
    getOfflineDownloadOptions,
    isOfflineDownloadsSupported,
    listOfflineDownloads
} from './api';
import { OFFLINE_QUALITIES } from './constants';
import { openOfflineDownloadDialog } from './OfflineDownloadDialog';
import type {
    OfflineAudioTrack,
    OfflineDownloadJob,
    OfflineQuality,
    OfflineSubtitleMode,
    OfflineSubtitleTrack,
    OfflineTrackSelection,
    ResumableDownloadResult
} from './types';
import { isOfflineQuality, makeOfflineFilename, validateGuid } from './utils';

export { isOfflineDownloadsSupported, makeOfflineFilename, OFFLINE_QUALITIES };

export async function showActionSheetOrCancel<T = string>(
    options: Parameters<typeof actionsheet.show>[0]
): Promise<T | null> {
    try {
        return await actionsheet.show(options) as T;
    } catch {
        return null;
    }
}

async function selectAudioTrack(tracks: OfflineAudioTrack[]): Promise<number | undefined | null> {
    const validTracks = tracks.filter(track => Number.isSafeInteger(track.Index) && track.Index >= 0);
    if (validTracks.length === 0) {
        return undefined;
    }
    if (validTracks.length === 1) {
        return validTracks[0].Index;
    }

    const choices = [
        { id: 'default', name: globalize.translate('Default') },
        ...validTracks.map(track => ({
            id: String(track.Index),
            name: track.DisplayTitle || track.Language || `${globalize.translate('Audio')} ${track.Index}`
        }))
    ];
    const picked = await showActionSheetOrCancel<string>({
        title: globalize.translate('OfflineDownloadChooseAudio'),
        items: choices
    });
    if (!picked || !choices.some(choice => choice.id === picked)) {
        return null;
    }
    return picked === 'default' ? undefined : Number(picked);
}

async function selectSubtitleTrack(
    tracks: OfflineSubtitleTrack[]
): Promise<{ subtitleMode: OfflineSubtitleMode; subtitleStreamIndex?: number } | null> {
    const validTracks = tracks.filter(track => Number.isSafeInteger(track.Index) && track.Index >= 0);
    const choices = [{ id: 'none', name: globalize.translate('None') }];

    for (const track of validTracks) {
        const label = track.DisplayTitle || track.Language || `${globalize.translate('Subtitles')} ${track.Index}`;
        if (track.CanEmbed) {
            choices.push({
                id: `embed:${track.Index}`,
                name: `${label} - ${globalize.translate('OfflineDownloadSubtitleSidecar')}`
            });
        }
        if (track.CanBurn) {
            choices.push({
                id: `burn:${track.Index}`,
                name: `${label} - ${globalize.translate('OfflineDownloadSubtitleBurnIn')}`
            });
        }
    }

    if (choices.length <= 1) {
        return { subtitleMode: 'none' };
    }

    const picked = await showActionSheetOrCancel<string>({
        title: globalize.translate('OfflineDownloadChooseSubtitles'),
        items: choices
    });
    if (!picked || !choices.some(choice => choice.id === picked)) {
        return null;
    }
    if (picked === 'none') {
        return { subtitleMode: 'none' };
    }
    const [ mode, index ] = picked.split(':');
    return {
        subtitleMode: mode as OfflineSubtitleMode,
        subtitleStreamIndex: Number(index)
    };
}

export async function chooseOfflineTracks(
    api: Api,
    itemId: string
): Promise<OfflineTrackSelection | null> {
    const validItemId = validateGuid(itemId);
    const options = await getOfflineDownloadOptions(api, validItemId);

    const audioSelection = await selectAudioTrack(options.AudioTracks || []);
    if (audioSelection === null) {
        return null;
    }

    const subtitleSelection = await selectSubtitleTrack(options.SubtitleTracks || []);
    if (!subtitleSelection) {
        return null;
    }

    const selection: OfflineTrackSelection = {
        subtitleMode: subtitleSelection.subtitleMode
    };
    if (audioSelection !== undefined) {
        selection.audioStreamIndex = audioSelection;
    }
    if (subtitleSelection.subtitleStreamIndex !== undefined) {
        selection.subtitleStreamIndex = subtitleSelection.subtitleStreamIndex;
    }
    return selection;
}

async function promptExistingJobs(
    api: Api,
    item: BaseItemDto,
    jobs: OfflineDownloadJob[]
): Promise<{ action: 'new' } | { action: 'cancel' } | { action: 'done'; result: ResumableDownloadResult }> {
    const pending = jobs.filter(job => job.Status === 'Queued' || job.Status === 'Preparing' || job.Status === 'Ready');
    const failed = jobs.filter(job => job.Status === 'Failed');

    if (pending.length === 0 && failed.length === 0) {
        return { action: 'new' };
    }

    const choices = [
        { id: 'new', name: globalize.translate('OfflineDownloadStartNew') },
        ...pending.map(job => ({
            id: job.Id,
            name: `${globalize.translate('OfflineDownloadResumeExisting')} (${job.Quality} - ${job.Status})`
        })),
        ...failed.map(job => ({
            id: `discard:${job.Id}`,
            name: `${globalize.translate('OfflineDownloadDiscard')} (${job.Quality})`
        }))
    ];

    const picked = await showActionSheetOrCancel<string>({
        title: globalize.translate('OfflineDownloadExistingJobs'),
        items: choices
    });
    if (!picked || !choices.some(choice => choice.id === picked)) {
        return { action: 'cancel' };
    }
    if (picked === 'new') {
        return { action: 'new' };
    }
    if (picked.startsWith('discard:')) {
        const jobId = picked.slice('discard:'.length);
        const failedJob = failed.find(entry => entry.Id === jobId);
        if (!failedJob || !item.Id) {
            return { action: 'cancel' };
        }
        await discardOfflineDownload(api, item.Id, failedJob.Id);
        return { action: 'done', result: { status: 'discarded' } };
    }

    const existingJob = pending.find(entry => entry.Id === picked);
    if (!existingJob) {
        return { action: 'cancel' };
    }
    const result = await openOfflineDownloadDialog(api, item, existingJob);
    return { action: 'done', result };
}

async function promptQuality(): Promise<OfflineQuality | null> {
    const picked = await showActionSheetOrCancel<string>({
        title: globalize.translate('OfflineDownloadChooseQuality'),
        items: OFFLINE_QUALITIES.map(quality => ({
            id: quality,
            name: quality
        }))
    });
    return isOfflineQuality(picked) ? picked : null;
}

export async function showOfflineDownload(
    api: Api,
    item: BaseItemDto
): Promise<void> {
    const itemId = validateGuid(item.Id || '');
    const jobs = await listOfflineDownloads(api, itemId);
    const existingChoice = await promptExistingJobs(api, item, jobs);
    if (existingChoice.action !== 'new') {
        return;
    }

    const quality = await promptQuality();
    if (!quality) {
        return;
    }

    const selection = await chooseOfflineTracks(api, itemId);
    if (!selection) {
        return;
    }

    const job = await createOfflineDownload(api, itemId, quality, selection);
    await openOfflineDownloadDialog(api, item, job);
}

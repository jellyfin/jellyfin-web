import type { Api } from '@jellyfin/sdk';
import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import LinearProgress from '@mui/material/LinearProgress';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useQuery } from '@tanstack/react-query';
import React, { type FC, type KeyboardEvent, useCallback, useEffect, useRef, useState } from 'react';

import layoutManager from 'components/layoutManager';
import globalize from 'lib/globalize';
import { renderComponent } from 'utils/reactUtils';

import { getOfflineDownloadStatus, prepareOfflineDownload } from './api';
import { POLL_INTERVAL_MS } from './constants';
import { discardLocalAndServerDownload, type TransferProgress, transferReadyDownload } from './transfer';
import type { OfflineDownloadJob, ResumableDownloadResult } from './types';
import { formatBytesMb, isAbortError } from './utils';

export interface OfflineDownloadDialogProps {
    api: Api;
    item: BaseItemDto;
    initialJob: OfflineDownloadJob;
    onComplete?: (result: ResumableDownloadResult) => void;
    onError?: (error: Error) => void;
    onClose?: (result: ResumableDownloadResult) => void;
}

type DialogPhase = 'preparing' | 'downloading' | 'paused' | 'completed' | 'discarded' | 'failed';

const FOCUS_SX = {
    '&.Mui-focusVisible': {
        outline: '2px solid',
        outlineColor: 'primary.main',
        outlineOffset: '2px'
    }
} as const;

function getStatusMessage(
    phase: DialogPhase,
    job: OfflineDownloadJob,
    progress: TransferProgress | null,
    errorMessage: string | null,
    nativeHandedOff: boolean
): string {
    if (phase === 'failed') {
        return errorMessage || job.Error || globalize.translate('OfflineDownloadFailed');
    }
    if (phase === 'completed') {
        return nativeHandedOff ?
            globalize.translate('OfflineDownloadNativeHandedOff') :
            globalize.translate('OfflineDownloadCompleted');
    }
    if (phase === 'paused') {
        return globalize.translate('OfflineDownloadPaused');
    }
    if (phase === 'discarded') {
        return globalize.translate('OfflineDownloadDiscarded');
    }
    if (phase === 'downloading') {
        const downloaded = formatBytesMb(progress?.bytesDownloaded ?? 0);
        const total = progress?.totalBytes ?? job.Size ?? 0;
        if (total > 0) {
            return `${globalize.translate('OfflineDownloadDownloading')} (${globalize.translate('OfflineDownloadProgress', downloaded, formatBytesMb(total))})`;
        }
        return `${globalize.translate('OfflineDownloadDownloading')} (${globalize.translate('OfflineDownloadProgressUnknown', downloaded)})`;
    }
    if (job.Status === 'Queued') {
        return globalize.translate('OfflineDownloadQueued');
    }
    const produced = formatBytesMb(job.BytesProduced ?? 0);
    return `${globalize.translate('OfflineDownloadPreparing')} (${globalize.translate('OfflineDownloadProgressUnknown', produced)})`;
}

function getProgressPercent(phase: DialogPhase, progress: TransferProgress | null): number | undefined {
    if (phase === 'completed') {
        return 100;
    }
    if (phase === 'downloading' && progress && progress.totalBytes > 0) {
        return Math.min(100, Math.round((progress.bytesDownloaded / progress.totalBytes) * 100));
    }
    return undefined;
}

export const OfflineDownloadDialog: FC<OfflineDownloadDialogProps> = ({
    api,
    item,
    initialJob,
    onComplete,
    onError,
    onClose
}) => {
    const itemId = item.Id || '';
    const jobId = initialJob.Id;
    const [ phase, setPhase ] = useState<DialogPhase>(
        initialJob.Status === 'Failed' ? 'failed' : 'preparing'
    );
    const [ errorMessage, setErrorMessage ] = useState<string | null>(initialJob.Error || null);
    const [ progress, setProgress ] = useState<TransferProgress | null>(null);
    const [ nativeHandedOff, setNativeHandedOff ] = useState(false);

    const abortControllerRef = useRef<AbortController | null>(null);
    const prepareTriggeredRef = useRef(false);
    const transferStartedRef = useRef(false);
    const settledRef = useRef(false);
    const closedRef = useRef(false);
    const finalResultRef = useRef<ResumableDownloadResult>({ status: 'paused' });
    const actionsRef = useRef<HTMLDivElement | null>(null);

    const shouldPoll = phase === 'preparing';

    const { data: job = initialJob, error: queryError } = useQuery<OfflineDownloadJob>({
        queryKey: [ 'offlineDownloadStatus', api.basePath, itemId, jobId ],
        queryFn: ({ signal }) => getOfflineDownloadStatus(api, itemId, jobId, signal),
        initialData: initialJob,
        enabled: shouldPoll && Boolean(itemId && jobId),
        refetchInterval: (query) => {
            const status = query.state.data?.Status;
            return status === 'Queued' || status === 'Preparing' ? POLL_INTERVAL_MS : 0;
        },
        retry: false
    });

    const settle = useCallback((result: ResumableDownloadResult) => {
        finalResultRef.current = result;
        if (settledRef.current) {
            return;
        }
        settledRef.current = true;
        onComplete?.(result);
    }, [ onComplete ]);

    const fail = useCallback((error: unknown) => {
        const normalized = error instanceof Error ? error : new Error(globalize.translate('OfflineDownloadFailed'));
        setErrorMessage(normalized.message);
        setPhase('failed');
        finalResultRef.current = { status: 'paused' };
        if (!settledRef.current) {
            settledRef.current = true;
            onError?.(normalized);
        }
    }, [ onError ]);

    const handleClose = useCallback(() => {
        if (closedRef.current) {
            return;
        }
        closedRef.current = true;
        onClose?.(finalResultRef.current);
    }, [ onClose ]);

    useEffect(() => {
        if (queryError && phase === 'preparing') {
            fail(queryError);
        }
    }, [ queryError, phase, fail ]);

    useEffect(() => {
        if (prepareTriggeredRef.current || job.Status !== 'Queued' || !itemId) {
            return;
        }
        prepareTriggeredRef.current = true;
        // eslint-disable-next-line compat/compat -- AbortController is used for cancellation.
        const controller = new AbortController();
        abortControllerRef.current = controller;
        void prepareOfflineDownload(api, itemId, jobId, controller.signal).catch((error: unknown) => {
            if (!isAbortError(error)) {
                fail(error);
            }
        });
    }, [ api, itemId, jobId, job.Status, fail ]);

    useEffect(() => {
        if (job.Status === 'Failed' && phase === 'preparing') {
            fail(new Error(job.Error || globalize.translate('OfflineDownloadFailed')));
            return;
        }
        if (job.Status !== 'Ready' || transferStartedRef.current || phase !== 'preparing') {
            return;
        }
        transferStartedRef.current = true;
        setPhase('downloading');
        // eslint-disable-next-line compat/compat -- AbortController is used for cancellation.
        const controller = new AbortController();
        abortControllerRef.current = controller;

        void transferReadyDownload({
            api,
            item,
            job,
            signal: controller.signal,
            onProgress: setProgress
        }).then((result) => {
            if (result.status === 'completed') {
                setNativeHandedOff(Boolean(result.nativeHandedOff));
                setPhase('completed');
            } else if (result.status === 'paused') {
                setPhase('paused');
            } else {
                setPhase('discarded');
            }
            settle(result);
        }).catch((error: unknown) => {
            fail(error);
        });
    }, [ api, item, job, phase, settle, fail ]);

    useEffect(() => () => {
        abortControllerRef.current?.abort();
    }, []);

    const handlePause = useCallback(() => {
        abortControllerRef.current?.abort();
        setPhase('paused');
        settle({ status: 'paused', bytes: progress?.bytesDownloaded ?? 0 });
    }, [ progress, settle ]);

    const handleDiscard = useCallback(() => {
        abortControllerRef.current?.abort();
        setPhase('discarded');
        void discardLocalAndServerDownload(api, itemId, jobId)
            .catch(() => undefined)
            .finally(() => {
                settle({ status: 'discarded' });
            });
    }, [ api, itemId, jobId, settle ]);

    const handleActionsKeyDown = useCallback((event: KeyboardEvent<HTMLDivElement>) => {
        const keys = [ 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown' ];
        if (!keys.includes(event.key) || !actionsRef.current) {
            return;
        }
        const buttons = Array.from(actionsRef.current.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));
        if (buttons.length < 2) {
            return;
        }
        const currentIndex = buttons.indexOf(document.activeElement as HTMLButtonElement);
        if (currentIndex === -1) {
            return;
        }
        event.preventDefault();
        const delta = event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 1;
        const nextIndex = (currentIndex + delta + buttons.length) % buttons.length;
        buttons[nextIndex].focus();
    }, []);

    const isActive = phase === 'preparing' || phase === 'downloading';
    const progressPercent = getProgressPercent(phase, progress);
    const statusText = getStatusMessage(phase, job, progress, errorMessage, nativeHandedOff);

    return (
        <Dialog
            open
            fullScreen={layoutManager.tv}
            maxWidth='sm'
            fullWidth
            onClose={isActive ? handlePause : handleClose}
            aria-labelledby='offline-download-dialog-title'
        >
            <DialogTitle id='offline-download-dialog-title'>
                {globalize.translate('OfflineDownloadTitle')}
            </DialogTitle>
            <DialogContent>
                <Stack spacing={2} sx={{ pt: 1 }}>
                    <Typography variant='body1'>
                        {item.Name}
                    </Typography>
                    <Typography variant='body2' color={phase === 'failed' ? 'error' : 'text.secondary'}>
                        {statusText}
                    </Typography>
                    {isActive && (
                        <LinearProgress
                            variant={progressPercent !== undefined ? 'determinate' : 'indeterminate'}
                            value={progressPercent}
                        />
                    )}
                </Stack>
            </DialogContent>
            <DialogActions ref={actionsRef} onKeyDown={handleActionsKeyDown}>
                {isActive ? (
                    <>
                        <Button
                            variant='outlined'
                            color='error'
                            onClick={handleDiscard}
                            sx={FOCUS_SX}
                        >
                            {globalize.translate('OfflineDownloadDiscard')}
                        </Button>
                        <Button
                            variant='contained'
                            // eslint-disable-next-line jsx-a11y/no-autofocus -- Dialog primary action needs immediate focus for keyboard/TV remote users.
                            autoFocus
                            onClick={handlePause}
                            sx={FOCUS_SX}
                        >
                            {globalize.translate('ButtonPause')}
                        </Button>
                    </>
                ) : (
                    <Button
                        variant='contained'
                        // eslint-disable-next-line jsx-a11y/no-autofocus -- Dialog close button needs immediate focus for keyboard/TV remote users.
                        autoFocus
                        onClick={handleClose}
                        sx={FOCUS_SX}
                    >
                        {globalize.translate('ButtonClose')}
                    </Button>
                )}
            </DialogActions>
        </Dialog>
    );
};

export function openOfflineDownloadDialog(
    api: Api,
    item: BaseItemDto,
    initialJob: OfflineDownloadJob
): Promise<ResumableDownloadResult> {
    return new Promise<ResumableDownloadResult>((resolve) => {
        const container = document.createElement('div');
        document.body.appendChild(container);
        const state: { unmount?: () => void } = {};

        const cleanup = () => {
            state.unmount?.();
            container.remove();
        };

        state.unmount = renderComponent(
            OfflineDownloadDialog,
            {
                api,
                item,
                initialJob,
                onClose: (result) => {
                    cleanup();
                    resolve(result);
                }
            },
            container
        );
    });
}

export default OfflineDownloadDialog;

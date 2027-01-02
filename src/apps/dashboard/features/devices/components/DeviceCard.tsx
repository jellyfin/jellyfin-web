import React, { useCallback, useMemo, useState } from 'react';
import type { SessionInfoDto } from '@jellyfin/sdk/lib/generated-client/models/session-info-dto';
import { getImageApi } from '@jellyfin/sdk/lib/utils/api/image-api';
import Typography from '@mui/material/Typography';
import Avatar from '@mui/material/Avatar';
import Card from '@mui/material/Card';
import CardMedia from '@mui/material/CardMedia';
import { getDeviceIcon } from 'utils/image';
import Stack from '@mui/material/Stack';
import getNowPlayingName from '../../sessions/utils/getNowPlayingName';
import getSessionNowPlayingTime from '../../sessions/utils/getSessionNowPlayingTime';
import getNowPlayingImageUrl from '../../sessions/utils/getNowPlayingImageUrl';
import { getDefaultBackgroundClass } from 'components/cardbuilder/utils/builder';
import Comment from '@mui/icons-material/Comment';
import PlayArrow from '@mui/icons-material/PlayArrow';
import Pause from '@mui/icons-material/Pause';
import Stop from '@mui/icons-material/Stop';
import Info from '@mui/icons-material/Info';
import LinearProgress from '@mui/material/LinearProgress';
import IconButton from '@mui/material/IconButton';
import SimpleAlert from 'components/SimpleAlert';
import playMethodHelper from 'components/playback/playMethodHelper';
import globalize from 'lib/globalize';
import getSessionNowPlayingStreamInfo from '../../sessions/utils/getSessionNowPlayingStreamInfo';
import { useSendPlayStateCommand } from '../../sessions/api/usePlayPauseSession';
import { PlaystateCommand } from '@jellyfin/sdk/lib/generated-client/models/playstate-command';
import InputDialog from 'components/InputDialog';
import { useSendMessage } from '../../sessions/api/useSendMessage';
import { useApi } from 'hooks/useApi';
import getSessionStreamDetails from '../../sessions/utils/getSessionStreamDetails';
import StreamDetailsOverlay from './StreamDetailsOverlay';

type DeviceCardProps = {
    device: SessionInfoDto;
};

const CARD_TEXT_SHADOW = '0 1px 2px rgba(0, 0, 0, 0.55)';

const ACTION_BUTTON_SX = {
    padding: 0.8,
    minWidth: 32,
    minHeight: 32,
    color: 'rgba(255, 255, 255, 0.92)',
    '&:hover': { backgroundColor: 'rgba(255, 255, 255, 0.14)' },
    '& .MuiSvgIcon-root': { fontSize: 19 }
};

const DeviceCard = ({ device }: DeviceCardProps) => {
    const [ playbackInfoTitle, setPlaybackInfoTitle ] = useState('');
    const [ playbackInfoDesc, setPlaybackInfoDesc ] = useState('');
    const [ isPlaybackInfoOpen, setIsPlaybackInfoOpen ] = useState(false);
    const [ isMessageDialogOpen, setIsMessageDialogOpen ] = useState(false);
    const { api } = useApi();
    const sendMessage = useSendMessage();
    const playStateCommand = useSendPlayStateCommand();

    const onPlayPauseSession = useCallback(() => {
        if (device.Id) {
            playStateCommand.mutate({
                sessionId: device.Id,
                command: PlaystateCommand.PlayPause
            });
        }
    }, [ device, playStateCommand ]);

    const onStopSession = useCallback(() => {
        if (device.Id) {
            playStateCommand.mutate({
                sessionId: device.Id,
                command: PlaystateCommand.Stop
            });
        }
    }, [ device, playStateCommand ]);

    const onMessageSend = useCallback((message: string) => {
        if (device.Id) {
            sendMessage.mutate({
                sessionId: device.Id,
                messageCommand: {
                    Text: message,
                    TimeoutMs: 5000
                }
            });
            setIsMessageDialogOpen(false);
        }
    }, [ sendMessage, device ]);

    const showMessageDialog = useCallback(() => {
        setIsMessageDialogOpen(true);
    }, []);

    const onMessageDialogClose = useCallback(() => {
        setIsMessageDialogOpen(false);
    }, []);

    const closePlaybackInfo = useCallback(() => {
        setIsPlaybackInfoOpen(false);
    }, []);

    const showPlaybackInfo = useCallback(() => {
        const displayPlayMethod = playMethodHelper.getDisplayPlayMethod(device);

        switch (displayPlayMethod) {
            case 'Remux':
                setPlaybackInfoTitle(globalize.translate('Remuxing'));
                setPlaybackInfoDesc(globalize.translate('RemuxHelp1') + '\n' + globalize.translate('RemuxHelp2'));
                break;
            case 'DirectStream':
                setPlaybackInfoTitle(globalize.translate('DirectStreaming'));
                setPlaybackInfoDesc(globalize.translate('DirectStreamHelp1') + '\n' + globalize.translate('DirectStreamHelp2'));
                break;
            case 'DirectPlay':
                setPlaybackInfoTitle(globalize.translate('DirectPlaying'));
                setPlaybackInfoDesc(globalize.translate('DirectPlayHelp'));
                break;
            case 'Transcode': {
                const transcodeReasons = device.TranscodingInfo?.TranscodeReasons as string[] | undefined;
                const localizedTranscodeReasons = transcodeReasons?.map(transcodeReason => globalize.translate(transcodeReason)) || [];
                setPlaybackInfoTitle(globalize.translate('Transcoding'));
                setPlaybackInfoDesc(
                    globalize.translate('MediaIsBeingConverted')
                    + '\n\n' + getSessionNowPlayingStreamInfo(device)
                    + '\n\n' + globalize.translate('LabelReasonForTranscoding')
                    + '\n' + localizedTranscodeReasons.join('\n')
                );
                break;
            }
        }

        setIsPlaybackInfoOpen(true);
    }, [ device ]);

    const nowPlayingName = useMemo(() => (
        getNowPlayingName(device)
    ), [ device ]);

    const nowPlayingImage = useMemo(() => (
        device.NowPlayingItem && getNowPlayingImageUrl(device.NowPlayingItem)
    ), [device]);

    const runningTime = useMemo(() => (
        getSessionNowPlayingTime(device)
    ), [ device ]);

    const deviceIcon = useMemo(() => (
        getDeviceIcon(device)
    ), [ device ]);

    const streamDetails = useMemo(() => (
        device.NowPlayingItem?.MediaType === 'Video' ?
            getSessionStreamDetails(device) :
            undefined
    ), [ device ]);

    const cardBackground = useMemo(() => {
        if (!nowPlayingImage) return undefined;
        if (!streamDetails) return 'rgba(0, 0, 0, 0.7)';
        return 'linear-gradient(180deg, rgba(0, 0, 0, 0.58) 0%, rgba(0, 0, 0, 0.12) 34%, rgba(0, 0, 0, 0.12) 66%, rgba(0, 0, 0, 0.64) 100%)';
    }, [ nowPlayingImage, streamDetails ]);

    const userImageUrl = useMemo(() => {
        if (!api || !device.UserId || !device.UserPrimaryImageTag) return undefined;
        return getImageApi(api).getUserImageUrl({
            Id: device.UserId,
            PrimaryImageTag: device.UserPrimaryImageTag
        });
    }, [ api, device.UserId, device.UserPrimaryImageTag ]);

    const canControl = !!device.ServerId && !!device.SupportsRemoteControl;
    const isPlayingMedia = !!device.NowPlayingItem;
    const canSendMessage = !!device.Id && (!!canControl || !!device.UserName);

    return (
        <Card sx={{ width: { xs: '100%', sm: '360px' }, display: 'flex', flexDirection: 'column' }}>
            <InputDialog
                open={isMessageDialogOpen}
                onClose={onMessageDialogClose}
                title={globalize.translate('HeaderSendMessage')}
                label={globalize.translate('LabelMessageText')}
                confirmButtonText={globalize.translate('ButtonSend')}
                onConfirm={onMessageSend}
            />
            <SimpleAlert
                open={isPlaybackInfoOpen}
                title={playbackInfoTitle}
                text={playbackInfoDesc}
                onClose={closePlaybackInfo}
            />
            <CardMedia
                sx={{
                    minHeight: 200,
                    flexGrow: 1,
                    display: 'flex'
                }}
                className={getDefaultBackgroundClass(device.Id)}
                image={nowPlayingImage || undefined}
            >
                <Stack
                    justifyContent={'space-between'}
                    flexGrow={1}
                    spacing={streamDetails ? 1 : 0}
                    sx={{
                        background: cardBackground,
                        padding: 1.5
                    }}>
                    <Stack direction='row' alignItems='flex-start' justifyContent='space-between' spacing={1}>
                        <Stack direction='row' alignItems='center' spacing={1} sx={{ minWidth: 0, flexGrow: 1 }}>
                            <img
                                src={deviceIcon}
                                style={{
                                    maxWidth: '2.25em',
                                    maxHeight: '2.25em'
                                }}
                                alt={device.DeviceName || ''}
                            />
                            <Stack sx={{ minWidth: 0 }}>
                                <Typography
                                    noWrap
                                    sx={{ fontWeight: 600, fontSize: '0.95rem', lineHeight: 1.2, textShadow: CARD_TEXT_SHADOW }}
                                >
                                    {device.DeviceName}
                                </Typography>
                                <Typography
                                    noWrap
                                    sx={{
                                        color: 'rgba(255, 255, 255, 0.82)',
                                        fontSize: '0.71rem',
                                        lineHeight: 1.25,
                                        textShadow: CARD_TEXT_SHADOW
                                    }}
                                >
                                    {device.Client + ' ' + device.ApplicationVersion}
                                </Typography>
                                {device.UserName && (
                                    <Stack direction='row' alignItems='center' spacing={0.5} sx={{ marginTop: 0.2, minWidth: 0 }}>
                                        <Avatar
                                            src={userImageUrl}
                                            alt={device.UserName}
                                            sx={{
                                                width: 17,
                                                height: 17,
                                                fontSize: '0.6rem',
                                                fontWeight: 700,
                                                backgroundColor: 'rgba(255, 255, 255, 0.2)',
                                                color: 'rgba(255, 255, 255, 0.95)',
                                                border: '1px solid rgba(255, 255, 255, 0.28)'
                                            }}
                                        >
                                            {device.UserName.charAt(0).toUpperCase()}
                                        </Avatar>
                                        <Typography
                                            noWrap
                                            sx={{
                                                color: 'rgba(255, 255, 255, 0.9)',
                                                fontSize: '0.68rem',
                                                lineHeight: 1.15,
                                                textShadow: CARD_TEXT_SHADOW
                                            }}
                                        >
                                            {device.UserName}
                                        </Typography>
                                    </Stack>
                                )}
                            </Stack>
                        </Stack>
                        {(canControl || isPlayingMedia || canSendMessage) && (
                            <Stack
                                direction='row'
                                alignItems='center'
                                spacing={0.25}
                                sx={{
                                    flexShrink: 0,
                                    borderRadius: 2,
                                    padding: 0.25,
                                    background: 'rgba(8, 12, 18, 0.42)',
                                    border: '1px solid rgba(255, 255, 255, 0.18)'
                                }}
                            >
                                {canControl && isPlayingMedia && (
                                    <>
                                        <IconButton
                                            size='small'
                                            onClick={onPlayPauseSession}
                                            title={device.PlayState?.IsPaused ? globalize.translate('Play') : globalize.translate('ButtonPause')}
                                            aria-label={device.PlayState?.IsPaused ? globalize.translate('Play') : globalize.translate('ButtonPause')}
                                            sx={ACTION_BUTTON_SX}
                                        >
                                            {device.PlayState?.IsPaused ? <PlayArrow /> : <Pause />}
                                        </IconButton>
                                        <IconButton
                                            size='small'
                                            onClick={onStopSession}
                                            title={globalize.translate('ButtonStop')}
                                            aria-label={globalize.translate('ButtonStop')}
                                            sx={ACTION_BUTTON_SX}
                                        >
                                            <Stop />
                                        </IconButton>
                                    </>
                                )}
                                {isPlayingMedia && (
                                    <IconButton
                                        size='small'
                                        onClick={showPlaybackInfo}
                                        title={globalize.translate('ButtonInfo')}
                                        aria-label={globalize.translate('ButtonInfo')}
                                        sx={ACTION_BUTTON_SX}
                                    >
                                        <Info />
                                    </IconButton>
                                )}
                                {canSendMessage && (
                                    <IconButton
                                        size='small'
                                        onClick={showMessageDialog}
                                        title={globalize.translate('SendMessage')}
                                        aria-label={globalize.translate('SendMessage')}
                                        sx={ACTION_BUTTON_SX}
                                    >
                                        <Comment />
                                    </IconButton>
                                )}
                            </Stack>
                        )}
                    </Stack>
                    {streamDetails && <StreamDetailsOverlay details={streamDetails} />}
                    <Stack direction='row' alignItems={'end'}>
                        <Stack flexGrow={1}>
                            {nowPlayingName.image ? (
                                <img
                                    src={nowPlayingName.image}
                                    style={{
                                        maxHeight: '24px',
                                        maxWidth: '130px',
                                        alignSelf: 'flex-start'
                                    }}
                                    alt='Media Icon'
                                />
                            ) : (
                                <Typography>{nowPlayingName.topText}</Typography>
                            )}
                            <Typography>{nowPlayingName.bottomText}</Typography>
                        </Stack>
                        {device.NowPlayingItem && (
                            <Typography>{runningTime.start} / {runningTime.end}</Typography>
                        )}
                    </Stack>
                </Stack>
            </CardMedia>
            {(device.PlayState?.PositionTicks != null && device.NowPlayingItem?.RunTimeTicks != null) && (
                <LinearProgress
                    variant='buffer'
                    value={(device.PlayState.PositionTicks / device.NowPlayingItem.RunTimeTicks) * 100}
                    valueBuffer={device.TranscodingInfo?.CompletionPercentage || 0}
                    sx={{
                        '& .MuiLinearProgress-dashed': {
                            animation: 'none',
                            backgroundImage: 'none',
                            backgroundColor: 'background.paper'
                        },
                        '& .MuiLinearProgress-bar2': {
                            backgroundColor: '#dd4919'
                        }
                    }}
                />
            )}
        </Card>
    );
};

export default DeviceCard;

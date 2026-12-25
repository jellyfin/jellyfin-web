import { ImageType } from '@jellyfin/sdk/lib/generated-client/models/image-type';
import type { SessionInfoDto } from '@jellyfin/sdk/lib/generated-client/models/session-info-dto';
import { TaskState } from '@jellyfin/sdk/lib/generated-client/models/task-state';
import { getImageApi } from '@jellyfin/sdk/lib/utils/api/image-api';
import Insights from '@mui/icons-material/Insights';
import PlayCircleOutline from '@mui/icons-material/PlayCircleOutline';
import Sync from '@mui/icons-material/Sync';
import Avatar from '@mui/material/Avatar';
import Badge from '@mui/material/Badge';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Divider from '@mui/material/Divider';
import IconButton from '@mui/material/IconButton';
import LinearProgress from '@mui/material/LinearProgress';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Popover from '@mui/material/Popover';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import React, { useCallback, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import useLiveSessions from 'hooks/api/useLiveSessions';
import useLiveTasks from 'hooks/api/useLiveTasks';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';
import { getSessionsSummary, type SessionSummaryItem } from 'utils/sessionsSummary';

export const ID = 'app-status-menu';

const getSessionProgress = (session: SessionInfoDto) => {
    const position = session.PlayState?.PositionTicks;
    const runtime = session.NowPlayingItem?.RunTimeTicks;
    if (position == null || !runtime) return undefined;

    return Math.min(100, Math.max(0, (position / runtime) * 100));
};

const StatusProgressWheel = ({ value }: { value: number }) => (
    <Box
        role='img'
        aria-label={globalize.translate('LabelPercentWatched', Math.round(value))}
        sx={{ position: 'relative', display: 'inline-flex' }}
    >
        <CircularProgress
            variant='determinate'
            value={value}
            size={26}
            thickness={4}
        />
        <Box
            sx={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
            }}
        >
            <Typography sx={{ fontSize: 8, fontWeight: 700, lineHeight: 1 }}>
                {Math.round(value)}
            </Typography>
        </Box>
    </Box>
);

const StatusMenuContent = () => {
    const navigate = useNavigate();
    const { api } = useApi();
    const { data: sessions } = useLiveSessions();
    const { data: tasks } = useLiveTasks({ isHidden: false });
    const [ anchorEl, setAnchorEl ] = useState<null | HTMLElement>(null);
    const isOpen = Boolean(anchorEl);

    const summary = useMemo(() => getSessionsSummary(sessions), [sessions]);
    const runningTasks = useMemo(() => (
        (tasks ?? []).filter(task => (
            !task.IsHidden && task.State && task.State !== TaskState.Idle
        ))
    ), [tasks]);

    const onOpen = useCallback((event: React.MouseEvent<HTMLElement>) => {
        setAnchorEl(event.currentTarget);
    }, []);

    const onClose = useCallback(() => {
        setAnchorEl(null);
    }, []);

    const onOpenDashboard = useCallback(() => {
        onClose();
        navigate('/dashboard');
    }, [ navigate, onClose ]);

    const hasActivity = summary.streamCount > 0 || runningTasks.length > 0;

    const getPoster = (item: SessionSummaryItem) => {
        const nowPlaying = item.session.NowPlayingItem;
        if (!api || !nowPlaying) return undefined;

        let imageId;
        let imageTag;

        if (nowPlaying.ImageTags?.Primary) {
            imageId = nowPlaying.Id;
            imageTag = nowPlaying.ImageTags.Primary;
        } else if (nowPlaying.SeriesPrimaryImageTag) {
            imageId = nowPlaying.SeriesId;
            imageTag = nowPlaying.SeriesPrimaryImageTag;
        } else if (nowPlaying.AlbumPrimaryImageTag) {
            imageId = nowPlaying.AlbumId;
            imageTag = nowPlaying.AlbumPrimaryImageTag;
        } else if (nowPlaying.ParentPrimaryImageTag) {
            imageId = nowPlaying.ParentPrimaryImageItemId;
            imageTag = nowPlaying.ParentPrimaryImageTag;
        }

        if (!imageId || !imageTag) return undefined;

        return getImageApi(api).getItemImageUrlById(imageId, ImageType.Primary, {
            tag: imageTag,
            maxWidth: 80,
            maxHeight: 120
        });
    };

    return (
        <>
            <Tooltip title={globalize.translate('LabelServerStatus')}>
                <IconButton
                    size='large'
                    color='inherit'
                    aria-label={globalize.translate('LabelServerStatus')}
                    aria-controls={ID}
                    aria-haspopup='true'
                    aria-expanded={isOpen}
                    onClick={onOpen}
                >
                    <Badge
                        color={summary.transcodeCount > 0 ? 'warning' : 'primary'}
                        badgeContent={summary.streamCount || undefined}
                        variant={summary.streamCount ? 'standard' : 'dot'}
                        invisible={!hasActivity}
                    >
                        <Insights />
                    </Badge>
                </IconButton>
            </Tooltip>

            <Popover
                id={ID}
                open={isOpen}
                anchorEl={anchorEl}
                onClose={onClose}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                transformOrigin={{ vertical: 'top', horizontal: 'right' }}
                slotProps={{
                    paper: {
                        sx: {
                            width: 360,
                            maxWidth: 'calc(100vw - 2em)',
                            maxHeight: 'min(32em, calc(100vh - 5em))'
                        }
                    }
                }}
            >
                <Box sx={{ padding: 2, paddingBottom: 1 }}>
                    <Stack direction='row' alignItems='center' spacing={1}>
                        <Box
                            component='span'
                            sx={{
                                width: 7,
                                height: 7,
                                borderRadius: '50%',
                                backgroundColor: hasActivity ? 'success.main' : 'text.disabled',
                                boxShadow: hasActivity ? '0 0 8px rgba(76, 217, 137, 0.8)' : 'none'
                            }}
                        />
                        <Typography variant='h3' component='h2'>
                            {globalize.translate('LabelServerStatus')}
                        </Typography>
                    </Stack>
                    <Typography variant='body2' color='text.secondary'>
                        {summary.streamCount ?
                            globalize.translate('LabelStreamsPlaying', summary.streamCount) :
                            globalize.translate('LabelNothingPlaying')}
                    </Typography>
                </Box>

                <Divider />

                <Box sx={{ padding: '0.5em 1em 0' }}>
                    <Typography variant='overline' color='text.secondary'>
                        {globalize.translate('HeaderNowPlaying')}
                    </Typography>
                </Box>

                {summary.items.length > 0 ? (
                    <List dense disablePadding>
                        {summary.items.map(item => (
                            <ListItemButton
                                key={item.id}
                                onClick={onOpenDashboard}
                            >
                                <ListItemIcon sx={{ minWidth: 46 }}>
                                    <Avatar
                                        variant='rounded'
                                        src={getPoster(item)}
                                        alt=''
                                        sx={{
                                            width: 34,
                                            height: 50,
                                            bgcolor: 'action.selected'
                                        }}
                                    >
                                        <PlayCircleOutline
                                            fontSize='small'
                                            color={item.isTranscode ? 'warning' : 'success'}
                                        />
                                    </Avatar>
                                </ListItemIcon>
                                <ListItemText
                                    primary={item.title}
                                    secondary={[ item.user, item.device ].filter(Boolean).join(' · ')}
                                    slotProps={{
                                        primary: { noWrap: true },
                                        secondary: { noWrap: true }
                                    }}
                                />
                                <Stack
                                    alignItems='flex-end'
                                    spacing={0.25}
                                    sx={{ marginLeft: 1, flexShrink: 0 }}
                                >
                                    <Typography
                                        variant='caption'
                                        color={item.isTranscode ? 'warning.main' : 'success.main'}
                                    >
                                        {item.method}
                                    </Typography>
                                    {getSessionProgress(item.session) != null && (
                                        <StatusProgressWheel value={getSessionProgress(item.session) ?? 0} />
                                    )}
                                </Stack>
                            </ListItemButton>
                        ))}
                    </List>
                ) : (
                    <Typography
                        variant='body2'
                        color='text.secondary'
                        sx={{ padding: '0.25em 2em 1em' }}
                    >
                        {globalize.translate('MessageServerQuiet')}
                    </Typography>
                )}

                {runningTasks.length > 0 && (
                    <>
                        <Divider />
                        <Box sx={{ padding: '0.5em 1em 0' }}>
                            <Typography variant='overline' color='text.secondary'>
                                {globalize.translate('HeaderRunningTasks')}
                            </Typography>
                        </Box>
                        <Stack spacing={1} sx={{ padding: '0.25em 1.5em 1em' }}>
                            {runningTasks.slice(0, 3).map(task => (
                                <Box key={task.Id ?? task.Name}>
                                    <Stack direction='row' alignItems='center' spacing={0.75}>
                                        <Sync fontSize='small' color='primary' />
                                        <Typography variant='body2' noWrap sx={{ flexGrow: 1 }}>
                                            {task.Name}
                                        </Typography>
                                        {task.CurrentProgressPercentage != null && (
                                            <Typography variant='caption' color='text.secondary'>
                                                {globalize.translate('LabelTaskProgress', Math.round(task.CurrentProgressPercentage))}
                                            </Typography>
                                        )}
                                    </Stack>
                                    <LinearProgress
                                        variant={task.CurrentProgressPercentage != null ? 'determinate' : 'indeterminate'}
                                        value={task.CurrentProgressPercentage ?? undefined}
                                        sx={{ marginTop: 0.5 }}
                                    />
                                </Box>
                            ))}
                        </Stack>
                    </>
                )}

                <Divider />
                <Box sx={{ padding: 1 }}>
                    <Button
                        fullWidth
                        variant='text'
                        onClick={onOpenDashboard}
                    >
                        {globalize.translate('ButtonOpenDashboard')}
                    </Button>
                </Box>
            </Popover>
        </>
    );
};

const StatusMenu = () => {
    const { user } = useApi();

    if (!user?.Policy?.IsAdministrator) return null;

    return <StatusMenuContent />;
};

export default StatusMenu;

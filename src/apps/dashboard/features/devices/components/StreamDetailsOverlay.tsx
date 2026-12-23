import React from 'react';
import type { SessionStreamDetailTrack, SessionStreamDetails } from '../../sessions/utils/getSessionStreamDetails';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import GraphicEqOutlined from '@mui/icons-material/GraphicEqOutlined';
import MovieOutlined from '@mui/icons-material/MovieOutlined';
import RouterOutlined from '@mui/icons-material/RouterOutlined';

const MODE_STYLES: Record<SessionStreamDetailTrack['modeKind'], { backgroundColor: string; color: string }> = {
    copy: { backgroundColor: 'rgba(255, 255, 255, 0.14)', color: 'rgba(255, 255, 255, 0.9)' },
    hardware: { backgroundColor: 'rgba(65, 207, 179, 0.22)', color: '#b8f7e8' },
    software: { backgroundColor: 'rgba(241, 183, 109, 0.22)', color: '#ffd6a3' },
    transcode: { backgroundColor: 'rgba(241, 183, 109, 0.22)', color: '#ffd6a3' }
};

const TEXT_SHADOW = '0 1px 2px rgba(0, 0, 0, 0.55)';

const TRACK_VALUE_SX = {
    minWidth: 0,
    color: 'rgba(255, 255, 255, 0.93)',
    fontSize: '0.68rem',
    lineHeight: '16px',
    overflowWrap: 'anywhere',
    textShadow: TEXT_SHADOW
} as const;

type StreamTrackProps = {
    track: SessionStreamDetailTrack;
};

const StreamTrack = ({ track }: StreamTrackProps) => (
    <Stack direction='row' alignItems='flex-start' spacing={0.6} sx={{ minWidth: 0 }}>
        <Stack
            direction='row'
            alignItems='center'
            spacing={0.35}
            sx={{ flexShrink: 0, color: 'rgba(255, 255, 255, 0.94)', minHeight: 17 }}
        >
            {track.kind === 'video' ? (
                <MovieOutlined sx={{ fontSize: 14, opacity: 0.9 }} aria-label={track.label} />
            ) : (
                <GraphicEqOutlined sx={{ fontSize: 14, opacity: 0.9 }} aria-label={track.label} />
            )}
            <Typography
                component='span'
                variant='caption'
                sx={{ fontSize: '0.67rem', fontWeight: 700, letterSpacing: 0.15, textShadow: TEXT_SHADOW }}
            >
                {track.label}
            </Typography>
        </Stack>
        <Box
            component='span'
            sx={{
                flexShrink: 0,
                display: 'inline-flex',
                alignItems: 'center',
                minHeight: 17,
                borderRadius: 0.75,
                padding: '0 4px',
                fontSize: '0.59rem',
                fontWeight: 700,
                lineHeight: 1.5,
                border: '1px solid rgba(255, 255, 255, 0.1)',
                ...MODE_STYLES[track.modeKind]
            }}
        >
            {track.mode}
        </Box>
        <Stack spacing={0.15} sx={{ minWidth: 0 }}>
            <Typography component='span' variant='caption' sx={TRACK_VALUE_SX}>
                {track.source}
            </Typography>
            {track.target && (
                <Stack direction='row' alignItems='flex-start' spacing={0.35}>
                    <Typography
                        component='span'
                        variant='caption'
                        aria-hidden='true'
                        sx={{ ...TRACK_VALUE_SX, color: '#9ceeff', fontWeight: 700 }}
                    >
                        →
                    </Typography>
                    <Typography
                        component='span'
                        variant='caption'
                        sx={{ ...TRACK_VALUE_SX, color: '#b8f7e8' }}
                    >
                        {track.target}
                    </Typography>
                </Stack>
            )}
        </Stack>
    </Stack>
);

type StreamDetailsOverlayProps = {
    details: SessionStreamDetails;
};

const StreamDetailsOverlay = ({ details }: StreamDetailsOverlayProps) => (
    <Box
        sx={{
            alignSelf: 'stretch',
            display: 'flex',
            flexDirection: 'column',
            gap: 0.5,
            padding: '7px 9px',
            borderRadius: 1.5,
            background: 'linear-gradient(135deg, rgba(8, 12, 18, 0.34), rgba(8, 12, 18, 0.22))',
            border: '1px solid rgba(255, 255, 255, 0.22)',
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.14), inset 0 1px 0 rgba(255, 255, 255, 0.08)',
            backdropFilter: 'blur(8px) saturate(1.15)',
            WebkitBackdropFilter: 'blur(8px) saturate(1.15)',
            color: 'common.white',
            minWidth: 0
        }}
    >
        <Stack direction='row' justifyContent='space-between' alignItems='center' spacing={1}>
            <Stack direction='row' alignItems='center' spacing={0.5} sx={{ minWidth: 0 }}>
                <Box
                    component='span'
                    sx={{
                        width: 5,
                        height: 5,
                        borderRadius: '50%',
                        backgroundColor: '#57d8ff',
                        boxShadow: '0 0 7px rgba(87, 216, 255, 0.9)',
                        flexShrink: 0
                    }}
                />
                <Typography
                    component='span'
                    variant='caption'
                    sx={{ color: '#9ceeff', fontSize: '0.7rem', fontWeight: 700, letterSpacing: 0.15, textShadow: TEXT_SHADOW }}
                >
                    {details.method}
                </Typography>
            </Stack>
            {details.connection && (
                <Stack direction='row' alignItems='center' spacing={0.35} sx={{ flexShrink: 1, minWidth: 0 }}>
                    <RouterOutlined sx={{ fontSize: 13, color: 'rgba(255, 255, 255, 0.78)', flexShrink: 0 }} />
                    <Typography
                        component='span'
                        variant='caption'
                        noWrap
                        sx={{
                            color: 'rgba(255, 255, 255, 0.82)',
                            fontSize: '0.65rem',
                            textShadow: TEXT_SHADOW
                        }}
                    >
                        {details.connection}{details.endpoint ? ` · ${details.endpoint}` : ''}
                    </Typography>
                </Stack>
            )}
        </Stack>
        {details.video && <StreamTrack track={details.video} />}
        {details.audio && <StreamTrack track={details.audio} />}
        {details.meta.length > 0 && (
            <Typography
                component='span'
                variant='caption'
                sx={{
                    borderTop: '1px solid rgba(255, 255, 255, 0.16)',
                    paddingTop: 0.5,
                    color: 'rgba(255, 255, 255, 0.82)',
                    fontSize: '0.64rem',
                    lineHeight: 1.4,
                    textShadow: TEXT_SHADOW
                }}
            >
                {details.meta.join(' · ')}
            </Typography>
        )}
    </Box>
);

export default StreamDetailsOverlay;

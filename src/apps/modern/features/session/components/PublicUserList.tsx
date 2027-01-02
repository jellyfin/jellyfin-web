import type { Api } from '@jellyfin/sdk/lib/api';
import type { UserDto } from '@jellyfin/sdk/lib/generated-client/models/user-dto';
import SearchIcon from '@mui/icons-material/Search';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase, { buttonBaseClasses } from '@mui/material/ButtonBase';
import InputAdornment from '@mui/material/InputAdornment';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import React, { type FC, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';

import { useLoginAvatarSize } from '@/apps/modern/features/session/hooks/useLoginAvatarSize';
import { getSoftDisabledProps } from '@/apps/modern/utils/softDisabled';
import { VISUALLY_HIDDEN_STYLE } from '@/apps/modern/utils/visuallyHidden';
import UserAvatar from '@/components/UserAvatar';
import globalize from '@/lib/globalize';

/** How many rows of users are shown before the rest is collapsed behind the "show all" button */
const ROWS_SHOWN = 3;
/** How many grid tracks fit in the widened card at each breakpoint (see gridTemplateColumns below) */
const COLUMNS = { xs: 3, sm: 4 };
/**
 * Above this many users, the list is sorted by name and can be filtered. Scanning faces stops working at about a
 * dozen, after which people read names, and that is faster in a predictable order or by typing.
 */
export const LARGE_LIST_THRESHOLD = 12;
/** How long after typing the number of matches is announced, so every keystroke is not read out */
const ANNOUNCE_DELAY = 300;

const sortByName = (users: UserDto[]) => [ ...users ].sort((a, b) => (
    (a.Name ?? '').localeCompare(b.Name ?? '', undefined, { sensitivity: 'base', numeric: true })
));

const getMatchesMessage = (count: number) => {
    if (count === 0) return globalize.translate('MessageNoUsersMatch');
    if (count === 1) return globalize.translate('MessageUserFound');
    return globalize.translate('MessageUsersFound', count);
};

interface PublicUserItemProps {
    api?: Api
    user: UserDto
    avatarSize: number
    disabled?: boolean
    /** Returns whether the user was asked to take the focus, and forgets the request */
    takeFocusRequest: (userId?: string | null) => boolean
    onSelect: (user: UserDto) => void
}

const PublicUserItem: FC<PublicUserItemProps> = ({
    api,
    user,
    avatarSize,
    disabled,
    takeFocusRequest,
    onSelect
}) => {
    const buttonRef = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        if (takeFocusRequest(user.Id)) buttonRef.current?.focus();
    }, [ takeFocusRequest, user.Id ]);

    const onClick = () => {
        if (!disabled) onSelect(user);
    };

    return (
        <Box component='li' sx={{ width: '100%', minWidth: 0 }}>
            <ButtonBase
                ref={buttonRef}
                focusRipple
                // Says what the button does. The visible name stays part of the accessible name, so voice control
                // users can still activate it by the name they see
                aria-label={user.Name ? globalize.translate('ButtonSignInAs', user.Name) : undefined}
                {...getSoftDisabledProps(!!disabled, { hasDisabledLook: false })}
                onClick={onClick}
                sx={theme => ({
                    flexDirection: 'column',
                    gap: 1,
                    p: 1,
                    borderRadius: 2,
                    width: '100%',
                    '&:hover': {
                        bgcolor: theme.vars.palette.action.hover,
                        '@media (hover: none)': {
                            bgcolor: 'transparent'
                        }
                    },
                    // The focus background alone is too faint, so add an outline for keyboard users
                    [`&.${buttonBaseClasses.focusVisible}`]: {
                        bgcolor: theme.vars.palette.action.focus,
                        outline: `2px solid ${theme.vars.palette.primary.main}`,
                        outlineOffset: 2
                    },
                    '&[aria-disabled="true"]': {
                        cursor: 'default',
                        opacity: theme.vars.palette.action.disabledOpacity,
                        '&:hover': {
                            bgcolor: 'transparent'
                        }
                    }
                })}
            >
                <UserAvatar
                    api={api}
                    user={user}
                    size={avatarSize}
                    alt=''
                />
                <Typography
                    variant='body2'
                    noWrap
                    title={user.Name ?? undefined}
                    sx={{ width: '100%', textAlign: 'center' }}
                >
                    {user.Name}
                </Typography>
            </ButtonBase>
        </Box>
    );
};

interface PublicUserListProps {
    api?: Api
    users: UserDto[]
    disabled?: boolean
    /** The id of the user to focus when the list is mounted, e.g. to return the focus to the user that was selected */
    focusUserId?: string
    onUserSelect: (user: UserDto) => void
}

const PublicUserList: FC<PublicUserListProps> = ({
    api,
    users,
    disabled,
    focusUserId,
    onUserSelect
}) => {
    const { avatarSize, isSmUp } = useLoginAvatarSize();
    const columns = isSmUp ? COLUMNS.sm : COLUMNS.xs;
    const cap = columns * ROWS_SHOWN;
    const listId = useId();

    // Small lists keep the order of the server, which households are used to
    const isLargeList = users.length > LARGE_LIST_THRESHOLD;
    const orderedUsers = useMemo(() => (isLargeList ? sortByName(users) : users), [ isLargeList, users ]);

    const [ query, setQuery ] = useState('');
    const normalizedQuery = query.trim().toLocaleLowerCase();
    const matchingUsers = useMemo(() => (
        normalizedQuery ?
            orderedUsers.filter(user => (user.Name ?? '').toLocaleLowerCase().includes(normalizedQuery)) :
            orderedUsers
    ), [ normalizedQuery, orderedUsers ]);

    // Collapse only when more than a row would be hidden, since a button that reveals a couple of users is noise
    const canCollapse = orderedUsers.length > cap + columns;
    // Start expanded when the user to focus would be hidden, so the focus can return to them
    const [ isExpanded, setIsExpanded ] = useState(() => (
        !!focusUserId && orderedUsers.findIndex(user => user.Id === focusUserId) >= cap
    ));
    const isCollapsed = canCollapse && !isExpanded && !normalizedQuery;
    const visibleUsers = isCollapsed ? matchingUsers.slice(0, cap) : matchingUsers;
    const hasNoMatches = !!normalizedQuery && matchingUsers.length === 0;

    // The user who takes the focus when their item is mounted: the one to return to after the list was mounted,
    // or the first user revealed by "show all", so keyboard and screen reader users continue where they were and
    // hear their position in the list. The request is forgotten once fulfilled, so the user does not take the
    // focus again whenever their item is mounted again, e.g. after being filtered out and back in while typing
    const focusRequestRef = useRef(focusUserId);
    const takeFocusRequest = useCallback((userId?: string | null) => {
        if (!userId || focusRequestRef.current !== userId) return false;

        focusRequestRef.current = undefined;
        return true;
    }, []);

    useEffect(() => {
        // The items have taken the request by now (effects of children run first), unless the user is not
        // listed. Drop it, so they do not take the focus if they appear later
        focusRequestRef.current = undefined;
    }, []);

    const onShowAllClick = () => {
        focusRequestRef.current = orderedUsers[cap]?.Id ?? undefined;
        setIsExpanded(true);
    };

    const onQueryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setQuery(e.target.value);
    };

    const onQueryKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        // A single match can be picked without leaving the keyboard. Enter that confirms the composition of an
        // input method (e.g. for CJK names) is not a pick
        if (e.key === 'Enter' && !e.nativeEvent.isComposing && !disabled && matchingUsers.length === 1) {
            e.preventDefault();
            onUserSelect(matchingUsers[0]);
        }
    };

    // The number of matches is announced through a status region that stays mounted, since a change of its text
    // is announced more reliably than a region that is added with its text
    const [ announcement, setAnnouncement ] = useState('');
    const matchCount = matchingUsers.length;
    useEffect(() => {
        if (!normalizedQuery) {
            setAnnouncement('');
            return;
        }

        const timeout = setTimeout(() => setAnnouncement(getMatchesMessage(matchCount)), ANNOUNCE_DELAY);
        return () => clearTimeout(timeout);
    }, [ matchCount, normalizedQuery ]);

    return (
        <Stack spacing={2} alignItems='center' sx={{ width: '100%' }}>
            {isLargeList && (
                <TextField
                    type='search'
                    size='small'
                    label={globalize.translate('LabelFindUser')}
                    value={query}
                    onChange={onQueryChange}
                    onKeyDown={onQueryKeyDown}
                    autoComplete='off'
                    sx={{ width: '100%', maxWidth: '25rem' }}
                    slotProps={{
                        input: {
                            // Stays focusable and readable while a login is in progress, but can not be edited
                            readOnly: disabled,
                            startAdornment: (
                                <InputAdornment position='start'>
                                    <SearchIcon fontSize='small' aria-hidden />
                                </InputAdornment>
                            )
                        },
                        // autoCapitalize is passed through to the input element, since TextField would put it on
                        // the root element where it has no effect
                        htmlInput: { 'aria-controls': listId, autoCapitalize: 'off' }
                    }}
                />
            )}

            <Box
                component='ul'
                id={listId}
                // Safari drops the list semantics (and VoiceOver the item count) once the bullets are removed with
                // list-style: none, unless the role is stated explicitly
                role='list'
                aria-label={globalize.translate('HeaderUsers')}
                sx={{
                    display: 'grid',
                    // Fixed-width tracks with auto-fit collapse the unused tracks,
                    // so a few users are centered instead of packed to the left
                    gridTemplateColumns: {
                        xs: 'repeat(auto-fit, 5.5rem)',
                        sm: 'repeat(auto-fit, 7rem)'
                    },
                    justifyContent: 'center',
                    justifyItems: 'center',
                    gap: 2,
                    listStyle: 'none',
                    m: 0,
                    p: 0,
                    width: '100%'
                }}
            >
                {visibleUsers.map(user => (
                    <PublicUserItem
                        key={user.Id}
                        api={api}
                        user={user}
                        avatarSize={avatarSize}
                        disabled={disabled}
                        takeFocusRequest={takeFocusRequest}
                        onSelect={onUserSelect}
                    />
                ))}
            </Box>

            {hasNoMatches && (
                <Typography variant='body2' color='text.secondary' textAlign='center'>
                    {globalize.translate('MessageNoUsersMatch')}
                </Typography>
            )}

            {isCollapsed && (
                <Button variant='text' disabled={disabled} onClick={onShowAllClick}>
                    {globalize.translate('ButtonShowAllUsers', orderedUsers.length)}
                </Button>
            )}

            {isLargeList && (
                <Box component='span' role='status' sx={VISUALLY_HIDDEN_STYLE}>
                    {announcement}
                </Box>
            )}
        </Stack>
    );
};

export default PublicUserList;

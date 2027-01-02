import type { Theme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';

/** The avatar size on extra small screens */
export const AVATAR_SIZE = 72;
/** The avatar size on small screens and up */
export const AVATAR_SIZE_SM = 96;

/** Returns the size of the avatars of the user list and the selected user, and whether the screen is small or larger. */
export const useLoginAvatarSize = () => {
    const isSmUp = useMediaQuery((theme: Theme) => theme.breakpoints.up('sm'));
    return { avatarSize: isSmUp ? AVATAR_SIZE_SM : AVATAR_SIZE, isSmUp };
};

import type { Api } from '@jellyfin/sdk/lib/api';
import type { UserDto } from '@jellyfin/sdk/lib/generated-client/models/user-dto';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import type { InputBaseComponentProps } from '@mui/material/InputBase';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import React, { type FC, useCallback, useEffect, useId, useRef, useState } from 'react';

import type { UserCredentials } from '@/apps/modern/features/session/api/useAuthenticateUserByName';
import type { IdentifiedError } from '@/apps/modern/features/session/hooks/useIdentifiedError';
import { useLoginAvatarSize } from '@/apps/modern/features/session/hooks/useLoginAvatarSize';
import { type LoginField, useLoginFieldErrors } from '@/apps/modern/features/session/hooks/useLoginFieldErrors';
import type { LoginFailure } from '@/apps/modern/features/session/utils/loginFailure';
import { ButtonSpinner } from '@/apps/modern/components/ButtonSpinner';
import { getSoftDisabledProps } from '@/apps/modern/utils/softDisabled';
import { VISUALLY_HIDDEN_STYLE } from '@/apps/modern/utils/visuallyHidden';
import UserAvatar from '@/components/UserAvatar';
import globalize from '@/lib/globalize';
import appSettings from '@/scripts/settings/appSettings';

/** The failure shown by the form. Its id changes with every failure, so repeated failures are announced again */
export type LoginFormError = IdentifiedError<LoginFailure>;

interface ManualLoginFormProps {
    /** The user selected from the user list, shown instead of the username field */
    user?: UserDto
    /** The api to load the avatar of the selected user with, since the user is not signed in yet */
    api?: Api
    isSubmitting?: boolean
    /** Prevents signing in, while the server can not be reached. The fields can still be filled in */
    disabled?: boolean
    error?: LoginFormError
    onSubmit: (credentials: UserCredentials) => void
    /**
     * Shows a button to return to the user list when provided. For a selected user it is labelled as choosing
     * another user, since the person picked this user themselves and is not navigating back from anywhere.
     */
    onCancel?: () => void
}

// The default error label color has too little contrast on dark backgrounds; the red outline marks the field
const FIELD_SX = { '& .MuiInputLabel-root.Mui-error': { color: 'text.secondary' } };

const HEADING_SX = {
    width: '100%',
    color: 'text.primary',
    textAlign: 'center',
    fontSize: { xs: '1.25rem', sm: '1.5rem' },
    // Long names wrap instead of being cut off, but are limited to two lines so the form stays in place
    overflowWrap: 'anywhere',
    display: '-webkit-box',
    WebkitLineClamp: 2,
    WebkitBoxOrient: 'vertical',
    overflow: 'hidden'
} as const;

const ManualLoginForm: FC<ManualLoginFormProps> = ({
    user,
    api,
    isSubmitting,
    disabled,
    error,
    onSubmit,
    onCancel
}) => {
    const isUserSelected = !!user;
    const [ username, setUsername ] = useState(user?.Name ?? '');
    const [ password, setPassword ] = useState('');
    const [ rememberMe, setRememberMe ] = useState(() => appSettings.enableAutoLogin());
    const formRef = useRef<HTMLFormElement>(null);
    const usernameRef = useRef<HTMLInputElement>(null);
    const passwordRef = useRef<HTMLInputElement>(null);
    const errorId = useId();
    const headingId = useId();
    const { avatarSize } = useLoginAvatarSize();

    const clearPassword = useCallback(() => setPassword(''), []);
    const {
        isUsernameInvalid,
        isPasswordInvalid,
        isAnnouncedByField: isErrorAnnouncedByField,
        markFieldEdited
    } = useLoginFieldErrors({ error, isUserSelected, formRef, passwordRef, onCredentialsError: clearPassword });

    useEffect(() => {
        // Focus the password when the user was selected, since there is no username to enter
        (isUserSelected ? passwordRef : usernameRef).current?.focus();
    }, [ isUserSelected ]);

    const getChangeHandler = (field: LoginField, setValue: (value: string) => void) => (
        (e: React.ChangeEvent<HTMLInputElement>) => {
            setValue(e.target.value);
            markFieldEdited(field);
        }
    );

    const onRememberMeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setRememberMe(e.target.checked);
    };

    const onFormSubmit = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        // The submit button is not disabled while submitting (to keep its focus), so guard against resubmits here.
        // Pressing enter in a field also submits the form, so the disabled state is checked here as well
        if (isSubmitting || disabled) return;

        appSettings.enableAutoLogin(rememberMe);
        onSubmit({ username, password });
    };

    // The fields stay focusable and readable while submitting, but can not be edited
    const getInputSlotProps = (isInvalid: boolean, htmlInput?: InputBaseComponentProps) => ({
        input: { readOnly: isSubmitting },
        htmlInput: {
            ...htmlInput,
            'aria-invalid': isInvalid || undefined,
            'aria-describedby': isInvalid ? errorId : undefined
        }
    });

    return (
        <form
            ref={formRef}
            onSubmit={onFormSubmit}
            aria-busy={isSubmitting || undefined}
            // Names the form after the selected user, since the heading replaces the username field
            aria-labelledby={isUserSelected ? headingId : undefined}
            // Contains the visually hidden username input
            style={{ position: 'relative' }}
        >
            <Stack spacing={2}>
                {isUserSelected && (
                    <Stack spacing={1} alignItems='center'>
                        <UserAvatar
                            api={api}
                            user={user}
                            size={avatarSize}
                            // The name is shown next to the avatar, so the image is decorative
                            alt=''
                        />
                        <Typography
                            component='h2'
                            variant='h5'
                            id={headingId}
                            title={user.Name ?? undefined}
                            sx={HEADING_SX}
                        >
                            {user.Name}
                        </Typography>
                    </Stack>
                )}

                {error && (
                    <Alert
                        // Remount on every failure, so a repeated message is announced again. An alert that turns
                        // out not to be announced by the field is remounted too, since only a mounting alert is read
                        key={`${error.id}-${isErrorAnnouncedByField ? 'field' : 'alert'}`}
                        severity='error'
                        role={isErrorAnnouncedByField ? 'none' : 'alert'}
                    >
                        <span id={errorId}>{globalize.translate(error.messageKey)}</span>
                    </Alert>
                )}

                {isUserSelected ? (
                    // Lets password managers match the saved password to the selected user. The submitted
                    // username comes from the selected user, not from this input. Password managers skip inputs
                    // that are hidden with display: none or type='hidden', so it is clipped instead.
                    <input
                        type='text'
                        name='username'
                        autoComplete='username'
                        value={username}
                        readOnly
                        tabIndex={-1}
                        aria-hidden='true'
                        style={VISUALLY_HIDDEN_STYLE}
                    />
                ) : (
                    <TextField
                        id='txtManualName'
                        label={globalize.translate('LabelUsername')}
                        value={username}
                        onChange={getChangeHandler('username', setUsername)}
                        autoComplete='username'
                        inputRef={usernameRef}
                        error={isUsernameInvalid}
                        // autoCapitalize is passed through to the input element, since TextField would put it on
                        // the root element where it has no effect
                        slotProps={getInputSlotProps(isUsernameInvalid, { autoCapitalize: 'off' })}
                        sx={FIELD_SX}
                        required
                    />
                )}

                <TextField
                    id='txtManualPassword'
                    type='password'
                    label={globalize.translate('LabelPassword')}
                    value={password}
                    onChange={getChangeHandler('password', setPassword)}
                    autoComplete='current-password'
                    inputRef={passwordRef}
                    error={isPasswordInvalid}
                    slotProps={getInputSlotProps(isPasswordInvalid)}
                    sx={FIELD_SX}
                />

                <FormControlLabel
                    control={
                        <Checkbox
                            checked={rememberMe}
                            onChange={onRememberMeChange}
                            disabled={isSubmitting}
                        />
                    }
                    label={globalize.translate('LabelKeepMeSignedIn')}
                    sx={{ ml: '-11px' }}
                />

                <Button
                    type='submit'
                    size='large'
                    color='primary'
                    // Nothing can be done without a server, so the button is really disabled
                    disabled={disabled}
                    {...getSoftDisabledProps(!!isSubmitting, { hasDisabledLook: false })}
                    startIcon={isSubmitting ? <ButtonSpinner /> : undefined}
                >
                    {globalize.translate('ButtonSignIn')}
                </Button>

                {onCancel && (
                    <Button
                        variant='text'
                        size='large'
                        // Leaving the form would not abandon the login in progress, so it waits for the outcome
                        disabled={isSubmitting}
                        onClick={onCancel}
                    >
                        {globalize.translate(isUserSelected ? 'ButtonChooseAnotherUser' : 'ButtonBack')}
                    </Button>
                )}
            </Stack>
        </form>
    );
};

export default ManualLoginForm;

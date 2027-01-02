import { type RefObject, useEffect, useState } from 'react';

import type { IdentifiedError } from '@/apps/modern/features/session/hooks/useIdentifiedError';
import type { LoginFailure } from '@/apps/modern/features/session/utils/loginFailure';

export type LoginField = 'username' | 'password';

interface UseLoginFieldErrorsOptions {
    error?: IdentifiedError<LoginFailure>
    /** Whether the username is of a selected user, so it is not a field that can be invalid */
    isUserSelected: boolean
    formRef: RefObject<HTMLFormElement>
    passwordRef: RefObject<HTMLInputElement>
    /** Called for every credentials error, to clear the password. Must keep its identity */
    onCredentialsError: () => void
}

/**
 * Tracks which fields are invalid for the error of the form, and how the error is announced. Credential errors
 * mark the fields invalid until their value is edited, clear the password and move the focus to the password.
 */
export const useLoginFieldErrors = ({
    error,
    isUserSelected,
    formRef,
    passwordRef,
    onCredentialsError
}: UseLoginFieldErrorsOptions) => {
    // The error each field was last edited for, so a field is no longer invalid once its value changes
    const [ editedFieldErrorIds, setEditedFieldErrorIds ] = useState<Partial<Record<LoginField, number>>>({});
    // The credentials error that arrived while the focus was outside the form, so the password field can not
    // announce it
    const [ unfocusedErrorId, setUnfocusedErrorId ] = useState<number>();

    const currentErrorId = error?.id;
    const hasCredentialsError = error?.kind === 'credentials';

    useEffect(() => {
        if (currentErrorId === undefined || !hasCredentialsError) return;

        onCredentialsError();
        // Only move the focus when it is still in the form, so it is not pulled away from where the user moved it
        const activeElement = document.activeElement;
        if (!activeElement || activeElement === document.body || formRef.current?.contains(activeElement)) {
            passwordRef.current?.focus();
        } else {
            setUnfocusedErrorId(currentErrorId);
        }
    }, [ currentErrorId, formRef, hasCredentialsError, onCredentialsError, passwordRef ]);

    return {
        // The username of a selected user is not shown as a field, and is unlikely to be the invalid part anyway
        isUsernameInvalid: hasCredentialsError && !isUserSelected && editedFieldErrorIds.username !== currentErrorId,
        isPasswordInvalid: hasCredentialsError && editedFieldErrorIds.password !== currentErrorId,
        // The focused password field announces credentials errors through its description. When the focus was left
        // elsewhere, the alert announces the error instead
        isAnnouncedByField: hasCredentialsError && unfocusedErrorId !== currentErrorId,
        markFieldEdited: (field: LoginField) => {
            setEditedFieldErrorIds(ids => ({ ...ids, [field]: currentErrorId }));
        }
    };
};

import { act, renderHook } from '@testing-library/react';
import type { RefObject } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { IdentifiedError } from '@/apps/modern/features/session/hooks/useIdentifiedError';
import { useLoginFieldErrors } from '@/apps/modern/features/session/hooks/useLoginFieldErrors';
import type { LoginFailure } from '@/apps/modern/features/session/utils/loginFailure';

type Error = IdentifiedError<LoginFailure>;

const CREDENTIALS_ERROR: Error = { kind: 'credentials', messageKey: 'MessageIncorrectUsernameOrPassword', id: 1 };
const NEXT_CREDENTIALS_ERROR: Error = { ...CREDENTIALS_ERROR, id: 2 };
const CONNECTION_ERROR: Error = { kind: 'connection', messageKey: 'MessageServerUnreachable', id: 3 };

let form: HTMLFormElement;
let password: HTMLInputElement;
let outside: HTMLButtonElement;
const onCredentialsError = vi.fn();

const renderErrors = (initial: { error?: Error, isUserSelected?: boolean } = {}) => {
    // Refs keep their identity, like the ones of a component
    const formRef = { current: form } as RefObject<HTMLFormElement>;
    const passwordRef = { current: password } as RefObject<HTMLInputElement>;
    return renderHook(
        (props: { error?: Error, isUserSelected?: boolean }) => useLoginFieldErrors({
            isUserSelected: false,
            formRef,
            passwordRef,
            onCredentialsError,
            ...props
        }),
        { initialProps: initial }
    );
};

describe('useLoginFieldErrors', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        form = document.createElement('form');
        password = document.createElement('input');
        form.append(password);
        outside = document.createElement('button');
        document.body.append(form, outside);
    });

    afterEach(() => {
        form.remove();
        outside.remove();
    });

    it('marks nothing invalid without an error', () => {
        const { result } = renderErrors();

        expect(result.current).toMatchObject({ isUsernameInvalid: false, isPasswordInvalid: false, isAnnouncedByField: false });
        expect(onCredentialsError).not.toHaveBeenCalled();
    });

    it('does not mark the fields invalid for an error that is not about the credentials', () => {
        const { result } = renderErrors({ error: CONNECTION_ERROR });

        expect(result.current).toMatchObject({ isUsernameInvalid: false, isPasswordInvalid: false, isAnnouncedByField: false });
        expect(onCredentialsError).not.toHaveBeenCalled();
        expect(password).not.toHaveFocus();
    });

    it('does not mark the username of a selected user invalid', () => {
        const { result } = renderErrors({ error: CREDENTIALS_ERROR, isUserSelected: true });

        expect(result.current).toMatchObject({ isUsernameInvalid: false, isPasswordInvalid: true });
    });

    it('is no longer invalid in a field once it is edited, until the next error', () => {
        const { result, rerender } = renderErrors({ error: CREDENTIALS_ERROR });

        act(() => result.current.markFieldEdited('password'));
        expect(result.current).toMatchObject({ isUsernameInvalid: true, isPasswordInvalid: false });
        act(() => result.current.markFieldEdited('username'));
        expect(result.current).toMatchObject({ isUsernameInvalid: false, isPasswordInvalid: false });

        rerender({ error: NEXT_CREDENTIALS_ERROR });
        expect(result.current).toMatchObject({ isUsernameInvalid: true, isPasswordInvalid: true });
        expect(onCredentialsError).toHaveBeenCalledTimes(2);
    });

    it('announces a later error by the field again', () => {
        outside.focus();
        const { result, rerender } = renderErrors({ error: CREDENTIALS_ERROR });
        expect(result.current.isAnnouncedByField).toBe(false);

        password.focus();
        rerender({ error: NEXT_CREDENTIALS_ERROR });

        expect(result.current.isAnnouncedByField).toBe(true);
    });
});

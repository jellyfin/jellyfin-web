import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { useIdentifiedError } from '@/apps/modern/features/session/hooks/useIdentifiedError';

describe('useIdentifiedError', () => {
    it('gives every error a new id, even when the message is the same', () => {
        const { result } = renderHook(() => useIdentifiedError<{ messageKey: string }>());

        act(() => result.current.showError({ messageKey: 'Message' }));
        const firstId = result.current.error?.id;
        act(() => result.current.showError({ messageKey: 'Message' }));

        expect(result.current.error).toMatchObject({ messageKey: 'Message' });
        expect(result.current.error?.id).toBeGreaterThan(firstId!);
    });

    it('does not restart the ids after the error was cleared', () => {
        const { result } = renderHook(() => useIdentifiedError<{ messageKey: string }>());

        act(() => result.current.showError({ messageKey: 'Message' }));
        const firstId = result.current.error?.id;
        act(() => result.current.clearError());
        expect(result.current.error).toBeUndefined();
        act(() => result.current.showError({ messageKey: 'Message' }));

        expect(result.current.error?.id).toBeGreaterThan(firstId!);
    });
});

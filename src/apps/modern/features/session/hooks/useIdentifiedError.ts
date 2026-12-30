import { useRef, useState } from 'react';

/** An error with the id it was shown with */
export type IdentifiedError<T> = T & { id: number };

/**
 * Holds an error with an id that is new for every error shown, so repeated errors are announced again even when
 * the message is the same. The ids never restart, not even once the error was cleared, since fields track the
 * errors they were edited for by id.
 */
export const useIdentifiedError = <T extends object>() => {
    const [ error, setError ] = useState<IdentifiedError<T>>();
    const lastIdRef = useRef(0);

    return {
        error,
        showError: (value: T) => setError({ ...value, id: ++lastIdRef.current }),
        clearError: () => setError(undefined)
    };
};

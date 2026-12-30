import type { AuthenticationResult } from '@jellyfin/sdk/lib/generated-client/models/authentication-result';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { applyAuthenticationResult } from '@/lib/jellyfin-apiclient/applyAuthenticationResult';

import { completeLogin } from '@/apps/modern/features/session/utils/completeLogin';

vi.mock('@/lib/jellyfin-apiclient/applyAuthenticationResult', () => ({
    applyAuthenticationResult: vi.fn()
}));

const SERVER_ID = 'server-id';
const RESULT: AuthenticationResult = { ServerId: SERVER_ID, AccessToken: 'token' };

describe('completeLogin', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(applyAuthenticationResult).mockResolvedValue(undefined);
    });

    it('applies the result of the expected server', async () => {
        await completeLogin(RESULT, SERVER_ID);

        expect(applyAuthenticationResult).toHaveBeenCalledWith(RESULT);
    });

    it.each([
        [ 'is missing the server id', { AccessToken: 'token' } ],
        [ 'is for a different server', { ServerId: 'other-server-id', AccessToken: 'token' } ]
    ])('rejects a result that %s', async (_, result: AuthenticationResult) => {
        await expect(completeLogin(result, SERVER_ID)).rejects.toThrow();
        expect(applyAuthenticationResult).not.toHaveBeenCalled();
    });

    it('rejects a result when the expected server is unknown', async () => {
        await expect(completeLogin(RESULT, undefined)).rejects.toThrow();
        expect(applyAuthenticationResult).not.toHaveBeenCalled();
    });

    it('rejects when the result can not be applied', async () => {
        vi.mocked(applyAuthenticationResult).mockRejectedValue(new Error('failed'));

        await expect(completeLogin(RESULT, SERVER_ID)).rejects.toThrow('failed');
    });
});

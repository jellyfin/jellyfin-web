import { createTheme, ThemeProvider } from '@mui/material/styles';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import ServerUnreachableAlert from '@/apps/modern/features/session/components/ServerUnreachableAlert';

vi.mock('@/lib/globalize', async () => (await import('@/test/mockGlobalize')).mockGlobalize());

const theme = createTheme({ cssVariables: true });
const onRetry = vi.fn();

const renderAlert = (isRetrying = false) => render(
    <ThemeProvider theme={theme}>
        <ServerUnreachableAlert isRetrying={isRetrying} onRetry={onRetry} />
    </ThemeProvider>
);

const getButton = () => screen.getByRole('button', { name: 'translated:Retry' });

describe('ServerUnreachableAlert', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('tells that the server can not be reached', () => {
        renderAlert();

        expect(screen.getByRole('alert')).toHaveTextContent('translated:MessageServerUnreachable');
    });

    it('retries when the button is clicked', async () => {
        renderAlert();

        await userEvent.click(getButton());

        expect(onRetry).toHaveBeenCalledOnce();
    });

    it('keeps the button focusable while retrying, shown as disabled with a spinner', () => {
        const { container } = renderAlert(true);

        expect(getButton()).toHaveAttribute('aria-disabled', 'true');
        expect(getButton()).not.toBeDisabled();
        expect(container.querySelector('[role="progressbar"]')).toBeInTheDocument();
    });

    it('shows the button as available when not retrying', () => {
        const { container } = renderAlert();

        expect(getButton()).not.toHaveAttribute('aria-disabled');
        expect(container.querySelector('[role="progressbar"]')).not.toBeInTheDocument();
    });
});

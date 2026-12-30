import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import React, { type FC } from 'react';

import { ButtonSpinner } from '@/apps/modern/components/ButtonSpinner';
import { getSoftDisabledProps } from '@/apps/modern/utils/softDisabled';
import globalize from '@/lib/globalize';

interface ServerUnreachableAlertProps {
    isRetrying: boolean
    onRetry: () => void
    sx?: React.ComponentProps<typeof Alert>['sx']
}

/** Tells that the server can not be reached, with a button to try again. The button stays focusable while retrying. */
const ServerUnreachableAlert: FC<ServerUnreachableAlertProps> = ({ isRetrying, onRetry, sx }) => (
    <Alert
        severity='error'
        sx={sx}
        action={
            <Button
                color='inherit'
                size='small'
                {...getSoftDisabledProps(isRetrying)}
                startIcon={isRetrying ? <ButtonSpinner /> : undefined}
                onClick={onRetry}
            >
                {globalize.translate('Retry')}
            </Button>
        }
    >
        {globalize.translate('MessageServerUnreachable')}
    </Alert>
);

export default ServerUnreachableAlert;

import CircularProgress from '@mui/material/CircularProgress';
import React from 'react';

/**
 * The spinner of a button with an action in progress. MUI's loading prop would disable the button, so the spinner
 * is passed as the start icon instead.
 */
export const ButtonSpinner = () => <CircularProgress size={16} color='inherit' aria-hidden />;

import Grid, { type GridProps } from '@mui/material/Grid';
import React, { type FC } from 'react';

/**
 * Wrapper around the legacy MUI Grid component to suppress deprecation warnings.
 * Legacy Grid is required due to lack of CSS gap support in Jellyfin Media Player on some OSs.
 */
// eslint-disable-next-line @typescript-eslint/no-deprecated
const GridWrapper: FC<GridProps> = props => {
    return (
        // eslint-disable-next-line @typescript-eslint/no-deprecated
        <Grid {...props} />
    );
};

export default GridWrapper;

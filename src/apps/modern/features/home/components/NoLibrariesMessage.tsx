import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import React, { type FC } from 'react';
import { Link as RouterLink } from 'react-router-dom';

import globalize from '@/lib/globalize';

const LINK_START = '{{link}}';
const LINK_END = '{{/link}}';

interface NoLibrariesMessageProps {
    isAdministrator: boolean;
}

const NoLibrariesMessage: FC<NoLibrariesMessageProps> = ({ isAdministrator }) => {
    let description: React.ReactNode = globalize.translate('AskAdminToCreateLibrary');

    if (isAdministrator) {
        // The translation wraps the link text in {0} and {1}
        const text = globalize.translate('NoCreatedLibraries', LINK_START, LINK_END);
        const [ before, rest ] = text.split(LINK_START);
        const [ linkText, after ] = rest.split(LINK_END);

        description = (
            <>
                {before}
                <br />
                <Link component={RouterLink} to='/dashboard/libraries'>{linkText}</Link>
                {after}
            </>
        );
    }

    return (
        <Box className='noItemsMessage centerMessage'>
            <Typography variant='h1'>
                {globalize.translate('MessageNothingHere')}
            </Typography>
            <Typography sx={{ marginBottom: '16px' }}>
                {description}
            </Typography>
        </Box>
    );
};

export default NoLibrariesMessage;

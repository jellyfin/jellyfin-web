import { useQuery } from '@tanstack/react-query';
import React, { type FC, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import { getBrandingOptionsQuery } from '@/apps/dashboard/features/branding/api/useBrandingOptions';
import { useApi } from '@/hooks/useApi';
import { useUserSettings } from '@/hooks/useUserSettings';
import { ServerConnections } from '@/lib/jellyfin-apiclient';
import { getRequestedServerApi, resolveServerApi } from '@/lib/jellyfin-apiclient/resolveServerApi';
import events from '@/utils/events';

const SERVER_EVENTS = [ 'connected', 'localusersignedin', 'localusersignedout' ];

/**
 * The api to load the branding with: the server requested by the login page if there is one, as it is the server
 * the page is for even when the user is signed in to another one. Otherwise the api of the signed in user, or
 * before signing in the last used server.
 */
const useBrandingApi = () => {
    const { api: userApi } = useApi();
    const [ searchParams ] = useSearchParams();
    // Connecting to a server or signing in or out can change the current server without changing the page
    const [ , setVersion ] = useState(0);

    useEffect(() => {
        const update = () => setVersion(version => version + 1);
        for (const name of SERVER_EVENTS) events.on(ServerConnections, name, update);

        return () => {
            for (const name of SERVER_EVENTS) events.off(ServerConnections, name, update);
        };
    }, []);

    // Only login urls carry a server id
    const requestedId = searchParams.get('serverid');
    const requestedApi = requestedId ? getRequestedServerApi(requestedId)?.api : undefined;

    return requestedApi ?? userApi ?? resolveServerApi()?.api;
};

const CustomCss: FC = () => {
    const api = useBrandingApi();
    const { data: brandingOptions } = useQuery(getBrandingOptionsQuery(api));
    const { customCss: userCustomCss, disableCustomCss } = useUserSettings();

    return (
        <>
            {!disableCustomCss && brandingOptions?.CustomCss && (
                <style>
                    {brandingOptions.CustomCss}
                </style>
            )}
            {userCustomCss && (
                <style>
                    {userCustomCss}
                </style>
            )}
        </>
    );
};

export default CustomCss;

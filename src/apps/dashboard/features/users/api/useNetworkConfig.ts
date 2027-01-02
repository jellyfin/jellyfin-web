import { Api } from '@jellyfin/sdk';
import { useQuery } from '@tanstack/react-query';
import { useApi } from 'hooks/useApi';
import { getSystemApi } from '@jellyfin/sdk/lib/utils/api/system-api';
import type { AxiosRequestConfig } from 'axios';
import type { NetworkConfigurationDto } from '@jellyfin/sdk/lib/generated-client/models/network-configuration-dto';

const fetchNetworkConfig = async (api: Api, options?: AxiosRequestConfig) => {
    const response = await getSystemApi(api).getNetworkConfiguration(options);

    return response.data as NetworkConfigurationDto;
};

export const useNetworkConfig = () => {
    const { api } = useApi();

    return useQuery({
        queryKey: [ 'NetConfig' ],
        queryFn: ({ signal }) => fetchNetworkConfig(api!, { signal }),
        enabled: !!api
    });
};

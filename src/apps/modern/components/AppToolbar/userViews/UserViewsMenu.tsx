import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client';
import Icon from '@mui/material/Icon';
import ListItemIcon from '@mui/material/ListItemIcon/ListItemIcon';
import ListItemText from '@mui/material/ListItemText/ListItemText';
import Menu, { type MenuProps } from '@mui/material/Menu/Menu';
import MenuItem from '@mui/material/MenuItem/MenuItem';
import React, { FC } from 'react';
import { Link } from 'react-router-dom';

import LibraryIcon from 'apps/modern/components/LibraryIcon';
import { appRouter } from 'components/router/appRouter';
import type { MenuLink } from 'types/webConfig';
import { getPluginUrl } from 'utils/dashboard';

export interface PluginConfigurationPageNavItem {
    pluginConfigurationPage: {
        PluginId?: string | null;
        Name?: string;
        DisplayName?: string | null;
        MenuIcon?: string | null;
    };
}

interface UserViewsMenuProps extends MenuProps {
    userViews: (BaseItemDto | MenuLink | PluginConfigurationPageNavItem)[]
    selectedId?: string
    selectedPluginPageName?: string
    includeGlobalViews?: boolean
    onMenuClose: () => void
}

const UserViewsMenu: FC<UserViewsMenuProps> = ({
    userViews,
    selectedId,
    selectedPluginPageName,
    onMenuClose,
    ...props
}) => {
    return (
        <Menu
            {...props}
            keepMounted
            onClose={onMenuClose}
        >
            {userViews.map(navItem => {
                if ('url' in navItem) {
                    return (
                        <MenuItem
                            key={navItem.name}
                            component='a'
                            href={navItem.url}
                            target='_blank'
                            rel='noopener noreferrer'
                            onClick={onMenuClose}
                        >
                            <ListItemIcon>
                                <Icon>{navItem.icon || 'link'}</Icon>
                            </ListItemIcon>
                            <ListItemText>
                                {navItem.name}
                            </ListItemText>
                        </MenuItem>
                    );
                }

                if ('pluginConfigurationPage' in navItem) {
                    const page = navItem.pluginConfigurationPage;

                    return (
                        <MenuItem
                            key={`${page.PluginId || 'plugin'}_${page.Name || 'page'}`}
                            component={Link}
                            to={page.Name ? `/${getPluginUrl(page.Name)}` : '/dashboard'}
                            onClick={onMenuClose}
                            selected={page.Name === selectedPluginPageName}
                        >
                            <ListItemIcon>
                                <Icon>{page.MenuIcon || 'folder'}</Icon>
                            </ListItemIcon>
                            <ListItemText>
                                {page.DisplayName || page.Name || 'Plugin'}
                            </ListItemText>
                        </MenuItem>
                    );
                }

                return (
                    <MenuItem
                        key={navItem.Id}
                        component={Link}
                        to={appRouter.getRouteUrl(navItem, { context: navItem.CollectionType }).substring(1)}
                        onClick={onMenuClose}
                        selected={navItem.Id === selectedId}
                    >
                        <ListItemIcon>
                            <LibraryIcon item={navItem} />
                        </ListItemIcon>
                        <ListItemText>
                            {navItem.Name}
                        </ListItemText>
                    </MenuItem>
                );
            })}
        </Menu>
    );
};

export default UserViewsMenu;

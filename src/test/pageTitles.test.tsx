import { waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { openPage, playNextItem } from './openPage';

/** The app, URL, and expected title of every page. The names of the server and all items are set in openPage. */
const PAGES: [ app: 'dashboard' | 'legacy' | 'modern' | 'offline', url: string, title: string ][] = [
    [ 'dashboard', 'dashboard', 'Dashboard | My Server' ],
    [ 'dashboard', 'dashboard/activity', 'Activity | Dashboard | My Server' ],
    [ 'dashboard', 'dashboard/backups', 'Backups | Dashboard | My Server' ],
    [ 'dashboard', 'dashboard/branding', 'Branding | Dashboard | My Server' ],
    [ 'dashboard', 'dashboard/devices', 'Devices | Dashboard | My Server' ],
    [ 'dashboard', 'dashboard/keys', 'API Keys | Dashboard | My Server' ],
    [ 'dashboard', 'dashboard/libraries', 'Libraries | Dashboard | My Server' ],
    [ 'dashboard', 'dashboard/libraries/display', 'Display | Libraries | Dashboard | My Server' ],
    [ 'dashboard', 'dashboard/libraries/metadata', 'Metadata | Libraries | Dashboard | My Server' ],
    [ 'dashboard', 'dashboard/libraries/nfo', 'NFO Settings | Libraries | Dashboard | My Server' ],
    [ 'dashboard', 'dashboard/livetv', 'Live TV | Dashboard | My Server' ],
    [ 'dashboard', 'dashboard/livetv/guide?type=xmltv', 'Guide | Live TV | Dashboard | My Server' ],
    [ 'dashboard', 'dashboard/livetv/recordings', 'DVR | Live TV | Dashboard | My Server' ],
    [ 'dashboard', 'dashboard/livetv/tuner', 'Tuners | Live TV | Dashboard | My Server' ],
    [ 'dashboard', 'dashboard/logs', 'Logs | Dashboard | My Server' ],
    [ 'dashboard', 'dashboard/logs/test-id', 'test-id | Logs | Dashboard | My Server' ],
    [ 'dashboard', 'metadata', 'Metadata Manager | Dashboard | My Server' ],
    [ 'dashboard', 'dashboard/networking', 'Networking | Dashboard | My Server' ],
    [ 'dashboard', 'dashboard/playback/resume', 'Resume | Playback | Dashboard | My Server' ],
    [ 'dashboard', 'dashboard/playback/streaming', 'Streaming | Playback | Dashboard | My Server' ],
    [ 'dashboard', 'dashboard/playback/transcoding', 'Transcoding | Playback | Dashboard | My Server' ],
    [ 'dashboard', 'dashboard/playback/trickplay', 'Trickplay | Playback | Dashboard | My Server' ],
    [ 'dashboard', 'dashboard/plugins', 'Plugins | Dashboard | My Server' ],
    [ 'dashboard', 'dashboard/plugins/test-id', 'Test Name | Plugins | Dashboard | My Server' ],
    [ 'dashboard', 'dashboard/plugins/repositories', 'Repositories | Plugins | Dashboard | My Server' ],
    [ 'dashboard', 'dashboard/settings', 'General | Dashboard | My Server' ],
    [ 'dashboard', 'dashboard/tasks', 'Scheduled Tasks | Dashboard | My Server' ],
    [ 'dashboard', 'dashboard/tasks/test-id', 'Test Name | Scheduled Tasks | Dashboard | My Server' ],
    [ 'dashboard', 'dashboard/users', 'Users | Dashboard | My Server' ],
    [ 'dashboard', 'dashboard/users/test-id/profile', 'Test Name | Users | Dashboard | My Server' ],
    [ 'dashboard', 'dashboard/users/add', 'Add User | Users | Dashboard | My Server' ],
    [ 'dashboard', 'configurationpage?name=test', 'Test Plugin | Plugins | Dashboard | My Server' ],
    [ 'dashboard', 'dashboard/tasks/invalid', 'Error | Scheduled Tasks | Dashboard | My Server' ],

    [ 'legacy', 'addserver', 'Add Server | My Server' ],
    [ 'legacy', 'details', 'Test Name | Movie | My Server' ],
    [ 'legacy', 'forgotpassword', 'Forgot Password | My Server' ],
    [ 'legacy', 'forgotpasswordpin', 'Password Reset | My Server' ],
    [ 'legacy', 'home', 'My Server' ],
    [ 'legacy', 'home?tab=1', 'Favorites | My Server' ],
    [ 'legacy', 'list', 'Test Name | Movie | My Server' ],
    [ 'legacy', 'list?type=nextup&serverId=test-id', 'Next Up | My Server' ],
    [ 'legacy', 'list?type=Person&IsFavorite=true&serverId=test-id', 'People | Favorites | My Server' ],
    [ 'legacy', 'list?type=tag&tag=Space&serverId=test-id', 'Space | Tag | My Server' ],
    [ 'legacy', 'livetv', 'Live TV | My Server' ],
    [ 'legacy', 'login', 'Sign In | My Server' ],
    [ 'legacy', 'lyrics', 'Lyrics | Test Name | Movie | My Server' ],
    [ 'legacy', 'movies', 'Test Name | Library | My Server' ],
    [ 'legacy', 'music', 'Test Name | Library | My Server' ],
    [ 'legacy', 'mypreferencescontrols', 'Controls | Settings | My Server' ],
    [ 'legacy', 'mypreferencesdisplay', 'Display | Settings | My Server' ],
    [ 'legacy', 'mypreferenceshome', 'Home | Settings | My Server' ],
    [ 'legacy', 'mypreferencesmenu', 'Settings | My Server' ],
    [ 'legacy', 'mypreferencesplayback', 'Playback | Settings | My Server' ],
    [ 'legacy', 'mypreferencessubtitles', 'Subtitles | Settings | My Server' ],
    [ 'legacy', 'queue', 'Test Name | Queue | My Server' ],
    [ 'legacy', 'quickconnect', 'Quick Connect | My Server' ],
    [ 'legacy', 'search', 'Search | My Server' ],
    [ 'legacy', 'search?query=Alien', 'Alien | Search | My Server' ],
    [ 'legacy', 'selectserver', 'Select Server | My Server' ],
    [ 'legacy', 'tv', 'Test Name | Library | My Server' ],
    [ 'legacy', 'userprofile', 'Profile | My Server' ],
    [ 'legacy', 'video', 'Test Name | Movie | My Server' ],
    [ 'legacy', 'unknown', 'Page not found | My Server' ],

    [ 'modern', 'addserver', 'Add Server | My Server' ],
    [ 'modern', 'books', 'Test Name | Library | My Server' ],
    [ 'modern', 'boxsets', 'Test Name | My Server' ],
    [ 'modern', 'details', 'Test Name | Movie | My Server' ],
    [ 'modern', 'forgotpassword', 'Forgot Password | My Server' ],
    [ 'modern', 'forgotpasswordpin', 'Password Reset | My Server' ],
    [ 'modern', 'home', 'My Server' ],
    [ 'modern', 'home?tab=1', 'Favorites | My Server' ],
    [ 'modern', 'homevideos', 'Test Name | Library | My Server' ],
    [ 'modern', 'list', 'Test Name | Movie | My Server' ],
    [ 'modern', 'livetv', 'Test Name | My Server' ],
    [ 'modern', 'login', 'Sign In | My Server' ],
    [ 'modern', 'lyrics', 'Lyrics | Test Name | Movie | My Server' ],
    [ 'modern', 'mixed', 'Test Name | Library | My Server' ],
    [ 'modern', 'movies', 'Test Name | Library | My Server' ],
    [ 'modern', 'music', 'Test Name | Library | My Server' ],
    [ 'modern', 'musicvideos', 'Test Name | Library | My Server' ],
    [ 'modern', 'mypreferencescontrols', 'Controls | Settings | My Server' ],
    [ 'modern', 'mypreferencesdisplay', 'Display | Settings | My Server' ],
    [ 'modern', 'mypreferenceshome', 'Home | Settings | My Server' ],
    [ 'modern', 'mypreferencesmenu', 'Settings | My Server' ],
    [ 'modern', 'mypreferencesplayback', 'Playback | Settings | My Server' ],
    [ 'modern', 'mypreferencessubtitles', 'Subtitles | Settings | My Server' ],
    [ 'modern', 'playlists', 'Test Name | My Server' ],
    [ 'modern', 'queue', 'Test Name | Queue | My Server' ],
    [ 'modern', 'quickconnect', 'Quick Connect | My Server' ],
    [ 'modern', 'search', 'Search | My Server' ],
    [ 'modern', 'search?query=Alien', 'Alien | Search | My Server' ],
    [ 'modern', 'selectserver', 'Select Server | My Server' ],
    [ 'modern', 'tv', 'Test Name | Library | My Server' ],
    [ 'modern', 'userprofile', 'Profile | My Server' ],
    [ 'modern', 'video', 'Test Name | Movie | My Server' ],
    [ 'modern', 'unknown', 'Page not found | My Server' ],

    [ 'legacy', 'wizard/start', 'Welcome to Jellyfin! | My Server' ],
    [ 'legacy', 'wizard/user', 'Tell us about yourself | My Server' ],
    [ 'legacy', 'wizard/library', 'Set up your media libraries | My Server' ],
    [ 'legacy', 'wizard/settings', 'Preferred Metadata Language | My Server' ],
    [ 'legacy', 'wizard/remoteaccess', 'Set up Remote Access | My Server' ],
    [ 'legacy', 'wizard/finish', "You're Done! | My Server" ],

    [ 'offline', 'home', 'Server Unavailable | Jellyfin' ]
];

/** The app, URL, and expected title of the pages that display the current item of the player, after the item changed. */
const PLAYER_PAGES: typeof PAGES = [
    [ 'legacy', 'lyrics', 'Lyrics | Next Name | Movie | My Server' ],
    [ 'legacy', 'queue', 'Next Name | Queue | My Server' ],
    [ 'legacy', 'video', 'Next Name | Movie | My Server' ],

    [ 'modern', 'lyrics', 'Lyrics | Next Name | Movie | My Server' ],
    [ 'modern', 'queue', 'Next Name | Queue | My Server' ],
    [ 'modern', 'video', 'Next Name | Movie | My Server' ]
];

describe('page titles', () => {
    it.each(PAGES)('%s: /%s has the title "%s"', async (app, url, title) => {
        await openPage(app, url);
        await waitFor(() => expect(document.title).toBe(title));
    }, 20_000); // Starting the app can take a while

    it.each(PLAYER_PAGES)('%s: /%s has the title "%s" after the next item starts', async (app, url, title) => {
        await openPage(app, url);
        playNextItem();
        await waitFor(() => expect(document.title).toBe(title));
    }, 20_000);
});

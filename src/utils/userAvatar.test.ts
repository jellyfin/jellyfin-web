import { describe, expect, it } from 'vitest';

import { getDefaultBackgroundClass } from '@/components/cardbuilder/utils/builder';
import { getUserAvatarBackgroundClass } from '@/utils/userAvatar';

describe('getUserAvatarBackgroundClass', () => {
    it('is stable for a user id and taken from the theme card backgrounds', () => {
        const className = getUserAvatarBackgroundClass({ Id: 'user-id' });

        expect(getUserAvatarBackgroundClass({ Id: 'user-id', Name: 'renamed' })).toBe(className);
        expect(className).toMatch(/^defaultCardBackground defaultCardBackground[1-5]$/);
    });

    it('falls back to the name when the user has no id', () => {
        // Each name gives the value derived from that name, so the name is what the color is picked by
        for (const name of [ 'alice', 'bob', 'carol' ]) {
            expect(getUserAvatarBackgroundClass({ Name: name })).toBe(getDefaultBackgroundClass(name));
        }
        expect(getUserAvatarBackgroundClass({ Id: 'user-id', Name: 'alice' })).toBe(getDefaultBackgroundClass('user-id'));
    });

    it('tells users apart', () => {
        // Sample ids that pick different colors. If the number of colors or the hash changes, pick new samples
        expect(getUserAvatarBackgroundClass({ Id: 'user-id' })).not.toBe(getUserAvatarBackgroundClass({ Id: 'bob' }));
    });
});

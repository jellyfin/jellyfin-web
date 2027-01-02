import { describe, expect, it } from 'vitest';

import { getPluginUrl } from '@/utils/plugin';

describe('getPluginUrl', () => {
    it('should return the configuration page path', () => {
        expect(getPluginUrl('MyPlugin')).toBe('configurationpage?name=MyPlugin');
    });

    it('should encode the page name', () => {
        expect(getPluginUrl('My Plugin & Co')).toBe('configurationpage?name=My%20Plugin%20%26%20Co');
    });

    it('should encode characters that would change the url', () => {
        expect(getPluginUrl('a/b?c#d')).toBe('configurationpage?name=a%2Fb%3Fc%23d');
    });

    it('should encode the name of a plugin controller', () => {
        // The OPDS plugin's controller name contains a space
        expect(getPluginUrl('Opds Feed.js')).toBe('configurationpage?name=Opds%20Feed.js');
    });

    it('should return an empty name for an empty page name', () => {
        expect(getPluginUrl('')).toBe('configurationpage?name=');
    });
});

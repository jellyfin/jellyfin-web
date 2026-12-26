import { beforeEach, describe, expect, it } from 'vitest';

import { resetDocumentTitle, setDefaultDocumentTitle, setDocumentTitle, setLegacyDocumentTitle } from './documentTitle';

describe('document title', () => {
    beforeEach(() => {
        setDefaultDocumentTitle('My Server');
        resetDocumentTitle();
    });

    it('Should use the default title if the page has none', () => {
        expect(document.title).toBe('My Server');
        setDocumentTitle('Movies');
        expect(document.title).toBe('Movies | My Server');
        setDocumentTitle('');
        expect(document.title).toBe('My Server');
    });

    it('Should keep the page title if the server name is loaded later', () => {
        setDocumentTitle('Movies');
        setDefaultDocumentTitle('Other Server');
        expect(document.title).toBe('Movies | Other Server');
        setDefaultDocumentTitle(null);
        expect(document.title).toBe('Movies | Other Server');
    });

    it('Should include the sections until the page is closed', () => {
        setDocumentTitle('Alice', [ 'Users', 'Dashboard' ]);
        expect(document.title).toBe('Alice | Users | Dashboard | My Server');
        resetDocumentTitle();
        expect(document.title).toBe('My Server');
    });

    it('Should not repeat titles', () => {
        setDocumentTitle('Settings', [ 'Settings' ]);
        expect(document.title).toBe('Settings | My Server');
        setDocumentTitle('My Server');
        expect(document.title).toBe('My Server');
    });

    it('Should only use the titles of legacy pages if no other page is displayed', () => {
        setLegacyDocumentTitle('Subtitles');
        expect(document.title).toBe('Subtitles');
        setLegacyDocumentTitle('');
        expect(document.title).toBe('My Server');
        setDocumentTitle('Profile');
        setLegacyDocumentTitle('Alice');
        expect(document.title).toBe('Profile | My Server');
    });
});

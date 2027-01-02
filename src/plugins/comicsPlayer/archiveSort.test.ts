import { describe, expect, it } from 'vitest';

import { compareArchiveFiles, type ArchiveFileEntry } from './archiveSort';

function entry(path: string, name: string): ArchiveFileEntry {
    return {
        path,
        file: {
            name
        }
    };
}

function formatEntry(item: ArchiveFileEntry): string {
    const path = item.path ?? '';
    const name = item.file?.name ?? '';
    return path ? path + '/' + name : name;
}

function sortEntries(entries: ArchiveFileEntry[]): string[] {
    return [...entries].sort(compareArchiveFiles).map(formatEntry);
}

describe('compareArchiveFiles', () => {
    it('sorts flat archives naturally and case-insensitively', () => {
        const entries = [
            entry('', 'PAGE10.jpg'),
            entry('', 'Page2.jpg'),
            entry('', 'page1.jpg'),
            entry('', 'page20.jpg'),
            entry('', 'page3.jpg')
        ];

        expect(sortEntries(entries)).toEqual([
            'page1.jpg',
            'Page2.jpg',
            'page3.jpg',
            'PAGE10.jpg',
            'page20.jpg'
        ]);
    });

    it('groups pages by chapter subfolder instead of interleaving filenames', () => {
        const entries = [
            entry('Chapter 10', '01.jpg'),
            entry('Chapter 2', '02.jpg'),
            entry('Chapter 1', '10.jpg'),
            entry('Chapter 2', '01.jpg'),
            entry('Chapter 1', '01.jpg'),
            entry('Chapter 1', '02.jpg'),
            entry('Chapter 10', '02.jpg')
        ];

        expect(sortEntries(entries)).toEqual([
            'Chapter 1/01.jpg',
            'Chapter 1/02.jpg',
            'Chapter 1/10.jpg',
            'Chapter 2/01.jpg',
            'Chapter 2/02.jpg',
            'Chapter 10/01.jpg',
            'Chapter 10/02.jpg'
        ]);
    });

    it('sorts nested folders and places parent files before subfolder files', () => {
        const entries = [
            entry('Volume 2/Chapter 1', '01.jpg'),
            entry('Volume 1/Chapter 10', '01.jpg'),
            entry('Volume 1/Chapter 2', '01.jpg'),
            entry('Volume 1', 'cover.jpg'),
            entry('Volume 1/Chapter 1', '02.jpg'),
            entry('', 'cover.jpg'),
            entry('Volume 1/Chapter 1', '01.jpg')
        ];

        expect(sortEntries(entries)).toEqual([
            'cover.jpg',
            'Volume 1/cover.jpg',
            'Volume 1/Chapter 1/01.jpg',
            'Volume 1/Chapter 1/02.jpg',
            'Volume 1/Chapter 2/01.jpg',
            'Volume 1/Chapter 10/01.jpg',
            'Volume 2/Chapter 1/01.jpg'
        ]);
    });

    it('handles natural numbering with mixed prefixes and multi-digit values', () => {
        const entries = [
            entry('ch10', 'p10.png'),
            entry('ch2', 'p10.png'),
            entry('ch2', 'p2.png'),
            entry('ch10', 'p2.png'),
            entry('ch1', 'p2.png'),
            entry('ch1', 'p10.png')
        ];

        expect(sortEntries(entries)).toEqual([
            'ch1/p2.png',
            'ch1/p10.png',
            'ch2/p2.png',
            'ch2/p10.png',
            'ch10/p2.png',
            'ch10/p10.png'
        ]);
    });

    it('returns 0 for equal entries', () => {
        const a = entry('Chapter 1', '01.jpg');
        const b = entry('Chapter 1', '01.jpg');

        expect(compareArchiveFiles(a, b)).toBe(0);
    });

    it('treats trailing slashes in folder paths consistently', () => {
        const entries = [
            entry('Chapter 1/', '02.jpg'),
            entry('Chapter 1', '01.jpg'),
            entry('Chapter 1/', '10.jpg')
        ];

        expect(sortEntries(entries)).toEqual([
            'Chapter 1/01.jpg',
            'Chapter 1//02.jpg',
            'Chapter 1//10.jpg'
        ]);
    });

    it('handles empty and undefined path, file, and filename values', () => {
        const entries: ArchiveFileEntry[] = [
            entry('Chapter 1', '01.jpg'),
            { path: undefined, file: { name: 'a.jpg' } },
            { path: '', file: undefined },
            { path: undefined, file: undefined },
            entry('', '')
        ];

        expect(sortEntries(entries)).toEqual([
            '',
            '',
            '',
            'a.jpg',
            'Chapter 1/01.jpg'
        ]);
        expect(compareArchiveFiles({}, {})).toBe(0);
    });

    it('handles dots in filenames and folder names', () => {
        const entries = [
            entry('ch.10', '1.10.jpg'),
            entry('ch.2', '1.2.jpg'),
            entry('ch.2', '1.10.jpg'),
            entry('ch.1', 'page.02.v1.png'),
            entry('ch.1', 'page.01.v2.png'),
            entry('./', 'cover.jpg'),
            entry('ch.1', 'page.10.v1.png'),
            entry('ch.2', '1.1.jpg')
        ];

        expect(sortEntries(entries)).toEqual([
            './/cover.jpg',
            'ch.1/page.01.v2.png',
            'ch.1/page.02.v1.png',
            'ch.1/page.10.v1.png',
            'ch.2/1.1.jpg',
            'ch.2/1.2.jpg',
            'ch.2/1.10.jpg',
            'ch.10/1.10.jpg'
        ]);
    });
});

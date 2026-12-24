export interface ArchiveFileEntry {
    path?: string;
    file?: {
        name?: string;
    };
}

const collator = new Intl.Collator(undefined, {
    numeric: true,
    sensitivity: 'base'
});

function splitPath(path?: string): string[] {
    if (!path) {
        return [];
    }

    return path.split('/').filter(Boolean);
}

/**
 * Compare two archive file entries naturally by folder path first, then filename.
 */
export function compareArchiveFiles(a: ArchiveFileEntry, b: ArchiveFileEntry): number {
    const segmentsA = splitPath(a.path);
    const segmentsB = splitPath(b.path);
    const minLength = Math.min(segmentsA.length, segmentsB.length);

    for (let i = 0; i < minLength; i++) {
        const segmentCompare = collator.compare(segmentsA[i], segmentsB[i]);
        if (segmentCompare !== 0) {
            return segmentCompare;
        }
    }

    if (segmentsA.length !== segmentsB.length) {
        return segmentsA.length - segmentsB.length;
    }

    const nameA = a.file?.name ?? '';
    const nameB = b.file?.name ?? '';
    return collator.compare(nameA, nameB);
}

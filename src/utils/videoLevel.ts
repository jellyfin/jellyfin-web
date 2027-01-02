/**
 * Checks whether a stream has a known codec level worth displaying.
 * The server reports 0 when the level is unknown, except for AV1 where 0 is level 2.0.
 * @param {string | null | undefined} codec The codec name reported by the server (e.g. "h264").
 * @param {number | null | undefined} level The raw level reported by the server.
 * @returns {boolean} _true_ if the level should be displayed.
 */
export function hasVideoLevel(codec: string | null | undefined, level: number | null | undefined): level is number {
    if (level == null) {
        return false;
    }

    return level > 0 || (level === 0 && codec?.toLowerCase() === 'av1');
}

/**
 * Formats a codec level as written in the codec specification (e.g. "4.1").
 *
 * The server reports ffprobe's raw `level` value and `codec_name`, so the encoding depends on the codec:
 * - h264: level × 10 (41 → 4.1), with 9 meaning level 1b.
 *   Baseline/Main/Extended streams can also signal 1b as 11 with constraint_set3_flag, which shows as 1.1.
 * - hevc: level × 30 (153 → 5.1)
 * - av1: seq_level_idx, where the major level is 2 + (index >> 2) and the minor is index & 3 (13 → 5.1).
 *   Like the server, the formula is applied to the indices the spec reserves within 0-23 too.
 *
 * Other codecs, and values that do not match the codec's encoding, are returned unchanged.
 * The result is a specification identifier, so the decimal point is not localized.
 * @param {string | null | undefined} codec The codec name reported by the server (e.g. "h264").
 * @param {number} level The raw level reported by the server.
 * @returns {string} The formatted level.
 */
export function formatVideoLevel(codec: string | null | undefined, level: number): string {
    const raw = level.toString();

    if (!Number.isInteger(level) || level < 0) {
        return raw;
    }

    const toMajorMinor = (major: number, minor: number) => `${major}.${minor}`;

    switch (codec?.toLowerCase()) {
        case 'h264':
            if (level === 9) {
                return '1b';
            }
            if (level < 10) {
                return raw;
            }
            return toMajorMinor(Math.floor(level / 10), level % 10);
        case 'hevc':
            if (level < 30 || level % 3 !== 0) {
                return raw;
            }
            return toMajorMinor(Math.floor(level / 30), (level % 30) / 3);
        case 'av1':
            // Indices above 23 are reserved (31 means "no level constraints")
            if (level > 23) {
                return raw;
            }
            return toMajorMinor(2 + (level >> 2), level & 3);
        default:
            return raw;
    }
}

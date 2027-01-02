const TICKS_PER_MINUTE = 600_000_000;

/**
 * Formats a tick duration for compact card overlays, e.g. 90 minutes -> "1h 30m".
 */
export const formatDurationShort = (ticks: number) => {
    const totalMinutes = Math.max(0, Math.round(ticks / TICKS_PER_MINUTE));
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;

    if (hours && minutes) return `${hours}h ${minutes}m`;
    if (hours) return `${hours}h`;
    return `${minutes}m`;
};

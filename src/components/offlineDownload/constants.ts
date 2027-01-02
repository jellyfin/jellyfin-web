import type { OfflineQuality } from './types';

export const OFFLINE_QUALITIES: readonly OfflineQuality[] = Object.freeze(['540p', '720p', '1080p']);
export const MAX_BUFFERED_BYTES = 1024 * 1024 * 1024;
export const SAVE_PICKER_CHECKPOINT_BYTES = 8 * 1024 * 1024;
export const LEASE_MS = 120000;
export const LEASE_RENEW_MS = 5000;
export const POLL_INTERVAL_MS = 1000;

import { describe, expect, it } from 'vitest';

import PlayQueueManager from './playqueuemanager';

describe('PlayQueueManager', () => {
    it.each([ 'ABBC', 'ABAC' ])('plays each occurrence in %s once', sequence => {
        const queue = new PlayQueueManager();
        queue.setPlaylist(Array.from(sequence, id => ({ Id: id, PlaylistItemId: id })));
        queue.setPlaylistIndex(0);

        for (const id of sequence.slice(1)) {
            const next = queue.getNextItemInfo();
            expect(next?.item.Id).toBe(id);
            queue.setPlaylistState(next?.item.PlaylistItemId);
        }
        expect(queue.getNextItemInfo()).toBeNull();
    });

    it('keeps repeated entries independently selectable and removable', () => {
        const queue = new PlayQueueManager();
        const track = Object.freeze({ Id: 'B', PlaylistItemId: 'server-entry' });
        queue.setPlaylist([track]);
        queue.setPlaylistIndex(0);
        queue.queue([track]);
        queue.queueNext([track]);

        queue.setPlaylistIndex(1);
        queue.toggleShuffleMode();
        queue.toggleShuffleMode();
        expect(queue.getCurrentPlaylistIndex()).toBe(1);

        queue.removeFromPlaylist([track.PlaylistItemId]);
        expect(queue.getCurrentPlaylistIndex()).toBe(0);
        expect(queue.getNextItemInfo()?.item.Id).toBe('B');
    });

    it('uses the selected occurrence for playback before replacing the current queue', () => {
        const queue = new PlayQueueManager();
        const track = Object.freeze({ Id: 'B', PlaylistItemId: 'server-entry' });
        queue.setPlaylist([{ Id: 'A' }]);
        queue.setPlaylistIndex(0);
        const playlist = queue.preparePlaylist([ track, track ], 1);
        expect(queue.getCurrentItem()?.Id).toBe('A');

        playlist.start();
        expect(queue.getCurrentPlaylistIndex()).toBe(1);
        expect(queue.getCurrentItem()).toBe(playlist.item);
        expect(queue.getCurrentPlaylistItemId()).toBe(playlist.item.PlaylistItemId);
    });
});

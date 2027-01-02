/**
 * Events triggered by media player plugins.
 */
export enum PlayerEvent {
    BeginFetch = 'beginFetch',
    BrightnessChange = 'brightnesschange',
    CanPlay = 'canplay',
    Click = 'click',
    DblClick = 'dblclick',
    EndFetch = 'endFetch',
    Error = 'error',
    FullscreenChange = 'fullscreenchange',
    ItemStarted = 'itemstarted',
    ItemStopped = 'itemstopped',
    MediaStreamsChange = 'mediastreamschange',
    Pause = 'pause',
    PlaybackStart = 'playbackstart',
    PlaybackStop = 'playbackstop',
    Playing = 'playing',
    PlaylistItemAdd = 'playlistitemadd',
    PlaylistItemMove = 'playlistitemmove',
    PlaylistItemRemove = 'playlistitemremove',
    PromptSkip = 'promptskip',
    RepeatModeChange = 'repeatmodechange',
    ShuffleModeChange = 'shufflequeuemodechange',
    StateChange = 'statechange',
    Stopped = 'stopped',
    TimeUpdate = 'timeupdate',
    Unpause = 'unpause',
    VolumeChange = 'volumechange',
    Waiting = 'waiting'
}

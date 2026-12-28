/**
 * Music Controller Configuration
 *
 * baseURL is resolved in this order:
 *   1. window.breakEscapeConfig.musicBasePath  (set by Rails engine host)
 *   2. window.breakEscapeConfig.assetsPath + '/music' (derived from existing asset config)
 *   3. Hard-coded fallback below
 *
 * To host MP3s somewhere else entirely, set:
 *   window.breakEscapeConfig = { musicBasePath: 'https://cdn.example.com/music' }
 *
 * Playlist shuffle options:
 *   'shuffle'     - random order, no repeats until all tracks played
 *   'sequential'  - always play in defined order
 */

function resolveMusicBaseURL() {
    if (window.breakEscapeConfig?.musicBasePath) {
        return window.breakEscapeConfig.musicBasePath.replace(/\/$/, '');
    }
    if (window.breakEscapeConfig?.assetsPath) {
        return window.breakEscapeConfig.assetsPath.replace(/\/$/, '') + '/music';
    }
    return '/break_escape/assets/music';
}

export const MUSIC_CONFIG = {
    // Resolved at init time so runtime config changes are picked up
    get baseURL() { return resolveMusicBaseURL(); },

    // Global fade duration in milliseconds when switching playlists
    fadeDuration: 2500,

    // Default playlist to start with (null = silent until explicitly switched)
    defaultPlaylist: 'noir',

    // Default volume levels (0.0 – 1.0)
    defaultMusicVolume:  0.3,
    defaultSFXVolume:    1.0,
    defaultVoiceVolume:  1.0,
    defaultMasterVolume: 1.0,

    // The music drops while a voiced line plays (voice-duck.js). depthDb is the
    // one number to tune; a line quieter than minLineVolume (far-off chatter) is left.
    // holdMs spans the gap between lines of a phone call (about 1.5 s): with a
    // shorter hold the music came fully up in every gap. depthDb -6 is the measured
    // figure.
    voiceDuck: { depthDb: -6, downMs: 200, upMs: 600, holdMs: 1800, minLineVolume: 0.5 },

    // Maximum number of decoded AudioBuffers to keep cached in MusicController.
    // Must be ≥ 2 to support crossfade (dying + incoming buffers both pinned).
    // 3 = current + next prefetch + 1 LRU spare. Each buffer is ~10 MB/min of
    // track length, so a long session with many tracks no longer accumulates
    // unbounded decoded PCM in RAM. Set to a very large number to disable LRU.
    bufferCacheSize: 3,

    /**
     * Playlists
     * Each track: { title, file }
     *   - title: display name shown in the widget
     *   - file:  path relative to baseURL (no leading slash)
     */
    playlists: {
        noir: {
            displayName: 'Noir',
            shuffle: 'sequential',
            tracks: [
                { title: 'Midnight Cipher Beta',                  file: 'Noir/Midnight Cipher Beta.mp3' },
                { title: 'Shadow In E Minor',                     file: 'Noir/Shadow In E Minor.mp3' },
                { title: 'Midnight Cipher Chase 1',             file: 'Noir/Midnight Cipher Chase (1).mp3' },
                { title: 'Encrypted Shadows',                     file: 'Noir/Encrypted Shadows.mp3' },
                { title: 'Midnight Surf Cipher 1',                file: 'Noir/Midnight Surf Cipher 1.mp3' },
                { title: 'Shadow of the Bond Chord',              file: 'Noir/Shadow of the Bond Chord.mp3' },
                { title: 'Midnight Cipher Chase 2',             file: 'Noir/Midnight Cipher Chase (2).mp3' },
                { title: 'Shadowline Protocol',                   file: 'Noir/Shadowline Protocol.mp3' },
                { title: 'Shadow In E Minor 1',                 file: 'Noir/Shadow In E Minor (1).mp3' },
                { title: 'Midnight Exit Strategy',                file: 'Noir/Midnight Exit Strategy.mp3' },
                { title: 'Midnight Cipher Chase',                 file: 'Noir/Midnight Cipher Chase.mp3' },
                { title: 'Midnight Cipher Chase 3',             file: 'Noir/Midnight Cipher Chase (3).mp3' },
                { title: 'Midnight Surf Cipher 2',                file: 'Noir/Midnight Surf Cipher 2.mp3' },
                { title: 'Steel Shadows in E Minor', file: 'Noir/Steel Shadows in E Minor (Remastered).mp3' },
            ]
        },

        threat: {
            displayName: 'Threat',
            shuffle: 'shuffle',
            tracks: [
                { title: 'Hybrid Attack 0',              file: 'SpyAgro/Hybrid Attack 0.mp3' },
                { title: 'Action Dub',                   file: 'SpyAgro/Action Dub.mp3' },
                { title: 'Shadow Protocol 0',              file: 'SpyAgro/Shadow Protocol.mp3' },
                { title: 'Hybrid Attack 1',              file: 'SpyAgro/Hybrid Attack 1.mp3' },
                { title: 'Shadow Cipher',                file: 'SpyAgro/Shadow Cipher.mp3' },
                { title: 'Shadow Protocol 1', file: 'SpyAgro/Shadow Protocol (Remastered).mp3' },
                { title: 'Hybrid Attack 2',              file: 'SpyAgro/Hybrid Attack 2.mp3' },
            ]
        },

        'spy-action': {
            displayName: 'Spy Action',
            shuffle: 'shuffle',
            tracks: [
                { title: 'Cold Bond Circuit',   file: 'SpyAction/Cold Bond Circuit.mp3' },
                { title: 'Emerald Trigger',     file: 'SpyAction/Emerald Trigger.mp3' },
                { title: 'Midnight Double Agent', file: 'SpyAction/Midnight Double Agent.mp3' },
                { title: 'Midnight Trigger',    file: 'SpyAction/Midnight Trigger.mp3' },
                { title: 'Shadow Tide',         file: 'SpyAction/Shadow Tide.mp3' },
                { title: 'Shadowline Protocol', file: 'Noir/Shadowline Protocol.mp3' },
                { title: 'Midnight Exit Strategy', file: 'Noir/Midnight Exit Strategy.mp3' },
            ]
        },

        cutscene: {
            displayName: 'Cutscene',
            shuffle: 'sequential',
            tracks: [
                { title: 'Shadow Code 0', file: 'CutScene/Shadow Code 0.mp3' },
                { title: 'Shadow Code 1', file: 'CutScene/Shadow Code 1.mp3' },
                { title: 'Shadow Code 2', file: 'CutScene/Shadow Code 2.mp3' },
            ]
        },

        vocals: {
            displayName: 'Vocals',
            shuffle: 'shuffle',
            tracks: [
                { title: 'Digital Ghost',          file: 'Vocals/Digital Ghost.mp3' },
                { title: 'Digital Leashes',        file: 'Vocals/Digital Leashes.mp3' },
                { title: 'Entropy Failsafe',       file: 'Vocals/Entropy Failsafe.mp3' },
                { title: 'Ghost in the Wire',      file: 'Vocals/Ghost in the Wire.mp3' },
                { title: 'Hacktivity Neon',        file: 'Vocals/Hacktivity Neon (1).mp3' },
                { title: 'Safetynet in the Smoke', file: 'Vocals/Safetynet in the Smoke.mp3' },
            ]
        },

        end: {
            displayName: 'Ending',
            shuffle: 'sequential',
            tracks: [
                { title: 'Steel Shadows in E Minor (Remastered)', file: 'Noir/Steel Shadows in E Minor (Remastered).mp3' },
                { title: 'Shadow Code 2',                         file: 'CutScene/Shadow Code 2.mp3' },
            ]
        },

        // 'victory' — plays when the player completes a mission.
        // Switching to this playlist auto-opens the fullscreen Bond Visualiser.
        // Uses the Vocals playlist so the visualiser plays the vocal tracks.
        victory: {
            displayName: 'Victory',
            shuffle: 'shuffle',
            tracks: [
                { title: 'Cipher Tide',           file: 'Vocals/Cipher Tide.mp3' },
                { title: 'Digital Ghost',          file: 'Vocals/Digital Ghost.mp3' },
                { title: 'Digital Leashes',        file: 'Vocals/Digital Leashes.mp3' },
                { title: 'Entropy Failsafe',       file: 'Vocals/Entropy Failsafe.mp3' },
                { title: 'Ghost in the Wire',      file: 'Vocals/Ghost in the Wire.mp3' },
                { title: 'Hacktivity Neon',        file: 'Vocals/Hacktivity Neon (1).mp3' },
                { title: 'Safetynet in the Smoke', file: 'Vocals/Safetynet in the Smoke.mp3' },
            ]
        },

        // 'peacefolk' — the Cyber Aware (CA) score (owner direction D331, 23 Nov): calm acoustic
        // tracks for the awareness episodes, checks and annual round (scenarios/ca*). Every CA
        // scenario opens with a game_loaded music event that names this playlist; the generators
        // in planning_notes/phishing_and_social_engineering/awareness/ emit it
        // (awareness_deploy.music_block).
        peacefolk: {
            displayName: 'PeaceFolk',
            shuffle: 'shuffle',
            tracks: [
                { title: 'Gently Decaying',       file: 'PeaceFolk/Gently Decaying.mp3' },
                { title: 'Gently Decaying Again', file: 'PeaceFolk/Gently Decaying Again.mp3' },
                { title: 'Guitar Motif',          file: 'PeaceFolk/Guitar Motif.mp3' },
                { title: 'Quietly Cinematic',     file: 'PeaceFolk/Quietly Cinematic.mp3' },
                { title: 'Quiet Reflection',      file: 'PeaceFolk/Quiet Reflection.mp3' },
            ]
        },

        // 'eh' — the quiet score of the Eldritch Hacker missions: looking round, talking, working things out.
        eh: {
            displayName: 'Unease',
            shuffle: 'shuffle',
            tracks: [
                { title: 'The Unresolved Cell', file: 'Horror/The Unresolved Cell.mp3' },
                { title: 'The Unresolved Cell 2', file: 'Horror/The Unresolved Cell 2.mp3' },
                { title: 'The Unresolved Ostinato', file: 'Horror/The Unresolved Ostinato.mp3' },
                { title: 'The Unresolved Ostinato 2', file: 'Horror/The Unresolved Ostinato 2.mp3' },
                { title: 'The Unresolved Motif', file: 'Horror/The Unresolved Motif.mp3' },
                { title: 'The Unseen Variable', file: 'Horror/The Unseen Variable.mp3' },
            ]
        },

        // 'eh_sea' — the quiet score by the shore or on the water.
        eh_sea: {
            displayName: 'The Sea',
            shuffle: 'shuffle',
            tracks: [
                { title: 'The Fog Beyond the Breaker', file: 'Horror/The Fog Beyond the Breaker.mp3' },
                { title: 'The Fog Beyond the Breaker 2', file: 'Horror/The Fog Beyond the Breaker 2.mp3' },
                { title: "The Foghorn's Last Call", file: "Horror/The Foghorn's Last Call.mp3" },
                { title: "The Tide's Ancient Secret", file: "Horror/The Tide's Ancient Secret.mp3" },
                { title: 'The Tide Deforms', file: 'Horror/The Tide Deforms.mp3' },
            ]
        },

        // 'eh_deep' — the quiet score somewhere no person built.
        eh_deep: {
            displayName: 'The Deep',
            shuffle: 'shuffle',
            tracks: [
                { title: 'The Void Between Stars', file: 'Horror/The Void Between Stars.mp3' },
                { title: 'The Void Between Stars 2', file: 'Horror/The Void Between Stars 2.mp3' },
                { title: "The Tide's Ancient Secret", file: "Horror/The Tide's Ancient Secret.mp3" },
                { title: 'The Tide Deforms', file: 'Horror/The Tide Deforms.mp3' },
            ]
        },

        // 'eh_threat' — a fight or a chase in an Eldritch Hacker mission.
        eh_threat: {
            displayName: 'Dread',
            shuffle: 'shuffle',
            tracks: [
                { title: 'The Thing in the Deep', file: 'Horror/The Thing in the Deep.mp3' },
                { title: 'Salt-Worn Glitch', file: 'Horror/Salt-Worn Glitch.mp3' },
                { title: 'The Thing in the Deep 2', file: 'Horror/The Thing in the Deep 2.mp3' },
                { title: "The Tide's Final Hail", file: "Horror/The Tide's Final Hail.mp3" },
            ]
        },

        // 'eh_rite' — sung chants, the only Eldritch Hacker tracks with voices: for a mission's biggest moment, not for a room.
        eh_rite: {
            displayName: 'The Rite',
            shuffle: 'sequential',
            tracks: [
                { title: 'Cthulhu Tribal Sea Shanty', file: 'Horror/Cthulhu Tribal Sea Shanty.mp3' },
                { title: 'Cthulhu Tribal Sea Shanty 2', file: 'Horror/Cthulhu Tribal Sea Shanty 2.mp3' },
            ]
        },

        // 'silence' — true silence (F10): one 10-second silent track that loops, so a
        // music event can fade the score out and hold it out ("playlist": "silence")
        // until a later event switches to a real playlist.
        silence: {
            displayName: 'Silence',
            shuffle: 'sequential',
            tracks: [
                { title: 'Silence', file: 'Silence/Silence.mp3' },
            ]
        },
    }
};

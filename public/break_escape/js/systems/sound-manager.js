/**
 * Sound Manager
 * Centralized system for managing audio playback in Break Escape
 * 
 * Uses Phaser's sound system for playback, caching, and effects.
 * Provides convenient methods for playing common game sounds.
 */

// Eldritch Hacker lodge loops, fetched on demand (loadLoopsForRooms). OGG, built by
// tools/lodge_ambience.py: eh_sea_shore, eh_sea_waves, eh_drips and eh_house_tone are
// synthesised (original work), as are the *_rain mixes (the same sea with rain over it); eh_bar_murmur is a PixelLab sound effect (owner's account, game use)
// low-passed and re-cut, with synthesised clinks. See docs/achitechture/OFFICE_LIFE_SOUND_CREDITS.md.
export const LAZY_LOOPS = {
    eh_sea_shore: 'sounds/eh_sea_shore.ogg',
    eh_sea_waves: 'sounds/eh_sea_waves.ogg',
    eh_drips: 'sounds/eh_drips.ogg',
    eh_bar_murmur: 'sounds/eh_bar_murmur.ogg',
    eh_house_tone: 'sounds/eh_house_tone.ogg',
    eh_sea_shore_rain: 'sounds/eh_sea_shore_rain.ogg',
    eh_sea_waves_rain: 'sounds/eh_sea_waves_rain.ogg'
};

// Eldritch Hacker finale one-shots (the ship's run at Cthulhu), mono OGG, synthesised by
// tools/finale_sounds.py (original work). Fetched only for a scenario whose cthulhuFight.sounds
// names them, through the same queue as the lodge loops; they play on the effects volume.
export const LAZY_EFFECTS = {
    eh_finale_hit: 'sounds/eh_finale_hit.ogg',
    eh_finale_horn: 'sounds/eh_finale_horn.ogg',
    eh_finale_roar: 'sounds/eh_finale_roar.ogg',
    eh_finale_shriek: 'sounds/eh_finale_shriek.ogg',
    eh_finale_groan: 'sounds/eh_finale_groan.ogg',
    eh_finale_splash: 'sounds/eh_finale_splash.ogg',
    eh_finale_drip: 'sounds/eh_finale_drip.ogg',
    eh_finale_masonry: 'sounds/eh_finale_masonry.ogg'
};

const lazyPath = (key) => LAZY_LOOPS[key] || LAZY_EFFECTS[key];

class SoundManager {
    constructor(phaserScene) {
        this.scene = phaserScene;
        this.sounds = {};
        this.enabled = true;
        this.masterVolume = 1.0;
        this.currentAmbient = null;
        // Set once the end credits roll (music/ending-audio.js): no ambience after that.
        this.ambienceSuppressed = false;
        
        // Sound volume categories (0-1)
        this.volumeSettings = {
            ui: 0.7,
            interactions: 0.8,
            notifications: 0.6,
            effects: 0.85,
            music: 0.5
        };
    }

    /**
     * Load all sound assets into Phaser
     * Called during the preload phase
     */
    preloadSounds() {
        // Lockpicking mini-game sounds
        this.scene.load.audio('lockpick_binding', 'sounds/lockpick_binding.mp3');
        this.scene.load.audio('lockpick_click', 'sounds/lockpick_click.mp3');
        this.scene.load.audio('lockpick_overtension', 'sounds/lockpick_overtension.mp3');
        this.scene.load.audio('lockpick_reset', 'sounds/lockpick_reset.mp3');
        this.scene.load.audio('lockpick_set', 'sounds/lockpick_set.mp3');
        this.scene.load.audio('lockpick_success', 'sounds/lockpick_success.mp3');
        this.scene.load.audio('lockpick_tension', 'sounds/lockpick_tension.mp3');
        this.scene.load.audio('lockpick_wrong', 'sounds/lockpick_wrong.mp3');

        // GASP interaction sounds
        this.scene.load.audio('item_interact_1', 'sounds/GASP_Item Interact_1.mp3');
        this.scene.load.audio('item_interact_2', 'sounds/GASP_Item Interact_2.mp3');
        this.scene.load.audio('item_interact_3', 'sounds/GASP_Item Interact_3.mp3');

        // GASP lock interaction sounds
        this.scene.load.audio('lock_interact_1', 'sounds/GASP_Lock Interact_1.mp3');
        this.scene.load.audio('lock_interact_2', 'sounds/GASP_Lock Interact_2.mp3');
        this.scene.load.audio('lock_interact_3', 'sounds/GASP_Lock Interact_3.mp3');
        this.scene.load.audio('lock_interact_4', 'sounds/GASP_Lock Interact_4.mp3');

        // GASP UI click sounds
        this.scene.load.audio('ui_click_1', 'sounds/GASP_UI_Clicks_1.mp3');
        this.scene.load.audio('ui_click_2', 'sounds/GASP_UI_Clicks_2.mp3');
        this.scene.load.audio('ui_click_3', 'sounds/GASP_UI_Clicks_3.mp3');
        this.scene.load.audio('ui_click_4', 'sounds/GASP_UI_Clicks_4.mp3');
        this.scene.load.audio('ui_click_6', 'sounds/GASP_UI_Clicks_6.mp3');

        // GASP UI alert sounds
        this.scene.load.audio('ui_alert_1', 'sounds/GASP_UI_Alert_1.mp3');

        // GASP UI confirm sound
        this.scene.load.audio('ui_confirm', 'sounds/GASP_UI_Confirm.mp3');

        // GASP UI notification sounds
        this.scene.load.audio('ui_notification_1', 'sounds/GASP_UI_Notification_1.mp3');
        this.scene.load.audio('ui_notification_2', 'sounds/GASP_UI_Notification_2.mp3');
        this.scene.load.audio('ui_notification_3', 'sounds/GASP_UI_Notification_3.mp3');
        this.scene.load.audio('ui_notification_4', 'sounds/GASP_UI_Notification_4.mp3');
        this.scene.load.audio('ui_notification_5', 'sounds/GASP_UI_Notification_5.mp3');
        this.scene.load.audio('ui_notification_6', 'sounds/GASP_UI_Notification_6.mp3');

        // GASP UI reject sound
        this.scene.load.audio('ui_reject', 'sounds/GASP_UI_Reject.mp3');

        // Game-specific sounds
        this.scene.load.audio('chair_roll', 'sounds/chair_roll.mp3');
        this.scene.load.audio('message_received', 'sounds/message_received.mp3');
        this.scene.load.audio('phone_vibrate', 'sounds/phone_vibrate.mp3');
        // Incoming-call ringtone, phone calls A8 (original, synthesised with ffmpeg; docs/achitechture/OFFICE_LIFE_SOUND_CREDITS.md)
        this.scene.load.audio('phone_ringtone', 'sounds/phone_ringtone.mp3');
        // Desk phone ring, office life slice 19 (CC0, Freesound: guitarguy1985 "ring.wav", first double ring; docs/achitechture/OFFICE_LIFE_SOUND_CREDITS.md)
        this.scene.load.audio('desk_phone_ring', 'sounds/desk_phone_ring.mp3');
        this.scene.load.audio('page_turn', 'sounds/page_turn.mp3');
        this.scene.load.audio('message_sent', 'sounds/message_sent.mp3');
        this.scene.load.audio('heartbeat', 'sounds/heartbeat.mp3');
        // Consumables (CC0, OpenGameArt: drink_gulp qubodup "Liquid bottle drink set", eat_snack Tito "7 eating crunches")
        this.scene.load.audio('drink_gulp', 'sounds/drink_gulp.mp3');
        this.scene.load.audio('eat_snack', 'sounds/eat_snack.mp3');
        this.scene.load.audio('footsteps', 'sounds/footsteps.mp3');
        this.scene.load.audio('drawer_open', 'sounds/drawer_open.mp3');
        this.scene.load.audio('rfid_unlock', 'sounds/rfid_unlock.mp3');

        // Combat / KO sounds (CC0 public domain, source: bigsoundbank.com)
        this.scene.load.audio('wilhelm_scream', 'sounds/wilhelm_scream.mp3');
        this.scene.load.audio('body_fall', 'sounds/body_fall.mp3');

        // Interaction sounds (CC0 public domain, source: bigsoundbank.com)
        this.scene.load.audio('keypad_beep', 'sounds/keypad_beep.mp3');
        this.scene.load.audio('hit_impact', 'sounds/hit_impact.mp3');
        this.scene.load.audio('card_scan', 'sounds/card_scan.mp3');

        // Punch swipe sounds (CC0 public domain, source: bigsoundbank.com)
        this.scene.load.audio('punch_swipe_jab', 'sounds/punch_swipe_jab.mp3');
        this.scene.load.audio('punch_swipe_cross', 'sounds/punch_swipe_cross.mp3');

        // The revolver (made for the game with ffmpeg: filtered noise and a low thump, no outside source)
        this.scene.load.audio('revolver_shot', 'sounds/revolver_shot.mp3');

        // Hit grunt sounds (CC0 public domain, source: freesound.org)
        this.scene.load.audio('grunt_male_soft',    'sounds/grunt_male_soft.mp3');
        this.scene.load.audio('grunt_male_heavy',   'sounds/grunt_male_heavy.mp3');
        this.scene.load.audio('grunt_female_soft',  'sounds/grunt_female_soft.mp3');
        this.scene.load.audio('grunt_female_heavy', 'sounds/grunt_female_heavy.mp3');

        // Ambient room sounds (CC0 public domain, source: bigsoundbank.com)
        this.scene.load.audio('server_room_ventilation', 'sounds/server_room_ventilation.mp3');

        // Room tone, office life slice 20 (docs/achitechture/OFFICE_LIFE_SOUND_CREDITS.md). Loops are OGG
        // (MP3 padding gaps at the loop point); one-shots MP3.
        // CC0, Freesound: jbeetle "Air Conditioning Ambient sound loop" (274776)
        this.scene.load.audio('office_ambient', ['sounds/office_ambient.ogg']);
        // CC0, Freesound: Ironlink15 "Humming sound effect | from fridge" (353797)
        this.scene.load.audio('kitchen_tone', ['sounds/kitchen_tone.ogg']);
        // CC0, Freesound: cabled_mess "Computer keyboard typing snippet mono [loop]" (361639)
        this.scene.load.audio('typing_loop', ['sounds/typing_loop.ogg']);
        // CC0, Freesound: Eirikr "photocopy.wav" (185886)
        this.scene.load.audio('copier_run', 'sounds/copier_run.mp3');
        // CC0, Freesound: Soundeffects4You "001 - Electric kettle boiling water.wav" (217208)
        this.scene.load.audio('kettle_boil', 'sounds/kettle_boil.mp3');
        // CC0, Freesound: wrinkledsack "Baratza Virtuoso Conical Mill Coffee Grinder" (783963, grind) and Federico_Casazza "Pouring Coffee" (538932, pour)
        this.scene.load.audio('coffee_machine', 'sounds/coffee_machine.mp3');
        // CC0, derived from desk_phone_ring (guitarguy1985 "ring.wav", Freesound 53447) with an ffmpeg low-pass
        this.scene.load.audio('distant_phone', 'sounds/distant_phone.mp3');
        // PixelLab sound effect, 3 s: the alarm klaxon (scenario play_sound action)
        this.scene.load.audio('klaxon', 'sounds/klaxon.mp3');
        // PixelLab sound effect, 2.5 s, levelled to the room one-shots (about -25 dB mean): a paper
        // shredder starting, grinding a few sheets and stopping (scenario play_sound action, m09)
        this.scene.load.audio('shredder_run', 'sounds/shredder_run.mp3');
        // The lodge loops (LAZY_LOOPS) are not queued here: loadLoops fetches the ones a scenario names.
    }

    /**
     * Queue the lodge loops a scenario's rooms name (Eldritch Hacker), after create. Other missions
     * download nothing. The loader runs alongside play: a loop that arrives late starts quietly
     * through refreshAmbient; a missing or failed file logs one warning and stays silent.
     * The start room's loop goes first, then one key per loader pass, each started only when the
     * loader is idle, so another caller's 'complete' never waits for more than one loop.
     * @param {Object} rooms - scenario rooms (id -> room data)
     * @param {string} [startRoom] - id of the room the player starts in
     */
    loadLoopsForRooms(rooms, startRoom) {
        const keys = new Set();
        const first = rooms?.[startRoom]?.ambientSound;
        if (first && LAZY_LOOPS[first]) keys.add(first);
        for (const room of Object.values(rooms || {})) {
            if (room?.ambientSound && LAZY_LOOPS[room.ambientSound]) keys.add(room.ambientSound);
        }
        // The finale's one-shots, after the loops: only those the scenario's cthulhuFight names
        const fight = (typeof window !== 'undefined') ? window.gameScenario?.cthulhuFight?.sounds : null;
        for (const key of Object.values(fight || {})) {
            if (LAZY_EFFECTS[key]) keys.add(key);
        }
        this.loadLoops([...keys]);
    }

    loadLoops(keys) {
        if (!this.scene?.load) return;
        this._loopState = this._loopState || {};
        this._loopQueue = this._loopQueue || [];
        for (const key of keys) {
            if (!lazyPath(key) || this.sounds[key] || this._loopState[key]) continue;
            this._loopState[key] = 'queued';
            this._loopQueue.push(key);
        }
        this._pumpLoops();
    }

    /** A room the player enters whose loop is still queued jumps to the front of the queue. */
    prioritiseLoop(key) {
        if (this._loopState?.[key] !== 'queued') return;
        this._loopQueue = [key, ...this._loopQueue.filter(k => k !== key)];
        this._pumpLoops();
    }

    // Starts the next queued loop if none is in flight and the loader is idle; otherwise waits for
    // the loader's next 'complete' (no timers).
    _pumpLoops() {
        const load = this.scene?.load;
        if (!load || this._loopActive || !this._loopQueue?.length) return;
        if (load.isLoading?.()) {
            if (this._loopWaiting) return;
            this._loopWaiting = true;
            load.once('complete', () => { this._loopWaiting = false; this._pumpLoops(); });
            return;
        }
        const key = this._loopQueue.shift();
        this._loopActive = key;
        this._loopState[key] = 'loading';
        load.audio(key, [lazyPath(key)]);
        // 'filecomplete' passes (key, type, data); 'loaderror' passes the file
        const onDone = (doneKey) => {
            if (doneKey !== key || this._loopState[key] !== 'loading') return;
            this._loopState[key] = 'ready';
            this.sounds[key] = this.scene.sound.add(key, { volume: this.getVolumeForSound(key) });
            window.refreshAmbient?.();
        };
        const onError = (file) => {
            if (file?.key !== key || this._loopState[key] !== 'loading') return;
            this._loopState[key] = 'failed';
            console.warn(`Lazy sound failed to load: ${key}`);
        };
        // A decode failure (or no Ogg support) emits neither event, so a key still 'loading' at
        // 'complete' has failed.
        load.on('filecomplete', onDone);
        load.on('loaderror', onError);
        load.once('complete', () => {
            load.off('filecomplete', onDone);
            load.off('loaderror', onError);
            if (this._loopState[key] === 'loading') {
                this._loopState[key] = 'failed';
                console.warn(`Lazy sound failed to load: ${key}`);
            }
            this._loopActive = null;
            this._pumpLoops();
        });
        load.start();
    }

    /**
     * Initialize sound objects after preload
     * Called during scene creation
     */
    initializeSounds() {
        // Create all sound objects
        const soundNames = [
            // Lockpicking
            'lockpick_binding', 'lockpick_click', 'lockpick_overtension',
            'lockpick_reset', 'lockpick_set', 'lockpick_success',
            'lockpick_tension', 'lockpick_wrong',
            // Interactions
            'item_interact_1', 'item_interact_2', 'item_interact_3',
            'lock_interact_1', 'lock_interact_2', 'lock_interact_3', 'lock_interact_4',
            // UI clicks
            'ui_click_1', 'ui_click_2', 'ui_click_3', 'ui_click_4', 'ui_click_6',
            // UI alerts
            'ui_alert_1',
            // UI confirm
            'ui_confirm',
            // UI notifications
            'ui_notification_1', 'ui_notification_2', 'ui_notification_3',
            'ui_notification_4', 'ui_notification_5', 'ui_notification_6',
            // UI reject
            'ui_reject',
            // Game sounds
            'chair_roll', 'message_received', 'phone_vibrate', 'phone_ringtone', 'desk_phone_ring', 'page_turn', 'message_sent', 'heartbeat', 'footsteps', 'drawer_open', 'rfid_unlock',
            'drink_gulp', 'eat_snack',
            // Combat / KO sounds
            'wilhelm_scream', 'body_fall',
            // Interaction sounds
            'keypad_beep', 'hit_impact', 'card_scan',
            // Punch swipe sounds
            'punch_swipe_jab', 'punch_swipe_cross',
            // The revolver
            'revolver_shot',
            // Hit grunt sounds
            'grunt_male_soft', 'grunt_male_heavy', 'grunt_female_soft', 'grunt_female_heavy',
            // Ambient room sounds
            'server_room_ventilation',
            // Room tone (slice 20): beds, the typing loop and the one-shots
            'office_ambient', 'kitchen_tone', 'typing_loop', 'copier_run', 'kettle_boil', 'coffee_machine', 'distant_phone',
            // Alarm klaxon and paper shredder (play_sound action)
            'klaxon', 'shredder_run'
        ];

        for (const soundName of soundNames) {
            try {
                this.sounds[soundName] = this.scene.sound.add(soundName, {
                    volume: this.getVolumeForSound(soundName)
                });
            } catch (error) {
                console.warn(`Failed to initialize sound: ${soundName}`, error);
            }
        }
    }

    /**
     * Determine volume level based on sound category
     */
    getVolumeForSound(soundName) {
        let category = 'effects';
        if (soundName.includes('ui_click') || soundName.includes('ui_confirm')) category = 'ui';
        else if (soundName.includes('ui_alert') || soundName.includes('ui_notification') || soundName.includes('ui_reject')) category = 'notifications';
        else if (soundName.includes('lockpick') || soundName.includes('chair') || soundName.includes('wilhelm') || soundName.includes('body_fall') || soundName.includes('hit_impact') || soundName.includes('punch_swipe') || soundName.includes('revolver_shot') || soundName.includes('grunt_')) category = 'effects';
        else if (soundName.includes('keypad_beep') || soundName.includes('card_scan')) category = 'interactions';
        else if (soundName.includes('item_interact') || soundName.includes('lock_interact')) category = 'interactions';
        else if (soundName.includes('message_received') || soundName.includes('phone_vibrate') || soundName.includes('phone_ringtone') || soundName.includes('message_sent')) category = 'notifications';
        else if (soundName.includes('page_turn')) category = 'interactions';

        return this.volumeSettings[category] * this.masterVolume;
    }

    /**
     * Play a sound by name
     * @param {string} soundName - Name of the sound to play
     * @param {Object} options - Optional: { volume, loop, delay }
     */
    play(soundName, options = {}) {
        if (!this.enabled) return;

        // console log
        console.log(`🔊 Playing sound: ${soundName}`);

        const sound = this.sounds[soundName];
        if (!sound) {
            console.warn(`Sound not found: ${soundName}`);
            return;
        }

        // Set volume if specified
        if (options.volume !== undefined) {
            this._writeVol(sound, options.volume * this.masterVolume);
        } else {
            this._writeVol(sound, this.getVolumeForSound(soundName));
        }

        // Set loop if specified
        if (options.loop !== undefined) {
            sound.setLoop(options.loop);
        }

        // Set delay if specified
        if (options.delay !== undefined) {
            this.scene.time.delayedCall(options.delay, () => {
                if (sound && !sound.isPlaying) {
                    sound.play();
                }
            });
        } else {
            sound.play();
        }
    }

    /**
     * Stop a sound by name
     */
    stop(soundName) {
        const sound = this.sounds[soundName];
        if (sound) {
            sound.stop();
        }
    }

    /**
     * Stop all sounds
     */
    stopAll() {
        for (const sound of Object.values(this.sounds)) {
            if (sound && sound.isPlaying) {
                sound.stop();
            }
        }
    }

    /**
     * Play a random UI click sound
     */
    playUIClick() {
        const clicks = ['ui_click_1', 'ui_click_2', 'ui_click_3', 'ui_click_4', 'ui_click_6'];
        const randomClick = clicks[Math.floor(Math.random() * clicks.length)];
        this.play(randomClick);
    }

    /**
     * Play a random UI notification sound
     */
    playUINotification() {
        const notifications = ['ui_notification_1', 'ui_notification_2', 'ui_notification_3', 'ui_notification_4', 'ui_notification_5', 'ui_notification_6'];
        const randomNotification = notifications[Math.floor(Math.random() * notifications.length)];
        this.play(randomNotification);
    }

    /**
     * Play a random item interaction sound
     */
    playItemInteract() {
        const sounds = ['item_interact_1', 'item_interact_2', 'item_interact_3'];
        const randomSound = sounds[Math.floor(Math.random() * sounds.length)];
        this.play(randomSound);
    }

    /**
     * Play a random lock interaction sound
     */
    playLockInteract() {
        const sounds = ['lock_interact_1', 'lock_interact_2', 'lock_interact_3', 'lock_interact_4'];
        const randomSound = sounds[Math.floor(Math.random() * sounds.length)];
        this.play(randomSound);
    }

    /**
     * Every volume this module sets goes through here and is remembered per sound. Phaser's
     * WebAudioSound reads `volume` back from gain.value, which only catches up with setVolume()
     * once the audio thread has run, so a read in the same task as a write is stale. Fades start
     * from the remembered value instead.
     */
    _writeVol(sound, v) {
        this._lastVol = this._lastVol || new WeakMap();
        this._lastVol.set(sound, v);
        sound.setVolume(v);
    }

    _readVol(sound) {
        const v = this._lastVol?.get(sound);
        return v !== undefined ? v : sound.volume;
    }

    /**
     * Play an ambient looping sound with fade-in
     * @param {string} soundName - Key of the ambient sound
     * @param {number} fadeInDuration - Fade-in duration in milliseconds (default 2000)
     */
    playAmbient(soundName, fadeInDuration = 2000) {
        if (!this.enabled || this.ambienceSuppressed) return;

        const sound = this.sounds[soundName];
        if (!sound) {
            console.warn(`Ambient sound not found: ${soundName}`);
            return;
        }

        if (sound.isPlaying) return;

        const targetVolume = this.volumeSettings.music * this.masterVolume;
        this._writeVol(sound, 0);
        sound.setLoop(true);
        sound.play();

        this.scene.tweens.addCounter({
            from: 0,
            to: targetVolume,
            duration: fadeInDuration,
            ease: 'Linear',
            onUpdate: (tween) => {
                this._writeVol(sound, tween.getValue());
            }
        });

        this.currentAmbient = soundName;
        console.log(`🎵 Ambient sound started: ${soundName}`);
    }

    /**
     * Stop the current ambient sound with fade-out
     * @param {number} fadeOutDuration - Fade-out duration in milliseconds (default 2000)
     */
    stopAmbient(fadeOutDuration = 2000) {
        if (!this.currentAmbient) return;

        const soundName = this.currentAmbient;
        const sound = this.sounds[soundName];
        this.currentAmbient = null;

        if (!sound || !sound.isPlaying) return;

        const startVolume = this._readVol(sound); // last value written, not the lagging gain read-back
        this.scene.tweens.addCounter({
            from: startVolume,
            to: 0,
            duration: fadeOutDuration,
            ease: 'Linear',
            onUpdate: (tween) => {
                this._writeVol(sound, tween.getValue());
            },
            onComplete: () => {
                if (sound.isPlaying) sound.stop();
            }
        });

        console.log(`🎵 Ambient sound stopping: ${soundName}`);
    }

    /**
     * Fade ambient sound to a target normalized volume (0–1).
     * Handles starting, volume transitions, and stopping in one method.
     * @param {string} soundName - Key of the ambient sound
     * @param {number} normalizedVolume - Target multiplier: 0 = stop, 0.25/0.5/1.0 = zone levels
     * @param {number} duration - Fade duration in ms (default 400)
     * @param {Object} opts - { crossfade }: with room tone (slice 20) a key change fades the old loop
     *   out in its own fields (_outgoing, _outgoingTween) instead of stopping it, and asking for the
     *   outgoing key while it fades turns it back.
     */
    fadeAmbientTo(soundName, normalizedVolume, duration = 400, opts = {}) {
        if (!this.enabled) return;
        // After the credits only a fade to silence is allowed; ending-audio.js has
        // already stopped the sound itself.
        if (this.ambienceSuppressed && normalizedVolume !== 0) return;
        const crossfade = !!opts?.crossfade;

        // A key with no sound: check it before anything is stopped. The current loop fades out
        // through the volume-0 path below (a step straight back finds it playing), never a cut.
        if (normalizedVolume !== 0 && !this.sounds[soundName]) {
            console.warn(`Ambient sound not found: ${soundName}`);
            if (this.currentAmbient) this.fadeAmbientTo(this.currentAmbient, 0, duration, opts);
            return;
        }

        // Crossfade turn-back: the outgoing loop is wanted again, so its fade-out is cancelled
        if (crossfade && this._outgoing && this._outgoing === soundName) {
            const t = this._outgoingTween;
            this._outgoing = null;
            this._outgoingTween = null;
            if (t) t.stop();
        }

        // Switch to a different sound (or silence under crossfade)
        if (this.currentAmbient && (this.currentAmbient !== soundName || (crossfade && normalizedVolume === 0))) {
            if (crossfade) {
                this._fadeOutgoing(duration);
            } else {
                const oldSound = this.sounds[this.currentAmbient];
                if (oldSound?.isPlaying) oldSound.stop();
                this.currentAmbient = null;
                if (this._ambientTween) { this._ambientTween.stop(); this._ambientTween = null; }
            }
        }

        if (normalizedVolume === 0) {
            this._ambientLevel = 0;
            if (!this.currentAmbient) return;
            const sound = this.sounds[this.currentAmbient];
            this.currentAmbient = null;
            if (this._ambientTween) { this._ambientTween.stop(); this._ambientTween = null; }
            if (!sound?.isPlaying) return;
            const startVol = this._readVol(sound);
            this._ambientTween = this.scene.tweens.addCounter({
                from: startVol,
                to: 0,
                duration,
                ease: 'Linear',
                onUpdate: (tween) => this._writeVol(sound, tween.getValue()),
                onComplete: () => { if (sound.isPlaying) sound.stop(); this._ambientTween = null; }
            });
            return;
        }

        // The duck (room tone: half under heard speech) is held here, so a recalculation keeps it
        this._ambientLevel = normalizedVolume;
        const targetVolume = this.volumeSettings.music * this.masterVolume * normalizedVolume * (this._ambientDuck ?? 1);
        const sound = this.sounds[soundName];

        if (!sound.isPlaying) {
            // Phaser merges this config into the sound's own, and setVolume(0) overwrites it too.
            // The lag is on the read side: WebAudioSound.volume reads gain.value, which only
            // catches up once the audio thread has run (see _readVol).
            sound.play({ loop: true, volume: 0 });
            this._writeVol(sound, 0);
            console.log(`🎵 Ambient sound started: ${soundName}`);
        }

        // Always keep currentAmbient in sync (may have been cleared by a fade-out tween)
        this.currentAmbient = soundName;

        if (this._ambientTween) { this._ambientTween.stop(); this._ambientTween = null; }
        // A fresh start has just been written as 0 (_writeVol), so this is 0 for it too.
        const startVol = this._readVol(sound);
        this._ambientTween = this.scene.tweens.addCounter({
            from: startVol,
            to: targetVolume,
            duration,
            ease: 'Linear',
            onUpdate: (tween) => this._writeVol(sound, tween.getValue()),
            onComplete: () => { this._ambientTween = null; }
        });
    }

    /** Crossfade: the current loop becomes the outgoing one and fades out; an older one still fading stops at once. */
    _fadeOutgoing(duration) {
        const older = this._outgoing ? this.sounds[this._outgoing] : null;
        const olderTween = this._outgoingTween;
        this._outgoing = null;
        this._outgoingTween = null;
        if (olderTween) olderTween.stop();
        if (older?.isPlaying) older.stop();
        const key = this.currentAmbient;
        const sound = this.sounds[key];
        this.currentAmbient = null;
        if (this._ambientTween) { this._ambientTween.stop(); this._ambientTween = null; }
        if (!sound?.isPlaying) return;
        this._outgoing = key;
        const t = this.scene.tweens.addCounter({
            from: this._readVol(sound),
            to: 0,
            duration,
            ease: 'Linear',
            onUpdate: (tween) => this._writeVol(sound, tween.getValue()),
            onComplete: () => {
                if (this._outgoingTween !== t) return;
                if (sound.isPlaying) sound.stop();
                this._outgoing = null;
                this._outgoingTween = null;
            }
        });
        this._outgoingTween = t;
    }

    /**
     * Room tone's duck (slice 20): a multiplier on the bed and the side loops (typing), 0.5 under
     * heard speech, 1 otherwise. Re-applies the current level at once.
     */
    setAmbientDuck(mult = 1, duration = 300) {
        const m = Math.max(0, Math.min(1, Number(mult)));
        if (m === (this._ambientDuck ?? 1)) return;
        this._ambientDuck = m;
        if (this.currentAmbient && this._ambientLevel > 0) {
            this.fadeAmbientTo(this.currentAmbient, this._ambientLevel, duration, { crossfade: true });
        }
        for (const [key, lvl] of Object.entries(this._sideLevels || {})) if (lvl > 0) this.fadeLoopTo(key, lvl, duration);
    }

    /**
     * A second looping layer beside the bed (room tone's typing loop): fade to a normalised level,
     * 0 fades out and stops. Ducks with the bed; its tween is tracked per key.
     */
    fadeLoopTo(key, normalizedVolume, duration = 400) {
        if (!this.enabled) return;
        if (this.ambienceSuppressed && normalizedVolume !== 0) return;
        const sound = this.sounds[key];
        if (!sound) return;
        this._sideLevels = this._sideLevels || {};
        this._sideTweens = this._sideTweens || {};
        this._sideLevels[key] = normalizedVolume;
        const prev = this._sideTweens[key];
        this._sideTweens[key] = null;
        if (prev) prev.stop();
        if (normalizedVolume === 0 && !sound.isPlaying) return;
        // Phaser merges the play config and setVolume(0) overwrites it; the gain read-back lags (see _readVol)
        if (!sound.isPlaying) { sound.play({ loop: true, volume: 0 }); this._writeVol(sound, 0); }
        const target = this.volumeSettings.music * this.masterVolume * normalizedVolume * (this._ambientDuck ?? 1);
        const t = this.scene.tweens.addCounter({
            from: this._readVol(sound),
            to: target,
            duration,
            ease: 'Linear',
            onUpdate: (tween) => this._writeVol(sound, tween.getValue()),
            onComplete: () => {
                if (this._sideTweens[key] !== t) return;
                this._sideTweens[key] = null;
                if (normalizedVolume === 0 && sound.isPlaying) sound.stop();
            }
        });
        this._sideTweens[key] = t;
    }

    /**
     * Keep room ambience off (the end credits) or allow it again. Turning it on
     * forgets the current ambient and cancels its fade; the caller stops the sound,
     * since the scene (and its tweens) is paused under the credits.
     */
    suppressAmbience(on = true) {
        this.ambienceSuppressed = !!on;
        if (!on) return;
        this._suppressedAmbientKey = this.currentAmbient;
        this.currentAmbient = null;
        if (this._ambientTween) { this._ambientTween.stop(); this._ambientTween = null; }
        // Room tone: the crossfade's outgoing loop and the side loops (looping, so ending-audio stops them)
        if (this._outgoingTween) { this._outgoingTween.stop(); this._outgoingTween = null; }
        this._outgoing = null;
        for (const k of Object.keys(this._sideTweens || {})) { this._sideTweens[k]?.stop?.(); this._sideTweens[k] = null; }
        this._sideLevels = {};
    }

    /**
     * Set master volume (0-1)
     */
    setMasterVolume(volume) {
        this.masterVolume = Math.max(0, Math.min(1, volume));
        // Update all active sounds
        for (const sound of Object.values(this.sounds)) {
            if (sound) {
                this._writeVol(sound, this.getVolumeForSound(sound.key));
            }
        }
    }

    /**
     * Set category volume
     */
    setCategoryVolume(category, volume) {
        if (this.volumeSettings[category] !== undefined) {
            this.volumeSettings[category] = Math.max(0, Math.min(1, volume));
        }
    }

    /**
     * Toggle sound on/off
     */
    toggle() {
        this.enabled = !this.enabled;
        return this.enabled;
    }

    /**
     * Set enabled/disabled
     */
    setEnabled(enabled) {
        this.enabled = enabled;
    }

    /**
     * Check if sounds are enabled
     */
    isEnabled() {
        return this.enabled;
    }
}

export default SoundManager;

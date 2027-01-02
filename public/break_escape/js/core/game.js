// IMPORTANT: version must match all other imports of rooms.js — mismatched ?v= strings
// create separate module instances with separate rooms objects, causing state to diverge.
import { installCallAway } from '../systems/call-away.js';
import { initializeRooms, calculateWorldBounds, calculateRoomPositions, createRoom, revealRoom, updatePlayerRoom, rooms } from './rooms.js';
import { createPlayer, updatePlayerMovement, movePlayerToPoint, facePlayerToward, startHoldWalk, stopHoldWalk, stopClickToMove, getMoveSerial, isWalkingTo, player, isMoving as playerIsMoving } from './player.js';
import { resumeSpawnFor } from './resume-spawn.js';
import { swallowWorldPressAfterClose, notePanelPress } from './world-click-guard.js';
import { respawnCheckpointFor } from './respawn-checkpoint.js';
import { chooseBootRoom, visitedRoomsForBoot } from './ko-respawn.js';
import { minigameBlocksAttacks, startWakeGrace } from '../systems/npc-attack-guard.js';
import { setHeldFormatVersion, showBootstrapRefusal } from '../format-guard.js';
import { initializeInventory, processInitialInventoryItems, registerTrayRule, refreshInventoryTray } from '../systems/inventory.js';
import { checkObjectInteractions, setGameInstance, isObjectInInteractionRange, restoreWifiCardsSeen } from '../systems/interactions.js';
import { wallClearFrom, findClearStandPoint, sameRoomFrom, playerFeet, roomIdOfTarget } from '../systems/interaction-walls.js';
import { openDoorwayWalkThrough, canonicalDoorway, inDoorwayTapZone, personAgainst } from '../systems/path-doorways.js';
import { sharedTwinYieldsToCurrentRoom, aimX, reachX, reachY, withoutChairsIfOthers, takeablesBeforeChairs, npcGivesWay, objectIdOf, withoutLeavingNpcsIfObjects, walkAwayTracker, occupantUnderTap, npcStandPoint, npcStandPointAllSides, npcTalkMute, freshCardPick } from '../systems/interaction-reach.js';
import '../systems/door-gaps.js'; // registers open-doorway lookup for combat reach
import { backWallFoot } from '../systems/back-wall-tap.js';
import { createInfoLabel, updateInfoLabel } from '../ui/info-label.js';
import { shouldShowTutorialPrompt, removeCreditsLoadingCover } from '../ui/load-gates.js';
import { preloadPixelFont } from '../utils/pixel-text.js';
import { tickReceptacleLabels, resetReceptacleLabels } from '../systems/receptacle-labels.js';
import { showInteractionMenu, isInteractionMenuOpen, closeInteractionMenu, tickInteractionMenu, openHandIcon, jabHandIcon, talkIcon } from '../ui/interaction-menu.js';
import { menuIconsFor } from '../ui/menu-icons.js';
import { resolveObjectField, evaluateGlobalCondition } from '../utils/conditional-text.js';
import { worldObservations } from '../utils/pc-observations.js';
import { introduceScenario } from '../utils/helpers.js';
import '../minigames/index.js';
import SoundManager from '../systems/sound-manager.js';
import { initPlayerHealth, peekRespawnMark } from '../systems/player-health.js';
import { startPlayerRegen } from '../systems/player-regen.js';
import { initNPCHostileSystem } from '../systems/npc-hostile.js';
import { COMBAT_CONFIG } from '../config/combat-config.js';
import { initCombatDebug } from '../utils/combat-debug.js';
import { DamageNumbersSystem } from '../systems/damage-numbers.js';
import { ScreenEffectsSystem } from '../systems/screen-effects.js';
import { createGlimpse } from '../systems/glimpse.js';
import { createCameraLook } from '../systems/camera-look.js';  // a room's cameraLook setting (sets window.cameraLook)
import { createPhoneCallCamera } from '../systems/phone-call-camera.js';
import { SpriteEffectsSystem } from '../systems/sprite-effects.js';
import { AttackTelegraphSystem } from '../systems/attack-telegraph.js';
import { NPCGuardLook } from '../systems/npc-guard-look.js';  // NPC blocking: shield, clink, spark, break, first-block tip
import { NPCAreaAttacks, defaultAreaDeps, queueAreaCracks } from '../systems/npc-area-attack.js';
import { HealthUI } from '../ui/health-ui.js';
import { NPCHealthBars } from '../ui/npc-health-bars.js';
import { installBossBar } from '../ui/boss-bar.js';
import { NPCInfluencePips } from '../ui/npc-influence-pips.js';
import { GameOverScreen } from '../ui/game-over-screen.js';
import { createPlayerHUD } from '../ui/hud.js';
import { PlayerCombat, punchOrigin, punchConeHalfAngle, attacksDisabled } from '../systems/player-combat.js';
import { punchLandsFrom, punchSearchRadius, isBossHostile } from '../systems/punch-reach.js';
import { NPCCombat } from '../systems/npc-combat.js';
import { ApiClient } from '../api-client.js'; // Import to ensure window.ApiClient is set
import '../systems/npc-work.js'; // Access slice 9.2: sets window.npcWork (the use verdict) before the needs system runs
import { installNpcReports } from '../systems/npc-reports.js'; // Access slice 9.2 (5.4): ready before the needs system's first tick (R1 m2)
import { installNpcWorkarounds } from '../systems/npc-workarounds.js'; // Access slice 9.2 B (6): listening before a restored hand-over is emitted
import { installFriendfacePhones } from '../systems/friendface-phone.js'; // q35: Friendface phone items, their open route and the post blip
import { socialOverlayParams } from '../minigames/framework/social-overlay.js';
import { installSocialFeed } from '../systems/social-feed.js'; // Access slice 9.2 C (8.3): revealed posts in place before the browser can open
import { getTutorialManager, openingScreenUp } from '../systems/tutorial-manager.js';
import tutorialCasebook from '../systems/tutorial-casebook.js';  // the scenario's casebook steps (sets window.tutorialCasebook)
import { TILE_SIZE, SPRITE_PADDING_BOTTOM_ATLAS, SPRITE_PADDING_BOTTOM_LEGACY, DOOR_INTERACTION_RANGE, INTERACTION_RANGE, ARRIVAL_THRESHOLD } from '../utils/constants.js';
import { initScenarioMusicEvents } from '../music/scenario-music-events.js';
import { setScenarioVoiceDuck } from '../music/voice-duck.js';
import { ScenarioTimerUI } from '../ui/scenario-timer.js';  // [Phase 5] Countdown timer HUD widget
import { installObjectTints } from '../systems/object-tints.js';  // tint_objects colours, kept per room
import { ScenarioTimerDispatcher } from '../ui/scenario-timer-dispatcher.js';  // [Phase 5] Timer event dispatcher
import { ProgressBarTimers } from '../ui/progress-bar-timers.js';  // "progressBar" timers' fill, passed to forGame
import { GameClock } from '../systems/game-clock.js';  // Elapsed game time (resumes after a reload) and the in-game clock
import { sightChallengeWatcher } from '../systems/npc-sight-challenge.js';  // Opt-in los.challengeOnSight guards
import { createDoorWalkIn, sameDoorway } from '../systems/door-walk-in.js';  // A tap past a shut door opens it and walks on to the tapped thing
import { shutDoorForTap, openWays, openlyReachable, targetInLineWithDoor } from'../systems/door-tap-through.js';  // A tap in the next room opens the shut door on the way
import { REPEAT_WINDOW_MS } from '../systems/interaction-repeat.js';
import { createGateWalkThrough } from '../systems/gate-walk-through.js';  // A tap or E on an open gate walks him through it
import { createPendingGateWalk } from '../systems/pending-gate-walk.js';  // A far click on an open gate, re-checked in reach
import { tapWorldPoint, drawnAbove, tapPickList, farUnderTap, npcYieldsToObject, npcYieldTarget, opaqueAt, opaqueNear, objectStandPoint, objectWalkOpts, createPendingTapUse, pixelHits, soleHit, objectOverNpcs, seatedNpcOverObject, overlapStandPoint, overlapRetryTarget, seatsGiveWay, smallObjectSlopPoint, keepsTapNpc, ownSeatPick, farSeatUnderTap } from '../systems/tap-pick.js';  // A tap goes to the thing under the pointer; far objects walked to, then used; overlaps ask
import { standerYieldsToBody, standsAsideForBody } from '../systems/tap-pick.js';  // A tap on a body beside a standing person is the body's
import { doorGates } from '../systems/door-gates.js';  // Gate doors: open for listed NPCs, hold, relock (sets window.doorGates)
import '../systems/npc-sight-occlusion.js';  // Walls, doors and tall props block NPC sight (sets window.npcSightOcclusion)
import { CommandBoardRecorder } from '../minigames/command-board/command-board-timeline.js';  // Board entries stamped as they happen
import { initLighting } from '../systems/lighting.js';
import { installSeating } from '../systems/seating.js';  // Sitting on chairs (sets window.seating)
import { installBehindWallFade } from '../systems/behind-wall-fade.js';  // Fades a south room's back wall while the player is behind it
import { installSuspectCalls } from '../systems/suspect-calls.js';  // Calls to people in the building (sets window.suspectCalls)
import { collectCharacterSprites, queueCharacterAtlases, ensureCharacterTexture, gunAtlasKeys } from '../systems/character-textures.js';
import { mailScheduler, flattenSavedMailState } from '../systems/mail-scheduler.js';  // Mail jobs and mailState (social missions)
import { installTimedEmails } from '../systems/mail-ink.js';  // Ink-driven plain email: contacts' timedEmails
import { writeGlobal as writeMailGlobal } from '../systems/global-writer.js';
import { isGone } from '../utils/phaser-alive.js';
import { createSeatTap, postSeatKey } from '../systems/seat-station.js';  // BL1 seat laptop: a tap on an away worker's seat uses their workstation
import '../systems/mail-runner.js';  // Registers the ink-job runner on the mail scheduler (P1-J); self-installs on import after mailScheduler
import { notifyNewMail } from '../minigames/mail-client/mail-notification.js';  // HUD/bark for delivered mail (P1-F)
import { watchReadinessGlobals } from '../systems/social-intel.js';  // needsGlobal readiness slots re-check on a global change
import { installScenarioTriggers } from '../systems/scenario-triggers.js';  // Top-level `triggers` (deduction plan 5.2); null without the array
import { installDeductionRuntime } from '../systems/deduction-runtime.js';  // The deduction runtime (plan 5.5); null without social.deduction
import { installDoomBar } from '../systems/doom-bar.js';  // The doom bar's runtime (doom design 5); null without a top-level doom block
import { chosenPlayerSprite, playerTalkPath } from '../utils/player-avatar.js';  // aw9: the chosen avatar wins, the portrait follows
import { pcSessions } from '../systems/pc-sessions.js';  // Sign-in PC sessions (access model 5.3; sets window.pcSessions)
import { networkLinks } from '../systems/network-links.js';  // Footholds and the jack (slice 9.3a; sets window.networkLinks)
import { wifiPanel } from '../systems/wifi-panel.js';  // Wi-Fi panel rows and portal (ca20 E1; sets window.wifiPanel)
import { plantHiding } from '../systems/plant-hiding.js';  // Hide a device in any plant (plant-hiding plan; sets window.plantHiding)
import { tilemapTiledJSON, registerRoomMaps, queueRoomMapsForScenario, missingRoomMaps, roomTypesOf, ensureRoomMaps, ensureRoomMap } from '../systems/room-maps.js';  // Room maps load only for the rooms a scenario names (sets window.RoomMaps)
import '../systems/room-preload.js';  // Room preload planner and loader helpers (off by default; sets window.roomPreload)
import '../systems/room-dormancy.js';  // Dormant preview rooms: camera filter, wake seams (sets window.roomDormancy; S3a)
import '../systems/room-wake.js';  // Wake triggers and the first-entry handshake (sets window.roomWake, window.firstEntry; S3b)
import '../systems/dispensers.js';  // Coffee, water and fridge dispensers (no imports; sets window.dispensers)
import { applyPanelHideNote } from '../ui/objectives-panel-hide-note.js';  // Hide a panel built while an ending overlay is up
import { installCombatHintOnHostile } from '../systems/combat-input.js';  // Tell a player who skipped the tutorial how to fight when a fight starts
import '../ui/fight-tip.js';  // hostile.fightTip, placed clear of the fight (sets window.showFightTip)
import '../ui/combat-hint-callout.js';  // That hint's callout by the Punch button (sets window.showCombatHint)
import { installPostitMarks } from '../systems/postit-marks.js';  // Sticky note picture on sign-in PCs (slice 9.1, 5.3)

// Global variables that will be set by main.js
let gameScenario;

/**
 * gameClock.anchors: jump the in-game clock when an anchor's condition first holds.
 * Checked as soon as a global the condition names changes (so a text sent right after
 * is stamped after the jump), and once a second for globals set without an event.
 */
function watchGameClockAnchors(clock) {
    const prev = window._gameClockAnchorWatch;
    if (prev) {
        clearInterval(prev.timer);
        prev.subs.forEach(([name, fn]) => window.eventDispatcher?.off?.(name, fn));
        window._gameClockAnchorWatch = null;
    }
    if (!clock?.anchors?.length) return;
    const check = () => clock.checkAnchors(c => evaluateGlobalCondition(c, window.gameState?.globalVariables || {}));
    const names = new Set(clock.anchors.flatMap(a => Array.from(a.condition.matchAll(/globalVars\.(\w+)/g), m => m[1])));
    const subs = [...names].map(n => [`global_variable_changed:${n}`, check]);
    subs.forEach(([name, fn]) => window.eventDispatcher?.on?.(name, fn));
    window._gameClockAnchorWatch = { timer: setInterval(check, 1000), subs };
    check();
}

// Room maps (Tiled JSON), one literal line per map: the validators read the room types from these lines.
// Only the maps a scenario's rooms name are loaded (systems/room-maps.js); every key stays here so a saved
// game keeps its rooms. Held art sets list their own maps in systems/art-sets.js.
export const ROOM_MAPS = [
    tilemapTiledJSON('room_reception', 'rooms/room_reception.json'),
    tilemapTiledJSON('room_office', 'rooms/room_office.json'),
    tilemapTiledJSON('room_ceo', 'rooms/room_ceo.json'),
    tilemapTiledJSON('room_closet', 'rooms/room_closet.json'),
    tilemapTiledJSON('room_bb_store', 'rooms/room_bb_store.json'), // Biometric Breach storage closet: room_m09_tape without its m09 sign, keypad, legend and reel deck, plus a wall safe spot
    tilemapTiledJSON('room_servers', 'rooms/room_servers.json'),

    // Load new variable-sized rooms for grid system
    tilemapTiledJSON('small_room_1x1gu', 'rooms/small_room_1x1gu.json'),
    tilemapTiledJSON('small_room_storage_1x1gu', 'rooms/small_room_storage_1x1gu.json'),
    tilemapTiledJSON('hall_1x2gu', 'rooms/hall_1x2gu.json'),

    // Load additional office room variants
    tilemapTiledJSON('room_meeting', 'rooms/room_meeting.json'), // Meeting room layout
    tilemapTiledJSON('room_break', 'rooms/room_break.json'), // Meeting room layout variant
    tilemapTiledJSON('room_it', 'rooms/room_IT.json'),     // IT office with servers and tech equipment
    tilemapTiledJSON('room_hospital_ward', 'rooms/room_hospital_ward.json'), // Large hospital ward (2x wide) for healthcare scenarios
    tilemapTiledJSON('room_battery_hall',  'rooms/room_battery_hall.json'),  // SIS02: industrial lithium-ion battery storage hall
    tilemapTiledJSON('room_control_1x2gu', 'rooms/room_control_1x2gu.json'), // SIS02: SCADA control room (1x2 grid units)
    tilemapTiledJSON('room_archive_1x2gu', 'rooms/room_archive_1x2gu.json'), // SIS03: evidence archive / document storage room (1x2 grid units)
    tilemapTiledJSON('room_library_1x2gu', 'rooms/room_library_1x2gu.json'), // library / reading room (1x2 grid units)

    // Load small office 1x1 GU room variants
    // standard room with items along north wall, plus 2 variants with different item arrangements for variety
    tilemapTiledJSON('small_office_room1_1x1gu', 'rooms/small_office_room1_1x1gu.json'),
    tilemapTiledJSON('small_office_room2_1x1gu', 'rooms/small_office_room2_1x1gu.json'),
    tilemapTiledJSON('small_office_room3_1x1gu', 'rooms/small_office_room3_1x1gu.json'),
    tilemapTiledJSON('small_office_room4_1x1gu', 'rooms/small_office_room4_1x1gu.json'), // Left-desk small office variant

    // Load small closet/utility room variants
    tilemapTiledJSON('small_room_closet_east_connections_only_1x1gu', 'rooms/small_room_closet_east_connections_only_1x1gu.json'), // Closet with east door only

    // Generated layout variants (existing tilesets/objects only)
    tilemapTiledJSON('room_security', 'rooms/room_security.json'), // Dual-desk security office
    tilemapTiledJSON('room_lab', 'rooms/room_lab.json'),           // Tech/lab workbench room
    tilemapTiledJSON('room_hospital_office', 'rooms/room_hospital_office.json'), // Hospital admin office (room6)
    tilemapTiledJSON('room_hospital_office_it', 'rooms/room_hospital_office_it.json'), // Hospital IT department: desk bank, workbench, comms rack
    tilemapTiledJSON('room_hospital_office_cto', 'rooms/room_hospital_office_cto.json'), // Hospital executive office: one desk, meeting chairs, bookcases
    tilemapTiledJSON('room_hospital_office_security', 'rooms/room_hospital_office_security.json'), // Hospital security office: CCTV desk, key cabinet, lockers
    tilemapTiledJSON('room_hospital_cto_office', 'rooms/room_hospital_cto_office.json'), // Small hospital CTO office (room6)
    tilemapTiledJSON('room_hospital_reception', 'rooms/room_hospital_reception.json'), // Hospital reception (room6)
    tilemapTiledJSON('room_hospital_meeting', 'rooms/room_hospital_meeting.json'), // Hospital conference room (room6)
    tilemapTiledJSON('room_hospital_servers', 'rooms/room_hospital_servers.json'), // Hospital server room (room6)
    tilemapTiledJSON('room_hospital_hall', 'rooms/room_hospital_hall.json'), // Hospital corridor (2x1 GU, baked-in south wall)
    tilemapTiledJSON('room_hospital_hall_ward', 'rooms/room_hospital_hall_ward.json'), // Hospital corridor variant: trolley bed, IV pump, alarm panel
    tilemapTiledJSON('room_hospital_hall_waiting', 'rooms/room_hospital_hall_waiting.json'), // Hospital corridor variant: row of waiting seats
    tilemapTiledJSON('room_hospital_waiting_1x1gu', 'rooms/room_hospital_waiting_1x1gu.json'), // Small hospital waiting area / vestibule (1x1 GU)
    tilemapTiledJSON('room_hospital_storage_1x1gu', 'rooms/room_hospital_storage_1x1gu.json'), // Small hospital store room (1x1 GU)
    tilemapTiledJSON('room_hospital_staff', 'rooms/room_hospital_staff.json'), // Hospital night staff / handover room (room6, 2x2 GU, doors on all four sides)
    // University (campus) rooms, builder maps in scripts/generate_rooms.py (room_uni_*)
    tilemapTiledJSON('room_uni_foyer', 'rooms/room_uni_foyer.json'), // University foyer / atrium: crest, heritage display, recruiter's stand (2x2 GU)
    tilemapTiledJSON('room_uni_lab', 'rooms/room_uni_lab.json'), // Computer teaching lab: two benches of PCs, projector screen, whiteboard (2x2 GU)
    tilemapTiledJSON('room_uni_common', 'rooms/room_uni_common.json'), // Student common room: lockers, kitchenette, snack machine, sofa (2x2 GU)
    tilemapTiledJSON('room_uni_corridor', 'rooms/room_uni_corridor.json'), // University corridor: lockers, noticeboard, pigeonholes, drop box (2x1 GU, two visible floor rows)
    tilemapTiledJSON('room_uni_library', 'rooms/room_uni_library.json'), // Library front desk: shelves, issue desk, floor safe slot (2x1 GU, two visible floor rows)
    tilemapTiledJSON('room_uni_office', 'rooms/room_uni_office.json'), // Academic's office: door card, whiteboard slot, desk with PC (2x1 GU, two visible floor rows)
    tilemapTiledJSON('room_uni_workshop', 'rooms/room_uni_workshop.json'), // Maker space / workshop: scoreboard and build screens, island workbench (2x2 GU)
    tilemapTiledJSON('room_uni_lecture', 'rooms/room_uni_lecture.json'), // Lecture theatre: whiteboard, projector screen, bench and lectern, three tiered seat rows (4x2 GU)
    tilemapTiledJSON('room_uni_special', 'rooms/room_uni_special.json'), // Special Collections: bookcases, reading table on a rug, archive safe slot (2x2 GU)
    tilemapTiledJSON('room_uni_seminar', 'rooms/room_uni_seminar.json'), // Seminar room: whiteboard between blinds, long table, flip chart (2x2 GU)
    tilemapTiledJSON('room_uni_staff', 'rooms/room_uni_staff.json'), // Open-plan staff office: three desk pods, kitchenette, pigeonholes, photocopier (4x2 GU)
    tilemapTiledJSON('room_eh02_lounge', 'rooms/room_eh02_lounge.json'), // eh02's Guest Lounge: room_uni_staff's shell with sofas, club chairs and lounge tables (4x2 GU)
    tilemapTiledJSON('room_uni_foyer_night', 'rooms/room_uni_foyer_night.json'), // Foyer in the evening, fair taken down: crest, display, waiting seats (2x2 GU; crypto4)
    tilemapTiledJSON('room_uni_common_dropin', 'rooms/room_uni_common_dropin.json'), // Common room round a drop-in table, wall screen and sofa (2x2 GU; crypto4)
    tilemapTiledJSON('room_uni_lab3', 'rooms/room_uni_lab3.json'), // Lab 3: two PC benches, shared PC by the S door with notice and sign-in sheet (2x2 GU; crypto4)
    // Awareness training rooms, one per company (copies of room_uni_seminar, hand-maintained with room_edit.py)
    tilemapTiledJSON('room_aw_brightwell', 'rooms/room_aw_brightwell.json'), // Brightwell Foods finance training room (2x2 GU)
    tilemapTiledJSON('room_aw_tarrowby', 'rooms/room_aw_tarrowby.json'), // Tarrowby Logistics depot training room (2x2 GU)
    tilemapTiledJSON('room_aw_quayholt', 'rooms/room_aw_quayholt.json'), // Quayholt Insurance service-desk training room (2x2 GU)
    tilemapTiledJSON('room_aw_merrin_sallow', 'rooms/room_aw_merrin_sallow.json'), // Merrin & Sallow Architects studio meeting room (2x2 GU)
    tilemapTiledJSON('room_aw_carrholme', 'rooms/room_aw_carrholme.json'), // Carrholme Services support-services training room (2x2 GU)
    tilemapTiledJSON('room_aw_merrin_lobby', 'rooms/room_aw_merrin_lobby.json'), // Merrin & Sallow reception lobby (E12; uses the room_aw_merrin_sallow sheet)
    tilemapTiledJSON('room_zds_reception', 'rooms/room_zds_reception.json'), // m03 Zero Day lobby: WHITEHAT sign, marble desk, plaque, awards, leather sofa (2x2 GU)
    tilemapTiledJSON('room_zds_conference', 'rooms/room_zds_conference.json'), // m03 boardroom: whiteboard, wall screen, walnut table, leather chairs (2x2 GU)
    tilemapTiledJSON('room_zds_office', 'rooms/room_zds_office.json'), // m03 consultant's office: desk with PC and photo, review, camp bed (2x2 GU)
    tilemapTiledJSON('room_zds_ceo', 'rooms/room_zds_ceo.json'), // m03 CEO office: mahogany desk, portrait, filing cabinet, drinks cabinet, rug (2x2 GU)
    tilemapTiledJSON('room_zds_servers', 'rooms/room_zds_servers.json'), // m03 server room: two rack rows, marketplace board, wall safe, VM desk, ops bench (2x2 GU)
    tilemapTiledJSON('room_zds_hall', 'rooms/room_zds_hall.json'), // m03 corridor: threat map, WHITEHAT sign, water cooler, planter (2x1 GU, 10x6)
    tilemapTiledJSON('room_zds_hall_exec', 'rooms/room_zds_hall_exec.json'), // m03 executive-wing corridor: carpet, prints, clock, PRIVATE plate (2x1 GU, 10x6)
    tilemapTiledJSON('room_aes_hall1', 'rooms/room_aes_hall1.json'), // m04 Battery Hall 1: Rack Bank C rows, dial thermometer, status display, H2 detector (4x2 GU, 20x10)
    tilemapTiledJSON('room_aes_hall2', 'rooms/room_aes_hall2.json'), // m04 Battery Hall 2 / inverter room: banks A and B, BMS cabinet, inverter rows (4x2 GU, 20x10)
    tilemapTiledJSON('room_aes_plant', 'rooms/room_aes_plant.json'), // m04 inverter / plant room: ESD station, switchgear, transformer, generator, bench (2x2 GU)
    tilemapTiledJSON('room_aes_workshop', 'rooms/room_aes_workshop.json'), // m04 engineering workshop: terminal bench, test bench, OT racks (2x2 GU)
    tilemapTiledJSON('room_aes_security', 'rooms/room_aes_security.json'), // m04 security office: camera wall, console, lockers (2x2 GU)
    tilemapTiledJSON('room_aes_ops', 'rooms/room_aes_ops.json'), // m04 operations office: duty engineer's desk, kitchenette, noticeboard (2x2 GU)
    tilemapTiledJSON('room_aes_reception', 'rooms/room_aes_reception.json'), // m04 gatehouse reception: Albion sign, security counter, PPE station (2x2 GU)
    tilemapTiledJSON('room_aes_control', 'rooms/room_aes_control.json'), // m04 SCADA control room: HMI console, operator chairs (2x1 GU, 10x6)
    tilemapTiledJSON('room_aes_dock', 'rooms/room_aes_dock.json'), // m04 loading dock: roller shutter, pallets, bay lines (2x2 GU)
    tilemapTiledJSON('room_hce_trading', 'rooms/room_hce_trading.json'), // m06 HashChain trading floor: ticker, market wall, trading desks (2x2 GU)
    tilemapTiledJSON('room_hce_lobby', 'rooms/room_hce_lobby.json'), // m06 HashChain lobby: wordmark, curved desk, ATM, lounge (2x2 GU)
    tilemapTiledJSON('room_hce_hall', 'rooms/room_hce_hall.json'), // m06 HashChain checkpoint: noticeboard, guard desk (2x1 GU, 10x6)
    tilemapTiledJSON('room_hce_office', 'rooms/room_hce_office.json'), // m06 HashChain Irina's office: bookcases, maths whiteboard, desk (2x2 GU)
    tilemapTiledJSON('room_hce_lab', 'rooms/room_hce_lab.json'), // m06 HashChain blockchain lab: mining rigs, node shelf, analyst desks (2x2 GU)
    tilemapTiledJSON('room_hce_servers', 'rooms/room_hce_servers.json'), // m06 HashChain server room: rack rows, ops bench, console (2x2 GU)
    tilemapTiledJSON('room_hce_vault', 'rooms/room_hce_vault.json'), // m06 HashChain data centre: custody cage, HSMs, custody console (2x2 GU)
    tilemapTiledJSON('room_hce_exec_hall', 'rooms/room_hce_exec_hall.json'), // m06 HashChain executive wing: runner, press clipping, console table (2x1 GU, 10x6)
    tilemapTiledJSON('room_hce_ceo', 'rooms/room_hce_ceo.json'), // m06 HashChain Satoshi's office: desk, screens, display case, sofa (2x2 GU)
    tilemapTiledJSON('room_qdc_lobby', 'rooms/room_qdc_lobby.json'), // m05 QDC reception: wordmark, security desk, speed gates, waiting area (2x2 GU)
    tilemapTiledJSON('room_qdc_hall', 'rooms/room_qdc_hall.json'), // m05 QDC main corridor: noticeboard, posters, vending (2x1 GU, 10x6)
    tilemapTiledJSON('room_qdc_server_hall', 'rooms/room_qdc_server_hall.json'), // m05 QDC server hallway: badge reader, notices, comms cabinet (2x1 GU, 10x6)
    tilemapTiledJSON('room_qdc_break', 'rooms/room_qdc_break.json'), // m05 QDC break room: kitchenette, espresso, tables, sofa (2x2 GU)
    tilemapTiledJSON('room_ca20_cafe', 'rooms/room_ca20_cafe.json'), // ca20 BeanBarrow café: a copy of room_qdc_break under its own name (10x10)
    tilemapTiledJSON('room_qdc_open', 'rooms/room_qdc_open.json'), // m05 QDC open-plan office: desk banks, IT corner, rollout screen (2x2 GU)
    tilemapTiledJSON('room_qdc_torres', 'rooms/room_qdc_torres.json'), // m05 QDC Torres' office: desk, bookcase, lattice board, family drawing (2x2 GU)
    tilemapTiledJSON('room_qdc_security', 'rooms/room_qdc_security.json'), // m05 QDC security office (Patricia): CCTV wall, suspects board, filing (2x2 GU)
    tilemapTiledJSON('room_qdc_servers', 'rooms/room_qdc_servers.json'), // m05 QDC server room: rack rows, research terminal, drop-site bench (2x2 GU)
    tilemapTiledJSON('room_qdc_vault', 'rooms/room_qdc_vault.json'), // m05 QDC key vault: key safes, HSM racks, upload terminal (2x2 GU)
    tilemapTiledJSON('room_hq_lobby', 'rooms/room_hq_lobby.json'), // m08 SAFETYNET HQ lobby: reception, alert screen, memorial wall, security line (2x2 GU)
    tilemapTiledJSON('room_hq_director', 'rooms/room_hq_director.json'), // m08 SAFETYNET Director's office: desk on a rug, safe, bookcase, credenza (2x2 GU)
    tilemapTiledJSON('room_hq_ops', 'rooms/room_hq_ops.json'), // m08 SAFETYNET operations floor, painted (camp_e): its floor sheet and props load with art set m07_hq_ops (2x2 GU)
    tilemapTiledJSON('room_hq_intel', 'rooms/room_hq_intel.json'), // m08 SAFETYNET intelligence analysis, painted (camp_g): its floor sheet and props load with art set m08_intel (10x6)
    tilemapTiledJSON('room_hq_servers', 'rooms/room_hq_servers.json'), // m08 SAFETYNET server room: two rack rows, GitList and relay desks (2x2 GU)
    tilemapTiledJSON('room_hq_archives', 'rooms/room_hq_archives.json'), // m08 SAFETYNET security archives: shelves, mobile stack, desks (2x1 GU, 10x6)
    tilemapTiledJSON('room_hq_crypto', 'rooms/room_hq_crypto.json'), // m08 SAFETYNET cryptography lab: key cabinet, cipher board, Enigma, desks (2x2 GU)
    tilemapTiledJSON('room_hq_interview', 'rooms/room_hq_interview.json'), // m08 SAFETYNET interrogation suite, painted (camp_l): its floor sheet and props load with art set m08_interview (2x2 GU)
    tilemapTiledJSON('room_hq_break', 'rooms/room_hq_break.json'), // m08 SAFETYNET staff room: kitchenette, coffee machine, three lockers, tables (2x2 GU)
    tilemapTiledJSON('room_qdc_lab', 'rooms/room_qdc_lab.json'), // m05 QDC Heisenberg lab: cryostat, laser bench, glovebox, lab bench (2x2 GU)
    tilemapTiledJSON('room_pnw_checkpoint', 'rooms/room_pnw_checkpoint.json'), // m07 PNW Grid security checkpoint: guard counter, muster board, screening lane (2x2 GU)
    tilemapTiledJSON('room_pnw_ops', 'rooms/room_pnw_ops.json'), // m07 PNW Grid operations floor: video wall, substation map, console rows, supervisor's dais (2x2 GU)
    tilemapTiledJSON('room_pnw_servers', 'rooms/room_pnw_servers.json'), // m07 PNW Grid server hall: rack rows, SCADA backup server, VM terminal, relay (2x2 GU)
    tilemapTiledJSON('room_pnw_scada', 'rooms/room_pnw_scada.json'), // m07 PNW Grid SCADA control, painted (camp_d): its floor sheet and props load with art set m07_scada (10x6)
    tilemapTiledJSON('room_pnw_genhall', 'rooms/room_pnw_genhall.json'), // m07 PNW Grid backup generation hall: ATS-1, gensets, day tank (4x2 GU, 20x10)
    tilemapTiledJSON('room_pnw_vault', 'rooms/room_pnw_vault.json'), // m07 PNW Grid cable vault: cable ladder, splice, trench (2x1 GU, 10x6)
    tilemapTiledJSON('room_m09_dock', 'rooms/room_m09_dock.json'), // m09 Mountain States Records & Retention loading dock yard: shutter, guard hut desk, pallets, fence (2x2 GU)
    tilemapTiledJSON('room_m09_front', 'rooms/room_m09_front.json'), // m09 Mountain States Records & Retention front desk: counter, Noor's desk, box trolleys (2x2 GU)
    tilemapTiledJSON('room_m09_stacks', 'rooms/room_m09_stacks.json'), // m09 Mountain States Records & Retention open stacks: client-deposit shelving bays, H&L bay (4x2 GU, 20x10)
    tilemapTiledJSON('room_m09_closet', 'rooms/room_m09_closet.json'), // m09 Mountain States Records & Retention server closet: rack, degausser (1x1 GU, 5x6)
    tilemapTiledJSON('room_m09_passage', 'rooms/room_m09_passage.json'), // m09 Mountain States Records & Retention staff passage: noticeboard, hooks (2x1 GU, 10x6)
    tilemapTiledJSON('room_m09_reading', 'rooms/room_m09_reading.json'), // m09 Mountain States Records & Retention reading room: reading desk, drop terminal, microfiche (2x1 GU, 10x6)
    tilemapTiledJSON('room_m09_restricted', 'rooms/room_m09_restricted.json'), // m09 Mountain States Records & Retention restricted stacks: hatch counter, binders (2x2 GU)
    tilemapTiledJSON('room_m09_cage', 'rooms/room_m09_cage.json'), // m09 Mountain States Records & Retention restricted cage: shredder line, plan cabinet (2x2 GU)
    tilemapTiledJSON('room_m09_office', 'rooms/room_m09_office.json'), // m09 Mountain States Records & Retention Sorensen's office: binders, credenza, floor safe (2x2 GU)
    tilemapTiledJSON('room_m09_tape', 'rooms/room_m09_tape.json'), // m09 Mountain States Records & Retention tape room: reel shelves, reel deck, shelf-mark legend (2x2 GU)
    tilemapTiledJSON('room_m09_salvage', 'rooms/room_m09_salvage.json'), // m09 Mountain States Records & Retention salvage cage: Tomb Beta rack, crates (2x1 GU, 10x6)
    tilemapTiledJSON('room_m10_forward', 'rooms/room_m10_forward.json'), // m10 Tomb Gamma forward post: gravel, fence, vans, folding table, gate hut (4x2 GU, 20x10)
    tilemapTiledJSON('room_m10_tunnel', 'rooms/room_m10_tunnel.json'), // m10 Tomb Gamma blast tunnel: caged bulbs, guard post desk, ladder (2x1 GU, 10x6)
    tilemapTiledJSON('room_m10_security', 'rooms/room_m10_security.json'), // m10 Tomb Gamma security office: monitoring desk, records cupboard, fitter's locker (2x2 GU)
    tilemapTiledJSON('room_m10_workshop', 'rooms/room_m10_workshop.json'), // m10 Tomb Gamma workshop floor: benches, cracker rack (2x2 GU)
    tilemapTiledJSON('room_m10_power', 'rooms/room_m10_power.json'), // m10 Tomb Gamma power room: Bakelite load board, bypass, battery bay (2x2 GU)
    tilemapTiledJSON('room_m10_hall', 'rooms/room_m10_hall.json'), // m10 Tomb Gamma server hall (old command room): plotting board, release console, racks, sealed hatch (4x2 GU, 20x10)
    tilemapTiledJSON('room_m10_gallery', 'rooms/room_m10_gallery.json'), // m10 Tomb Gamma gallery: walkway, slit windows, outer lock keypad (2x1 GU, 10x6)
    tilemapTiledJSON('room_m10_core', 'rooms/room_m10_core.json'), // m10 Tomb Gamma core: key console, core host terminal, service door (2x2 GU)
    tilemapTiledJSON('room_m01_reception', 'rooms/room_m01_reception.json'), // m01 Viral Dynamics Media reception: counter, waiting area (2x2 GU)
    tilemapTiledJSON('room_m01_derek', 'rooms/room_m01_derek.json'), // m01 Derek's office: exec desk, credenza, safe and keypad cabinet (1x1 GU)
    tilemapTiledJSON('room_m01_office', 'rooms/room_m01_office.json'), // m01 open-plan office: desk pods, campaign screen, filming corner (2x2 GU)
    tilemapTiledJSON('room_m01_conference', 'rooms/room_m01_conference.json'), // m01 conference room: meeting table, pitch screen, storyboard, refreshments (2x2 GU)
    tilemapTiledJSON('room_lodge_office', 'rooms/room_lodge_office.json'), // eh_lodge: the secretary's office: desk, fixed chair, drawer, door controller (10x10)
    tilemapTiledJSON('room_lodge_terrace', 'rooms/room_lodge_terrace.json'), // eh_lodge: the terrace: flags, sea wall, lamps, oak bench (10x10)
    tilemapTiledJSON('room_lodge_library', 'rooms/room_lodge_library.json'), // eh_lodge: the library: shelving, oval table, catalogue PC, copier (10x10)
    tilemapTiledJSON('room_lodge_bar', 'rooms/room_lodge_bar.json'), // eh_lodge: the snug bar: oak counter, back bar, round tables (10x10)
    tilemapTiledJSON('room_lodge_hall', 'rooms/room_lodge_hall.json'), // eh_lodge: the Great Hall: oak, red runner, AV table, pews, sea window (10x10)
    tilemapTiledJSON('room_lodge_foyer', 'rooms/room_lodge_foyer.json'), // eh_lodge: the foyer: marble chequer, porter's desk, raffle and members' tables (10x10)
    tilemapTiledJSON('room_lodge_quay', 'rooms/room_lodge_quay.json'), // eh_lodge: the harbour quay (start): wet cobbles, kerb, moored hulls, bollards, lamps (4x2 GU, 20x10)
    tilemapTiledJSON('room_lodge_porch', 'rooms/room_lodge_porch.json'), // eh_lodge: the porch: the chapel's west front, the one-way entry (10x10)
    tilemapTiledJSON('room_lodge_undercroft', 'rooms/room_lodge_undercroft.json'), // eh_lodge: the undercroft: wet stone, frieze, the sunken font under Dagon's post (4x2 GU, 20x10)
    tilemapTiledJSON('room_lodge_culvert', 'rooms/room_lodge_culvert.json'), // eh_lodge: the culvert: wet cave rock, the sea's channel (lore only, 10x10)
    tilemapTiledJSON('room_lodge_cloakroom', 'rooms/room_lodge_cloakroom.json'), // eh_lodge: the cloakroom: coats on hooks, stick stand, bench, credenza (10x6)
    tilemapTiledJSON('room_lodge_vestry', 'rooms/room_lodge_vestry.json'), // eh_lodge: the vestry: cold flags, robing press, lectern and candles, reader desk (10x10)
    tilemapTiledJSON('room_eh_skel_library', 'rooms/room_eh_skel_library.json'), // test_eh_art_skeleton: library sheet on the existing wall skeleton
    tilemapTiledJSON('room_eh_skel_vestry', 'rooms/room_eh_skel_vestry.json'), // test_eh_art_skeleton: vestry sheet on the existing wall skeleton
    tilemapTiledJSON('room_eh_skel_library_chunky', 'rooms/room_eh_skel_library_chunky.json'), // test_eh_art_skeleton: library_chunky sheet on the existing wall skeleton
    tilemapTiledJSON('room_eh_skel_office', 'rooms/room_eh_skel_office.json'), // test_eh_art_skeleton: office sheet on the existing wall skeleton
    tilemapTiledJSON('room_eh_lodge_sea_steps', 'rooms/room_eh_lodge_sea_steps.json'), // A3 sea steps (art type, 11 wide)
    tilemapTiledJSON('room_eh_lodge_quay', 'rooms/room_eh_lodge_quay.json'), // A4 quay (art type, 21 wide, two-half shell in one 672x320 sheet)
    tilemapTiledJSON('room_eh_lodge_porch', 'rooms/room_eh_lodge_porch.json'), // A4 porch (art type, 11 wide)
    tilemapTiledJSON('room_eh_lodge_terrace', 'rooms/room_eh_lodge_terrace.json'), // A5 terrace (art type, 11 wide)
    tilemapTiledJSON('room_eh_lodge_culvert', 'rooms/room_eh_lodge_culvert.json'), // A5 culvert (art type, 11 wide)
    tilemapTiledJSON('room_eh_lodge_vestry', 'rooms/room_eh_lodge_vestry.json'), // A6 vestry (art type, 11 wide)
    tilemapTiledJSON('room_eh_lodge_library', 'rooms/room_eh_lodge_library.json'), // A6 library (art type, 11 wide)
    tilemapTiledJSON('room_eh_lodge_undercroft', 'rooms/room_eh_lodge_undercroft.json'), // A7 undercroft (art type, 21 wide, one 672x320 sheet)
    tilemapTiledJSON('room_eh_lodge_foyer', 'rooms/room_eh_lodge_foyer.json'), // A8 foyer (art type, 11 wide)
    tilemapTiledJSON('room_eh_lodge_hall', 'rooms/room_eh_lodge_hall.json'), // A8 hall (art type, 11 wide)
    tilemapTiledJSON('room_eh_lodge_bar', 'rooms/room_eh_lodge_bar.json'), // A5 bar (art type, 11 wide, old decor kept)
    tilemapTiledJSON('room_eh_lodge_taproom', 'rooms/room_eh_lodge_taproom.json'), // A9 bar (twin-only art type, 11 wide, new shell and props)
    tilemapTiledJSON('room_eh_lodge_office', 'rooms/room_eh_lodge_office.json'), // A9 office (art type, 11 wide)
    tilemapTiledJSON('room_eh_lodge_cloakroom', 'rooms/room_eh_lodge_cloakroom.json'), // A9 cloakroom (art type, 11x6)
    tilemapTiledJSON('room_eh_layer_shell', 'rooms/room_eh_layer_shell.json'), // test_eh_art_skeleton: layered-dressing test room (shell)
    tilemapTiledJSON('room_hstack_w10', 'rooms/room_hstack_w10.json'), // test_hstack_rooms: plain 10x10 sheet (R4 horizontal stacking test)
    tilemapTiledJSON('room_hstack_w11', 'rooms/room_hstack_w11.json'), // test_hstack_rooms: plain 11x10 sheet, shares its last wall column with the room to its east
    tilemapTiledJSON('room_hstack_w21', 'rooms/room_hstack_w21.json'), // test_hstack_rooms: plain 21x10 sheet
    tilemapTiledJSON('room_eh_layer_a', 'rooms/room_eh_layer_a.json'), // test_eh_art_skeleton: layered-dressing test room (a)
    tilemapTiledJSON('room_eh_layer_c', 'rooms/room_eh_layer_c.json'), // test_eh_art_skeleton: layered-dressing test room (c)
    tilemapTiledJSON('room_eh_layer_d', 'rooms/room_eh_layer_d.json'), // test_eh_art_skeleton: layered-dressing test room (d)
    tilemapTiledJSON('room_eh_sloped_c', 'rooms/room_eh_sloped_c.json'), // test_sloped_door: 11x10 shell room (c props) with a shared wall column
    tilemapTiledJSON('room_eh_oblique', 'rooms/room_eh_oblique.json'), // test_eh_art_skeleton: oblique test room
    tilemapTiledJSON('room_eh_oblique_c', 'rooms/room_eh_oblique_c.json'), // test_eh_art_skeleton: oblique test room (c props)
    tilemapTiledJSON('room_lodge_sea_steps', 'rooms/room_lodge_sea_steps.json'), // eh_lodge: the sea steps: a narrow wet stair down to a landing at the sea's edge (10x10)
    tilemapTiledJSON('room_se_engagement', 'rooms/room_se_engagement.json'), // lab_social_engineering hub: Tarnside logo, boards, meeting table, report desk (2x2 GU; from room_zds_conference)
    tilemapTiledJSON('room_se_recon', 'rooms/room_se_recon.json'), // lab_social_engineering recon room: two research desks, org chart, notice board (2x2 GU; from room_zds_office)
    tilemapTiledJSON('room_se_ops', 'rooms/room_se_ops.json'), // lab_social_engineering operations: desk banks with PCs and a phone (2x2 GU; from room_qdc_open)
    tilemapTiledJSON('room_se_blueteam', 'rooms/room_se_blueteam.json'), // lab_social_engineering blue team: camera wall, SIEM board, monitoring desk (2x2 GU; from room_aes_security)
    // lab_physical_pentest: Ledgerwell Ltd site clones (bottle-green carpet; base maps stay untouched)
    tilemapTiledJSON('room_lw_reception', 'rooms/room_lw_reception.json'), // from room_reception
    tilemapTiledJSON('room_lw_hall', 'rooms/room_lw_hall.json'), // from hall_1x2gu
    tilemapTiledJSON('room_lw_office', 'rooms/room_lw_office.json'), // from room_se_ops (same geometry and slots)
    tilemapTiledJSON('room_lw_records', 'rooms/room_lw_records.json'), // lab_physical_pentest open-plan records/admin office (from room_lw_office; ops decor replaced with filing/binders/records signage)
    tilemapTiledJSON('room_lw_briefing', 'rooms/room_lw_briefing.json'), // lab_physical_pentest kit & briefing room (from room_se_engagement; Ledgerwell carpet/signage, kit bench, Tarnside decor removed)
    tilemapTiledJSON('room_lw_kitroom', 'rooms/room_lw_kitroom.json'), // lab_physical_pentest kit room, Ledgerwell identity (old partners' room: oxblood carpet, walnut sideboards, baize RoE board)
    tilemapTiledJSON('room_lw_front_desk', 'rooms/room_lw_front_desk.json'), // lab_physical_pentest front desk, Ledgerwell identity (old bank counter of walnut sideboards, oak boards and green runner, staff directory, time clock; from room_lw_reception)
    tilemapTiledJSON('room_lw_ceo', 'rooms/room_lw_ceo.json'), // from room_zds_ceo (m03 portrait, magazine cover and static filing cabinet removed)
    tilemapTiledJSON('room_lw_records_office', 'rooms/room_lw_records_office.json'), // lab_physical_pentest records office (from room_lw_ceo; grey-green vinyl floor, exec decor replaced with filing runs, records counter, key cabinet, ledger shelves, sorting table)
    tilemapTiledJSON('room_lw_store', 'rooms/room_lw_store.json'), // from small_room_storage_1x1gu
    tilemapTiledJSON('room_lw_accounts', 'rooms/room_lw_accounts.json'), // lab_physical_pentest 20x10 accounts open plan (Ledgerwell oatmeal office shell, room_lw_tiles_20); replaces room_lw_records for open_plan
    tilemapTiledJSON('room_tarrowby_open_plan', 'rooms/room_tarrowby_open_plan.json'), // ca15 Tarrowby 20x10 open plan: room_lw_accounts' layout, Tarrowby shell and signs (build_aw_rooms.py open_plan)
    tilemapTiledJSON('room_quayholt_open_plan', 'rooms/room_quayholt_open_plan.json'), // ca16 Quayholt 20x10 open plan: room_lw_accounts' layout, Quayholt shell (build_aw_rooms.py quayholt_open_plan)
    tilemapTiledJSON('room_test_desk_seating', 'rooms/room_test_desk_seating.json'), // test_desk_seating: desks with swivel/static chairs from the front, behind and side (seat-box experiments)
    tilemapTiledJSON('room_lw_postroom', 'rooms/room_lw_postroom.json'), // lab_physical_pentest P1 post & print room (10x6 back-of-house shell, room_lw_concrete floor; from room_lw_hall geometry)
    tilemapTiledJSON('room_lw_comms', 'rooms/room_lw_comms.json'), // lab_physical_pentest P3 comms cupboard (5x6 back-of-house shell, room_lw_concrete floor; from room_lw_store geometry)
    tilemapTiledJSON('room_lw_riser', 'rooms/room_lw_riser.json'), // lab_physical_pentest P5 server riser (5x6 back-of-house shell, room_lw_concrete floor; copied from room_lw_comms, dressed as a server riser)
    tilemapTiledJSON('room_lw_archive', 'rooms/room_lw_archive.json'), // lab_physical_pentest P4 deeds & archive room (10x6 back-of-house shell, room_lw_concrete floor; from room_lw_postroom geometry)
    tilemapTiledJSON('room_lw_kitchen', 'rooms/room_lw_kitchen.json'), // lab_physical_pentest P2 staff kitchen (10x10 shell, room_lw_vinyl grey-green lino floor; from room_lw_kitroom geometry)
];
registerRoomMaps(ROOM_MAPS);

// Preload function - loads all game assets
export function preload() {
    // Which file each picture came from: Phaser's own blob: address is revoked after the load,
    // and the container header needs the file again (container-item-image.js textureFileUrl)
    window.textureFileUrls ||= new Map();
    this.load.on?.('load', (file) => {
        if (file?.type === 'image' && typeof file.src === 'string') window.textureFileUrls.set(file.key, file.src);
    });

    // Show loading text
    document.getElementById('loading').style.display = 'block';

    // GNF as a bitmap font for text drawn in the canvas (utils/pixel-text.js, q105)
    preloadPixelFont(this);

    // Desk footprint data for maps that opt in to footprint collision boxes
    // (deskBoxes = footprint; systems/desk-footprints.js, rooms.js applyTableBody)
    this.load.json('tableSurfaces', 'table_surfaces.json');

    // Room maps: only those the scenario's rooms name, queued when the scenario JSON arrives (ROOM_MAPS above)

    // Load room images (now using smaller 32px scale images)
    this.load.image('outdoor_test_backdrop', 'tiles/rooms/outdoor_test_backdrop.png'); // outdoor rooms test backdrop strip (test_outdoor_open_rooms)
    this.load.image('room_reception', 'tiles/rooms/room1.png');
    this.load.image('room18', 'tiles/rooms/room18.png');
    this.load.image('room6', 'tiles/rooms/room6.png');
    this.load.image('room_hospital', 'tiles/rooms/room_hospital.png'); // clinical recolour of room6, same tile layout
    this.load.image('room_hospital_carpet', 'tiles/rooms/room_hospital_carpet.png'); // same walls, carpet tiles (offices, conference room)
    this.load.image('room_hospital_exec', 'tiles/rooms/room_hospital_exec.png'); // carpet with a rug under the desk (Dr Kim's office)
    this.load.image('room_hospital_raised', 'tiles/rooms/room_hospital_raised.png'); // same walls, raised access floor (server room)
    this.load.image('room_hospital_kitchen', 'tiles/rooms/room_hospital_kitchen.png'); // same walls, flecked kitchen safety vinyl (staff room)
    // University (campus) room sheets: room6 repainted, off-white walls and teal skirting (scripts/room_gen/make_uni_tileset.py)
    this.load.image('room_uni', 'tiles/rooms/room_uni.png'); // sheet vinyl (corridor)
    this.load.image('room_uni_carpet', 'tiles/rooms/room_uni_carpet.png'); // charcoal-blue carpet tiles (lab, offices, seminar room)
    this.load.image('room_uni_foyer', 'tiles/rooms/room_uni_foyer.png'); // terrazzo with a brass "M" inlay
    this.load.image('room_uni_lecture', 'tiles/rooms/room_uni_lecture.png'); // blue carpet, vinyl front strip, tier lines
    this.load.image('room_uni_common', 'tiles/rooms/room_uni_common.png'); // warm carpet, kitchenette vinyl patch
    this.load.image('room_uni_library', 'tiles/rooms/room_uni_library.png'); // deep green carpet
    this.load.image('room_uni_special', 'tiles/rooms/room_uni_special.png'); // oxblood carpet with a rug
    this.load.image('room_uni_workshop', 'tiles/rooms/room_uni_workshop.png'); // concrete, hazard line round the bench
    this.load.image('room_aw_brightwell', 'tiles/rooms/room_aw_brightwell.png'); // awareness: off-white, green skirting, oatmeal carpet
    this.load.image('room_aw_tarrowby', 'tiles/rooms/room_aw_tarrowby.png'); // awareness: pale grey, steel-blue skirting, sheet vinyl
    this.load.image('room_aw_quayholt', 'tiles/rooms/room_aw_quayholt.png'); // awareness: cool white, purple skirting, blue carpet
    this.load.image('room_aw_merrin_sallow', 'tiles/rooms/room_aw_merrin_sallow.png'); // awareness: warm stone, bronze skirting, concrete
    this.load.image('room_aw_carrholme', 'tiles/rooms/room_aw_carrholme.png'); // awareness: pale sage, muted-green skirting, grey vinyl
    this.load.image('room_zds_lobby', 'tiles/rooms/room_zds_lobby.png'); // m03: polished stone, hat-mark inlay
    this.load.image('room_zds_carpet', 'tiles/rooms/room_zds_carpet.png'); // m03: slate-blue carpet tiles
    this.load.image('room_zds_exec', 'tiles/rooms/room_zds_exec.png'); // m03: walnut parquet with a navy and gold rug
    this.load.image('room_zds_raised', 'tiles/rooms/room_zds_raised.png'); // m03: raised floor, slate walls
    this.load.image('room_zds_boardroom', 'tiles/rooms/room_zds_boardroom.png'); // m03: carpet with a charcoal rug under the boardroom table
    this.load.image('room_zds_hall', 'tiles/rooms/room_zds_hall.png'); // m03: the lobby stone without decals, for the corridors
    this.load.image('room_zds_office_floor', 'tiles/rooms/room_zds_office_floor.png'); // m03: carpet with a small worn kilim (Danny's office)
    this.load.image('room_zds_hall_exec', 'tiles/rooms/room_zds_hall_exec.png'); // m03: carpet with a burgundy runner (executive corridor)
    this.load.image('room_aes_carpet', 'tiles/rooms/room_aes_carpet.png'); // m04 Albion Energy Storage: blue-grey carpet, kitchenette vinyl
    this.load.image('room_aes_hall1_grime', 'tiles/grime/room_aes_hall1_grime.png'); // grime layer (lth_rooms/tools/grime.py)
    this.load.image('room_aes_hall2_grime', 'tiles/grime/room_aes_hall2_grime.png'); // grime layer (lth_rooms/tools/grime.py)
    this.load.image('room_aes_dock_grime', 'tiles/grime/room_aes_dock_grime.png'); // grime layer (lth_rooms/tools/grime.py)
    this.load.image('room_hce_lobby', 'tiles/rooms/room_hce_lobby.png'); // m06 HashChain Exchange: marble, hex-chain inlay
    this.load.image('room_hce_hall', 'tiles/rooms/room_hce_hall.png'); // m06 HashChain Exchange: marble (checkpoint)
    this.load.image('room_hce_trading', 'tiles/rooms/room_hce_trading.png'); // m06 HashChain Exchange: blue-grey carpet, aisle
    this.load.image('room_hce_office', 'tiles/rooms/room_hce_office.png'); // m06 HashChain Exchange: taupe carpet
    this.load.image('room_hce_lab', 'tiles/rooms/room_hce_lab.png'); // m06 HashChain Exchange: grey vinyl, trunking
    this.load.image('room_hce_servers', 'tiles/rooms/room_hce_servers.png'); // m06 HashChain Exchange: raised floor, cold aisles
    this.load.image('room_hce_vault', 'tiles/rooms/room_hce_vault.png'); // m06 HashChain Exchange: raised floor, custody cage line
    this.load.image('room_hce_exec_hall', 'tiles/rooms/room_hce_exec_hall.png'); // m06 HashChain Exchange: smoked oak, navy runner
    this.load.image('room_hce_ceo', 'tiles/rooms/room_hce_ceo.png'); // m06 HashChain Exchange: smoked oak, amber rug
    this.load.image('room_qdc_lobby', 'tiles/rooms/room_qdc_lobby.png'); // m05 Quantum Dynamics: pale stone, Bloch-sphere inlay
    this.load.image('room_qdc_hall', 'tiles/rooms/room_qdc_hall.png'); // m05 Quantum Dynamics: slate carpet tiles
    this.load.image('room_qdc_server_hall', 'tiles/rooms/room_qdc_server_hall.png'); // m05 Quantum Dynamics: grey vinyl, trunking
    this.load.image('room_qdc_break', 'tiles/rooms/room_qdc_break.png'); // m05 Quantum Dynamics: wood-effect vinyl, kitchen strip
    this.load.image('room_ca20_cafe', 'tiles/rooms/room_ca20_cafe.png'); // ca20 BeanBarrow café: copy of room_qdc_break's tiles
    this.load.image('room_qdc_open', 'tiles/rooms/room_qdc_open.png'); // m05 Quantum Dynamics: blue-grey carpet, walkway
    this.load.image('room_qdc_torres', 'tiles/rooms/room_qdc_torres.png'); // m05 Quantum Dynamics: oak, blue rug
    this.load.image('room_qdc_security', 'tiles/rooms/room_qdc_security.png'); // m05 Quantum Dynamics: plum carpet
    this.load.image('room_qdc_servers', 'tiles/rooms/room_qdc_servers.png'); // m05 Quantum Dynamics: raised floor, cold aisles
    this.load.image('room_qdc_vault', 'tiles/rooms/room_qdc_vault.png'); // m05 Quantum Dynamics: dark raised floor, red two-person line
    this.load.image('room_hq_lobby', 'tiles/rooms/room_hq_lobby.png'); // m08 SAFETYNET HQ: dark granite, SAFETYNET seal
    this.load.image('room_hq_director', 'tiles/rooms/room_hq_director.png'); // m08 SAFETYNET HQ: walnut parquet, navy rug
    this.load.image('room_hq_ops', 'tiles/rooms/room_hq_ops.png'); // m08 SAFETYNET HQ: charcoal carpet, walkways
    this.load.image('room_hq_intel', 'tiles/rooms/room_hq_intel.png'); // m08 SAFETYNET HQ: dark navy carpet
    this.load.image('room_hq_servers', 'tiles/rooms/room_hq_servers.png'); // m08 SAFETYNET HQ: raised floor, cold aisles
    this.load.image('room_hq_archives', 'tiles/rooms/room_hq_archives.png'); // m08 SAFETYNET HQ: sealed concrete, aisle lines
    this.load.image('room_hq_crypto', 'tiles/rooms/room_hq_crypto.png'); // m08 SAFETYNET HQ: grey anti-static tiles, hatched box
    this.load.image('room_hq_interview', 'tiles/rooms/room_hq_interview.png'); // m08 SAFETYNET HQ: worn grey vinyl
    this.load.image('room_hq_break', 'tiles/rooms/room_hq_break.png'); // m08 SAFETYNET HQ: wood-effect vinyl, kitchen strip
    this.load.image('room_qdc_lab', 'tiles/rooms/room_qdc_lab.png'); // m05 Quantum Dynamics: white anti-static tiles, hatched boxes
    this.load.image('room_pnw_checkpoint', 'tiles/rooms/room_pnw_checkpoint.png'); // m07 PNW Grid: grey terrazzo, fir-and-bolt inlay
    this.load.image('room_pnw_ops', 'tiles/rooms/room_pnw_ops.png'); // m07 PNW Grid: dark blue carpet, aisle, dais
    this.load.image('room_pnw_servers', 'tiles/rooms/room_pnw_servers.png'); // m07 PNW Grid: raised floor, cold aisle
    this.load.image('room_pnw_scada', 'tiles/rooms/room_pnw_scada.png'); // m07 PNW Grid: dark anti-static tiles
    this.load.image('room_pnw_genhall_w', 'tiles/rooms/room_pnw_genhall_w.png'); // m07 PNW Grid: generation hall epoxy, west half
    this.load.image('room_pnw_genhall_e', 'tiles/rooms/room_pnw_genhall_e.png'); // m07 PNW Grid: generation hall epoxy, east half
    this.load.image('room_pnw_genhall_grime', 'tiles/grime/room_pnw_genhall_grime.png'); // grime layer (lth_rooms/tools/grime.py)
    this.load.image('room_pnw_vault', 'tiles/rooms/room_pnw_vault.png'); // m07 PNW Grid: wet concrete, cable trench
    this.load.image('room_pnw_vault_grime', 'tiles/grime/room_pnw_vault_grime.png'); // grime layer (lth_rooms/tools/grime.py)
    this.load.image('room_m09_dock', 'tiles/rooms/room_m09_dock.png'); // m09 Mountain States Records & Retention sheet
    this.load.image('room_m09_dock_grime', 'tiles/grime/room_m09_dock_grime.png'); // grime layer (lth_rooms/tools/grime.py)
    this.load.image('room_m09_front', 'tiles/rooms/room_m09_front.png'); // m09 Mountain States Records & Retention sheet
    this.load.image('room_m09_stacks_w', 'tiles/rooms/room_m09_stacks_w.png'); // m09 Mountain States Records & Retention sheet
    this.load.image('room_m09_stacks_e', 'tiles/rooms/room_m09_stacks_e.png'); // m09 Mountain States Records & Retention sheet
    this.load.image('room_m09_stacks_grime', 'tiles/grime/room_m09_stacks_grime.png'); // grime layer (lth_rooms/tools/grime.py)
    this.load.image('room_m09_closet', 'tiles/rooms/room_m09_closet.png'); // m09 Mountain States Records & Retention sheet
    this.load.image('room_m09_passage', 'tiles/rooms/room_m09_passage.png'); // m09 Mountain States Records & Retention sheet
    this.load.image('room_m09_reading', 'tiles/rooms/room_m09_reading.png'); // m09 Mountain States Records & Retention sheet
    this.load.image('room_m09_restricted', 'tiles/rooms/room_m09_restricted.png'); // m09 Mountain States Records & Retention sheet
    this.load.image('room_m09_cage', 'tiles/rooms/room_m09_cage.png'); // m09 Mountain States Records & Retention sheet
    this.load.image('room_m09_office', 'tiles/rooms/room_m09_office.png'); // m09 Mountain States Records & Retention sheet
    this.load.image('room_m09_tape', 'tiles/rooms/room_m09_tape.png'); // m09 Mountain States Records & Retention sheet
    this.load.image('room_m09_salvage', 'tiles/rooms/room_m09_salvage.png'); // m09 Mountain States Records & Retention sheet
    this.load.image('room_m09_salvage_grime', 'tiles/grime/room_m09_salvage_grime.png'); // grime layer (lth_rooms/tools/grime.py)
    this.load.image('room_m10_forward_w', 'tiles/rooms/room_m10_forward_w.png'); // m10 Tomb Gamma sheet
    this.load.image('room_m10_forward_e', 'tiles/rooms/room_m10_forward_e.png'); // m10 Tomb Gamma sheet
    this.load.image('room_m10_tunnel', 'tiles/rooms/room_m10_tunnel.png'); // m10 Tomb Gamma sheet
    this.load.image('room_m10_tunnel_grime', 'tiles/grime/room_m10_tunnel_grime.png'); // grime layer (lth_rooms/tools/grime.py)
    this.load.image('room_m10_security', 'tiles/rooms/room_m10_security.png'); // m10 Tomb Gamma sheet
    this.load.image('room_m10_workshop', 'tiles/rooms/room_m10_workshop.png'); // m10 Tomb Gamma sheet
    this.load.image('room_m10_power', 'tiles/rooms/room_m10_power.png'); // m10 Tomb Gamma sheet
    this.load.image('room_m10_power_grime', 'tiles/grime/room_m10_power_grime.png'); // grime layer (lth_rooms/tools/grime.py)
    this.load.image('room_m10_hall_w', 'tiles/rooms/room_m10_hall_w.png'); // m10 Tomb Gamma sheet
    this.load.image('room_m10_hall_e', 'tiles/rooms/room_m10_hall_e.png'); // m10 Tomb Gamma sheet
    this.load.image('room_m10_gallery', 'tiles/rooms/room_m10_gallery.png'); // m10 Tomb Gamma sheet
    this.load.image('room_m10_gallery_grime', 'tiles/grime/room_m10_gallery_grime.png'); // grime layer (lth_rooms/tools/grime.py)
    this.load.image('room_m10_core', 'tiles/rooms/room_m10_core.png'); // m10 Tomb Gamma sheet
    this.load.image('room_m01_reception', 'tiles/rooms/room_m01_reception.png'); // m01 Viral Dynamics Media sheet
    this.load.image('room_m01_derek', 'tiles/rooms/room_m01_derek.png'); // m01 Derek's office sheet (dimmer walls, darker oak, charcoal rug)
    this.load.image('room_m01_office', 'tiles/rooms/room_m01_office.png'); // m01 open-plan office sheet
    this.load.image('room_m01_conference', 'tiles/rooms/room_m01_conference.png'); // m01 conference room sheet (charcoal rug under the table)
    this.load.image('room_lodge_office', 'tiles/rooms/room_lodge_office.png'); // eh_lodge sheet
    this.load.image('room_lodge_terrace', 'tiles/rooms/room_lodge_terrace.png'); // eh_lodge sheet
    this.load.image('room_lodge_library', 'tiles/rooms/room_lodge_library.png'); // eh_lodge sheet
    this.load.image('room_lodge_bar', 'tiles/rooms/room_lodge_bar.png'); // eh_lodge sheet
    this.load.image('room_lodge_hall', 'tiles/rooms/room_lodge_hall.png'); // eh_lodge sheet
    this.load.image('room_lodge_foyer', 'tiles/rooms/room_lodge_foyer.png'); // eh_lodge sheet
    this.load.image('room_lodge_quay_w', 'tiles/rooms/room_lodge_quay_w.png'); // eh_lodge sheet
    this.load.image('room_lodge_quay_e', 'tiles/rooms/room_lodge_quay_e.png'); // eh_lodge sheet
    this.load.image('room_lodge_porch', 'tiles/rooms/room_lodge_porch.png'); // eh_lodge sheet
    this.load.image('room_lodge_undercroft_w', 'tiles/rooms/room_lodge_undercroft_w.png'); // eh_lodge sheet
    this.load.image('room_lodge_undercroft_e', 'tiles/rooms/room_lodge_undercroft_e.png'); // eh_lodge sheet
    this.load.image('room_lodge_culvert', 'tiles/rooms/room_lodge_culvert.png'); // eh_lodge sheet
    this.load.image('room_lodge_cloakroom', 'tiles/rooms/room_lodge_cloakroom.png'); // eh_lodge sheet
    this.load.image('room_lodge_vestry', 'tiles/rooms/room_lodge_vestry.png'); // eh_lodge sheet
    this.load.image('room_eh_skel_library', 'tiles/rooms/room_eh_skel_library.png'); // test_eh_art_skeleton sheet (library)
    this.load.image('room_eh_skel_vestry', 'tiles/rooms/room_eh_skel_vestry.png'); // test_eh_art_skeleton sheet (vestry)
    this.load.image('room_eh_skel_library_chunky', 'tiles/rooms/room_eh_skel_library_chunky.png'); // test_eh_art_skeleton sheet (library_chunky)
    this.load.image('room_eh_skel_office', 'tiles/rooms/room_eh_skel_office.png'); // test_eh_art_skeleton sheet (office)
    this.load.image('room_eh_layer_shell', 'tiles/rooms/room_eh_layer_shell.png'); // test_eh_art_skeleton shell sheet (shared by the four layer rooms)
    this.load.image('room_eh_sloped_shell', 'tiles/rooms/room_eh_sloped_shell.png'); // test_sloped_door: 11 wide shell sheet, shared wall column at both ends
    this.load.image('eh_layer_a_bookcase1', 'objects/eh_layer_a_bookcase1.png'); // test_eh_art_skeleton layered prop
    this.load.image('eh_layer_a_bookcase2', 'objects/eh_layer_a_bookcase2.png'); // test_eh_art_skeleton layered prop
    this.load.image('eh_layer_a_bookcase3', 'objects/eh_layer_a_bookcase3.png'); // test_eh_art_skeleton layered prop
    this.load.image('eh_layer_a_candelabra', 'objects/eh_layer_a_candelabra.png'); // test_eh_art_skeleton layered prop
    this.load.image('eh_layer_a_desk', 'objects/eh_layer_a_desk.png'); // test_eh_art_skeleton layered prop
    this.load.image('eh_layer_c_bookcase1', 'objects/eh_layer_c_bookcase1.png'); // test_eh_art_skeleton layered prop
    this.load.image('eh_layer_c_bookcase2', 'objects/eh_layer_c_bookcase2.png'); // test_eh_art_skeleton layered prop
    this.load.image('eh_layer_c_bookcase3', 'objects/eh_layer_c_bookcase3.png'); // test_eh_art_skeleton layered prop
    this.load.image('eh_layer_d_bookcase1', 'objects/eh_layer_d_bookcase1.png'); // test_eh_art_skeleton layered prop
    this.load.image('eh_layer_d_bookcase2', 'objects/eh_layer_d_bookcase2.png'); // test_eh_art_skeleton layered prop
    this.load.image('eh_layer_d_bookcase3', 'objects/eh_layer_d_bookcase3.png'); // test_eh_art_skeleton layered prop
    this.load.image('eh_layer_d_table', 'objects/eh_layer_d_table.png'); // test_eh_art_skeleton layered prop
    this.load.image('room_eh_oblique', 'tiles/rooms/room_eh_oblique.png'); // test_eh_art_skeleton: oblique test room sheet
    this.load.image('room_lodge_sea_steps', 'tiles/rooms/room_lodge_sea_steps.png'); // eh_lodge sheet
    this.load.image('room_se_boardroom', 'tiles/rooms/room_se_boardroom.png'); // lab_social_engineering: Tarnside teal wall line, carpet with the meeting-table rug
    this.load.image('room_se_carpet', 'tiles/rooms/room_se_carpet.png'); // lab_social_engineering: Tarnside teal wall line, slate-blue carpet (recon, operations)
    this.load.image('room_se_charcoal', 'tiles/rooms/room_se_charcoal.png'); // lab_social_engineering: Tarnside teal wall line, charcoal carpet (blue team)
    this.load.image('room_lw_carpet', 'tiles/rooms/room_lw_carpet.png'); // lab_physical_pentest: Ledgerwell brass wall line, bottle-green carpet
    this.load.image('room_lw_exec', 'tiles/rooms/room_lw_exec.png'); // lab_physical_pentest: Ledgerwell bottle-green carpet with the executive rug
    this.load.image('room_lw_boards', 'tiles/rooms/room_lw_boards.png'); // lab_physical_pentest identity shell: oak boards, green runner (front of house)
    this.load.image('room_lw_tiles', 'tiles/rooms/room_lw_tiles.png'); // identity shell: oatmeal carpet tiles (offices)
    this.load.image('room_lw_tiles_20', 'tiles/rooms/room_lw_tiles_20.png'); // identity shell: oatmeal carpet tiles, 20-wide (room_lw_accounts open plan)
    this.load.image('room_tarrowby_open_plan_20', 'tiles/rooms/room_tarrowby_open_plan_20.png'); // ca15 open plan: room_aw_tarrowby's shell widened to 20 tiles
    this.load.image('room_quayholt_open_plan_20', 'tiles/rooms/room_quayholt_open_plan_20.png'); // ca16 open plan: room_aw_quayholt's shell widened to 20 tiles
    this.load.image('room_lw_vinyl', 'tiles/rooms/room_lw_vinyl.png'); // identity shell: grey-green vinyl (records)
    this.load.image('room_lw_concrete', 'tiles/rooms/room_lw_concrete.png'); // identity shell: painted concrete (back of house)
    this.load.image('room_lw_oxblood', 'tiles/rooms/room_lw_oxblood.png'); // identity shell: oxblood carpet with the table mark (kit room)
    this.load.image('room14', 'tiles/rooms/room14.png');
    this.load.image('room19', 'tiles/rooms/room19.png');
    this.load.image('door_32', 'tiles/door_32.png');
    this.load.spritesheet('door_sheet', 'tiles/door_sheet_32.png', {
        frameWidth: 32,
        frameHeight: 64
    });

    // Load tileset images referenced by the new Tiled map
    this.load.image('office-updated', 'tiles/rooms/room1.png');
    this.load.image('door_sheet_32', 'tiles/door_sheet_32.png');

    // Load side door spritesheet for east/west doors (6 frames: closed, opening, open, etc.)
    this.load.spritesheet('door_side_sheet_32', 'tiles/door_side_sheet_32.png', {
        frameWidth: 32,
        frameHeight: 32
    });
    // Sloped lodge door (door style sd2): a 32x64 leaf (5 frames) and its square block
    this.load.spritesheet('door_sd2_leaf', 'tiles/door_sd2_leaf.png', { frameWidth: 32, frameHeight: 64 });
    this.load.image('door_sd2_square', 'tiles/door_sd2_square.png');
    // Light-base sloped door (door style eh_lodge_light_sd2): sd2's masks on pale wood, made by tools/eh_art/make_lodge_door_light.py
    this.load.spritesheet('door_sd2_leaf_light', 'tiles/door_sd2_leaf_light.png', { frameWidth: 32, frameHeight: 64 });
    this.load.image('door_sd2_square_light', 'tiles/door_sd2_square_light.png');
    // Eldritch Hacker lodge oak N/S door (door styles eh_lodge and eh_lodge_sd2): six 32x64 frames, the layout of door_sheet
    this.load.spritesheet('door_eh_lodge_ns', 'tiles/door_eh_lodge_ns.png', { frameWidth: 32, frameHeight: 64 });
    // Light-base variant (door style eh_lodge_light), the same layout, made by tools/eh_art/make_lodge_door_light.py
    this.load.spritesheet('door_eh_lodge_light_ns', 'tiles/door_eh_lodge_light_ns.png', { frameWidth: 32, frameHeight: 64 });
    window.queueDoorStyleLoads?.(this);

    // Load hand frames for HUD interaction mode toggle (15 frames: open hand → fist → punch → back)
    // The map's lightning sheet, drawn over a compromised machine in the room (compromise-marks.js)
    this.load.spritesheet('compromise_bolts', 'icons/compromise-bolts.png', { frameWidth: 32, frameHeight: 32 });
    this.load.spritesheet('hand_frames', 'icons/hand_frames.png', {
        frameWidth: 32,
        frameHeight: 32
    });
    
    // Load table tileset images
    this.load.image('desk-ceo1', 'tables/desk-ceo1.png');
    this.load.image('desk-ceo2', 'tables/desk-ceo2.png');
    this.load.image('desk1', 'tables/desk1.png');
    this.load.image('desk2', 'tables/desk2.png');
    this.load.image('desk3', 'tables/desk3.png');
    this.load.image('smalldesk1', 'tables/smalldesk1.png');
    this.load.image('smalldesk2', 'tables/smalldesk2.png');
    this.load.image('reception_table1', 'tables/reception_table1.png');
    this.load.image('hospital_desk1', 'tables/hospital_desk1.png');
    this.load.image('hospital_conference_table', 'tables/hospital_conference_table.png');
    this.load.image('hospital_desk2', 'tables/hospital_desk2.png');

    // Load object sprites - keeping existing ones for backward compatibility
    this.load.image('pc', 'objects/pc1.png');
    this.load.image('key', 'objects/key.png');
    // The neutral picture a dropped item shows while its own loads (item-drop.js)
    this.load.image('dropped_item', 'objects/dropped_item.png');
    this.load.image('key-ring', 'objects/key-ring.png');
    this.load.image('notes', 'objects/notes1.png');
    this.load.image('checklist', 'objects/checklist.png');
    this.load.image('phone', 'objects/phone1.png');
    this.load.image('mail_terminal', 'objects/mail_terminal.png');
    this.load.image('case-file', 'objects/case-file.png');
    this.load.image('casebook', 'objects/casebook.png');
    this.load.image('osint-workstation', 'objects/osint-workstation.png');
    this.load.image('lodge_gb_raffle_table1', 'objects/lodge_gb_raffle_table1.png');
    this.load.image('lodge_gb_long_table1', 'objects/lodge_gb_long_table1.png');
    this.load.image('lodge_gb_wide_table1', 'objects/lodge_gb_wide_table1.png');
    this.load.image('lodge_gb_longcase1', 'objects/lodge_gb_longcase1.png');
    this.load.image('lodge_gb_bar_counter1', 'objects/lodge_gb_bar_counter1.png');
    this.load.image('usb1', 'objects/usb1.png');
    this.load.image('clipboard1', 'objects/clipboard1.png');
    this.load.image('lodge_gb_bench1', 'objects/lodge_gb_bench1.png');
    this.load.image('lodge_gb_pedestal1', 'objects/lodge_gb_pedestal1.png');
    this.load.image('lodge_gb_cask1', 'objects/lodge_gb_cask1.png');
    this.load.image('lodge_gb_mooring1', 'objects/lodge_gb_mooring1.png');
    this.load.image('lodge_gb_crate1', 'objects/lodge_gb_crate1.png');
    this.load.image('lodge_gb_umbrella1', 'objects/lodge_gb_umbrella1.png');
    this.load.image('lodge_gb_cane1', 'objects/lodge_gb_cane1.png');
    this.load.image('lodge_gb_pot1', 'objects/lodge_gb_pot1.png');
    this.load.image('lodge_gb_tidepost1', 'objects/lodge_gb_tidepost1.png');
    this.load.image('lodge_gb_bellpull1', 'objects/lodge_gb_bellpull1.png');
    this.load.image('lodge_gb_coat1', 'objects/lodge_gb_coat1.png');
    this.load.image('lodge_gb_coat2', 'objects/lodge_gb_coat2.png');
    this.load.image('lodge_gb_coat3', 'objects/lodge_gb_coat3.png');
    this.load.image('eh_lodge_display_label', 'objects/eh_lodge_display_label.png');
    this.load.image('eh_lodge_bookplate', 'objects/eh_lodge_bookplate.png');
    this.load.image('eh_lodge_tie_clip', 'objects/eh_lodge_tie_clip.png');
    this.load.image('eh_lodge_cloakroom_ticket', 'objects/eh_lodge_cloakroom_ticket.png');
    this.load.image('eh_lodge_sherry_glass', 'objects/eh_lodge_sherry_glass.png');
    this.load.image('eh_lodge_snack_bowl', 'objects/eh_lodge_snack_bowl.png');
    this.load.image('eh_lodge_tobacco_tin', 'objects/eh_lodge_tobacco_tin.png');
    this.load.image('lodge_gb_robe1', 'objects/lodge_gb_robe1.png');
    this.load.image('lodge_gb_dottle1', 'objects/lodge_gb_dottle1.png');
    this.load.image('lodge_hook_board1', 'objects/lodge_hook_board1.png');
    this.load.image('lodge_robe_row1', 'objects/lodge_robe_row1.png');
    this.load.image('lodge_sigil_banner1', 'objects/lodge_sigil_banner1.png');
    this.load.image('lodge_lost_property1', 'objects/lodge_lost_property1.png');
    this.load.image('lodge_cable1', 'objects/lodge_cable1.png');
    this.load.image('lodge_codex_lectern1', 'objects/lodge_codex_lectern1.png');
    this.load.image('lodge_robing_chest1', 'objects/lodge_robing_chest1.png');
    this.load.image('lodge_writing_desk1', 'objects/lodge_writing_desk1.png');
    this.load.image('lodge_log_terminal1', 'objects/lodge_log_terminal1.png');
    this.load.image('lodge_reader_panel1', 'objects/lodge_reader_panel1.png');
    this.load.image('lodge_tide_gauge1', 'objects/lodge_tide_gauge1.png');
    this.load.image('lodge_sodden_robe1', 'objects/lodge_sodden_robe1.png');
    this.load.image('lodge_rope_tail1', 'objects/lodge_rope_tail1.png');
    this.load.image('lodge_pew1', 'objects/lodge_pew1.png');
    this.load.image('m01_reception_counter1', 'objects/m01_reception_counter1.png');
    this.load.image('m01_signin_stand1', 'objects/m01_signin_stand1.png');
    this.load.image('m01_vdm_sign1', 'objects/m01_vdm_sign1.png');
    this.load.image('m01_exec_desk1', 'objects/m01_exec_desk1.png');
    this.load.image('m01_credenza1', 'objects/m01_credenza1.png');
    this.load.image('m01_exec_chair1', 'objects/m01_exec_chair1.png');
    this.load.image('filing_cabinet_locked3', 'objects/filing_cabinet_locked3.png');
    this.load.image('safe6', 'objects/safe6.png');
    this.load.image('m01_art_print1', 'objects/m01_art_print1.png');
    this.load.image('m01_brass_lamp1', 'objects/m01_brass_lamp1.png');
    this.load.image('m01_visitor_chair1', 'objects/m01_visitor_chair1.png');
    this.load.image('m01_conf_table1', 'objects/m01_conf_table1.png');
    this.load.image('m01_conf_side_table1', 'objects/m01_conf_side_table1.png');
    this.load.image('bin12', 'objects/bin12.png');
    this.load.image('m01_conf_screen1', 'objects/m01_conf_screen1.png');
    this.load.image('m01_conf_whiteboard1', 'objects/m01_conf_whiteboard1.png');
    this.load.image('notes7', 'objects/notes7.png');
    this.load.image('m01_conf_clock1', 'objects/m01_conf_clock1.png');
    this.load.image('m01_desk1', 'objects/m01_desk1.png');
    this.load.image('chalkboard4', 'objects/chalkboard4.png');
    this.load.image('chalkboard5', 'objects/chalkboard5.png');
    this.load.image('bookcase2', 'objects/bookcase2.png');
    this.load.image('m01_ring_light1', 'objects/m01_ring_light1.png');
    this.load.image('m01_editing_screen1', 'objects/m01_editing_screen1.png');
    this.load.image('m01_mug1', 'objects/m01_mug1.png');
    this.load.image('m01_paper_tray1', 'objects/m01_paper_tray1.png');
    this.load.image('m01_heart_poster1', 'objects/m01_heart_poster1.png');
    this.load.image('m01_play_poster1', 'objects/m01_play_poster1.png');
    this.load.image('notes8', 'objects/notes8.png');
    this.load.image('fire_alarm_point2', 'objects/fire_alarm_point2.png');
    this.load.image('pnw_reclose_pedestal1', 'objects/pnw_reclose_pedestal1.png');
    this.load.image('hq_task_chair_s1', 'objects/hq_task_chair_s1.png');
    this.load.image('hq_task_chair_n1', 'objects/hq_task_chair_n1.png');
    this.load.image('hq_task_chair_e1', 'objects/hq_task_chair_e1.png');
    this.load.image('hq_task_chair_w1', 'objects/hq_task_chair_w1.png');
    this.load.image('hq_ops_feed1', 'objects/hq_ops_feed1.png');
    this.load.image('hq_evidence_pinboard1', 'objects/hq_evidence_pinboard1.png');
    this.load.image('hq_intel_chair_n1', 'objects/hq_intel_chair_n1.png');
    this.load.image('hq_ops_clocks1', 'objects/hq_ops_clocks1.png');
    this.load.image('m08_map_rack1', 'objects/m08_map_rack1.png');
    this.load.image('m08_chart_table1', 'objects/m08_chart_table1.png');
    this.load.image('m10_core_cabinet1', 'objects/m10_core_cabinet1.png');
    this.load.image('m10_core_cabinet2', 'objects/m10_core_cabinet2.png');
    this.load.image('m10_core_cabinet3', 'objects/m10_core_cabinet3.png');
    this.load.image('m10_core_cabinet4', 'objects/m10_core_cabinet4.png');
    this.load.image('m10_beacon_red1', 'objects/m10_beacon_red1.png');
    this.load.image('m10_steel_chair_n1', 'objects/m10_steel_chair_n1.png');
    this.load.image('lodge_uc_chains1', 'objects/lodge_uc_chains1.png');
    this.load.image('lodge_uc_niche1', 'objects/lodge_uc_niche1.png');
    this.load.image('lodge_uc_bucket1', 'objects/lodge_uc_bucket1.png');
    this.load.image('lodge_uc_bones1', 'objects/lodge_uc_bones1.png');
    this.load.image('lodge_uc_urn1', 'objects/lodge_uc_urn1.png');
    this.load.image('lodge_uc_basin1', 'objects/lodge_uc_basin1.png');
    this.load.image('lodge_uc_net1', 'objects/lodge_uc_net1.png');
    this.load.image('lodge_uc_rubble1', 'objects/lodge_uc_rubble1.png');
    // Lodge room props, Batch 0 (placed by the room batches through *_PROPS)
    this.load.image('lodge_barometer1', 'objects/lodge_barometer1.png');
    this.load.image('lodge_gilt_mirror1', 'objects/lodge_gilt_mirror1.png');
    this.load.image('lodge_aspidistra1', 'objects/lodge_aspidistra1.png');
    this.load.image('lodge_squid_print1', 'objects/lodge_squid_print1.png');
    this.load.image('lodge_portrait2', 'objects/lodge_portrait2.png');
    this.load.image('lodge_wing_chair1', 'objects/lodge_wing_chair1.png');
    this.load.image('lodge_dead_planter1', 'objects/lodge_dead_planter1.png');
    this.load.image('lodge_seaweed_frame1', 'objects/lodge_seaweed_frame1.png');
    this.load.image('lodge_lifebuoy1', 'objects/lodge_lifebuoy1.png');
    this.load.image('lodge_book_stack1', 'objects/lodge_book_stack1.png');
    this.load.image('lodge_fish_boxes1', 'objects/lodge_fish_boxes1.png');
    this.load.image('lodge_tankards1', 'objects/lodge_tankards1.png');
    this.load.image('lodge_deckchairs1', 'objects/lodge_deckchairs1.png');
    this.load.image('lodge_idol1', 'objects/lodge_idol1.png');
    this.load.image('lodge_rope_coil1', 'objects/lodge_rope_coil1.png');
    this.load.image('lodge_barrel1', 'objects/lodge_barrel1.png');
    this.load.image('lodge_desk_lamp1', 'objects/lodge_desk_lamp1.png');
    this.load.image('lodge_wicker_basket1', 'objects/lodge_wicker_basket1.png');
    this.load.image('lodge_galoshes1', 'objects/lodge_galoshes1.png');
    this.load.image('lodge_conger_eel1', 'objects/lodge_conger_eel1.png');
    this.load.image('lodge_chaise1', 'objects/lodge_chaise1.png');
    this.load.image('lodge_tarpaulins1', 'objects/lodge_tarpaulins1.png');
    this.load.image('lodge_cafe_set1', 'objects/lodge_cafe_set1.png');
    this.load.image('lodge_lost_box1', 'objects/lodge_lost_box1.png');
    this.load.image('lodge_float_net1', 'objects/lodge_float_net1.png');
    this.load.image('lodge_bowler_shelf1', 'objects/lodge_bowler_shelf1.png');
    this.load.image('lodge_weed_garland1', 'objects/lodge_weed_garland1.png');
    this.load.image('triage-workstation', 'objects/triage-workstation.png');
    this.load.image('kiosk', 'objects/kiosk.png');
    this.load.image('exercise-station', 'objects/exercise-station.png'); // placeholder art: a copy of the kiosk sprite
    this.load.image('authenticator-device', 'objects/authenticator-device.png');
    this.load.image('aw_brightwell_oatbox1', 'objects/aw_brightwell_oatbox1.png');
    this.load.image('aw_hard_hat1', 'objects/aw_hard_hat1.png');
    this.load.image('aw_chair_south_slate1', 'objects/aw_chair_south_slate1.png');
    this.load.image('aw_chair_north_slate1', 'objects/aw_chair_north_slate1.png');
    this.load.image('aw_chair_w_slate1', 'objects/aw_chair_w_slate1.png');
    this.load.image('aw_pc_off1', 'objects/aw_pc_off1.png');
    this.load.image('aw_studio_chair_s1', 'objects/aw_studio_chair_s1.png');
    this.load.image('aw_studio_chair_n1', 'objects/aw_studio_chair_n1.png');
    this.load.image('aw_brightwell_range1', 'objects/aw_brightwell_range1.png');
    this.load.image('aw_quayholt_queue1', 'objects/aw_quayholt_queue1.png');
    this.load.image('aw_chairs_stacked_slate1', 'objects/aw_chairs_stacked_slate1.png');
    this.load.image('aw_chair_south_charcoal1', 'objects/aw_chair_south_charcoal1.png');
    this.load.image('aw_chair_north_charcoal1', 'objects/aw_chair_north_charcoal1.png');
    this.load.image('aw_chair_w_charcoal1', 'objects/aw_chair_w_charcoal1.png');
    this.load.image('aw_logo_carrholme1', 'objects/aw_logo_carrholme1.png');
    this.load.image('aw_poster_report_carrholme1', 'objects/aw_poster_report_carrholme1.png');
    this.load.image('lw_logo_sign1', 'objects/lw_logo_sign1.png');
    this.load.image('lw_sign_briefing1', 'objects/lw_sign_briefing1.png');
    this.load.image('lw_sign_records1', 'objects/lw_sign_records1.png');
    this.load.image('lw_sign_admin1', 'objects/lw_sign_admin1.png');
    this.load.image('lw_sash_window1', 'objects/lw_sash_window1.png');
    this.load.image('lw_baize_board1', 'objects/lw_baize_board1.png');
    this.load.image('lw_directory1', 'objects/lw_directory1.png');
    this.load.image('lw_evac_plan1', 'objects/lw_evac_plan1.png');
    this.load.image('lw_exit_button1', 'objects/lw_exit_button1.png');
    this.load.image('lw_sign_post1', 'objects/lw_sign_post1.png');
    this.load.image('lw_sign_accounts1', 'objects/lw_sign_accounts1.png');
    this.load.image('lw_sign_records_office1', 'objects/lw_sign_records_office1.png');
    this.load.image('lw_sign_staff_only1', 'objects/lw_sign_staff_only1.png');
    this.load.image('lw_sign_fire_door1', 'objects/lw_sign_fire_door1.png');
    this.load.image('lw_sign_press_exit1', 'objects/lw_sign_press_exit1.png');
    this.load.image('lw_sign_kitroom1', 'objects/lw_sign_kitroom1.png');
    this.load.image('lw_pigeonholes3', 'objects/lw_pigeonholes3.png');
    this.load.image('lw_credenza1', 'objects/lw_credenza1.png');
    this.load.image('lw_oval_table1', 'objects/lw_oval_table1.png');
    this.load.image('lw_ledger_shelves1', 'objects/lw_ledger_shelves1.png');
    this.load.image('lw_time_clock1', 'objects/lw_time_clock1.png');
    this.load.image('lw_franking_machine1', 'objects/lw_franking_machine1.png');
    this.load.image('lw_card_index1', 'objects/lw_card_index1.png');
    this.load.image('lw_sign_store1', 'objects/lw_sign_store1.png');
    this.load.image('power_socket1', 'objects/power_socket1.png');
    this.load.image('power_socket2', 'objects/power_socket2.png');
    this.load.image('power_socket_off1', 'objects/power_socket_off1.png');
    this.load.image('power_socket_off2', 'objects/power_socket_off2.png');
    this.load.image('power_socket_drop1', 'objects/power_socket_drop1.png');
    this.load.image('power_socket_drop_off1', 'objects/power_socket_drop_off1.png');
    this.load.image('rogue_ap', 'objects/rogue_ap.png');
    this.load.image('rogue_ap_planted', 'objects/rogue_ap_planted.png');
    this.load.image('lw_staff_ap', 'objects/lw_staff_ap.png');
    this.load.image('lw_guest_ap', 'objects/lw_guest_ap.png');
    this.load.image('lw_guest_card', 'objects/lw_guest_card.png');
    this.load.image('rogue_ap_pot', 'objects/rogue_ap_pot.png');
    this.load.image('network_dropbox', 'objects/network_dropbox.png');
    this.load.image('network_port_cabinet', 'objects/network_port_cabinet.png');
    this.load.image('network_dropbox_planted_cabinet', 'objects/network_dropbox_planted_cabinet.png');
    this.load.image('rogue_ap_tucked', 'objects/rogue_ap_tucked.png');
    this.load.image('lw_sign_archive1', 'objects/lw_sign_archive1.png');
    this.load.image('lw_framed_notice1', 'objects/lw_framed_notice1.png');
    this.load.image('lw_recycling_bin1', 'objects/lw_recycling_bin1.png');
    this.load.image('lw_lanyard1', 'objects/lw_lanyard1.png');
    this.load.image('lw_chair_s1', 'objects/lw_chair_s1.png');
    this.load.image('lw_chair_n1', 'objects/lw_chair_n1.png');
    this.load.image('lw_chair_w1', 'objects/lw_chair_w1.png');
    this.load.image('lw_chair_e1', 'objects/lw_chair_e1.png');
    this.load.image('lw_fire_door_propped1', 'objects/lw_fire_door_propped1.png');
    // Innsmouth's back-stairs fire door: barred, wedged open, barred with a towel along the bottom
    this.load.image('eh_fire_door_shut1', 'objects/eh_fire_door_shut1.png');
    this.load.image('eh_fire_door_ajar1', 'objects/eh_fire_door_ajar1.png');
    this.load.image('eh_fire_door_towel1', 'objects/eh_fire_door_towel1.png');
    this.load.image('lw_delivery_hatch1', 'objects/lw_delivery_hatch1.png');
    this.load.image('usb_badusb_flat', 'objects/usb_badusb_flat.png');
    this.load.image('usb_storage_swivel', 'objects/usb_storage_swivel.png');
    this.load.image('usb_storage_swivel_taken', 'objects/usb_storage_swivel_taken.png');
    this.load.image('keylogger_flat', 'objects/keylogger_flat.png');
    this.load.image('cafe_counter1', 'objects/cafe_counter1.png');
    this.load.image('cafe_table_round1', 'objects/cafe_table_round1.png');
    this.load.image('lodge_gb_porter_desk1', 'objects/lodge_gb_porter_desk1.png');
    this.load.image('lodge_gb_pew_row1', 'objects/lodge_gb_pew_row1.png');
    this.load.image('lodge_gb_cloth_table1', 'objects/lodge_gb_cloth_table1.png');
    this.load.image('lodge_gb_coat_hooks1', 'objects/lodge_gb_coat_hooks1.png');
    this.load.image('lodge_gb_robe_hooks1', 'objects/lodge_gb_robe_hooks1.png');
    this.load.image('lodge_gb_sea_door1', 'objects/lodge_gb_sea_door1.png');
    this.load.image('lodge_gb_font1', 'objects/lodge_gb_font1.png');
    this.load.image('lodge_gb_stand1', 'objects/lodge_gb_stand1.png');
    this.load.image('lodge_gb_rope1', 'objects/lodge_gb_rope1.png');
    this.load.image('page-builder', 'objects/page-builder.png');
    this.load.image('report-workstation', 'objects/report-workstation.png');
    this.load.image('suitcase', 'objects/suitcase-1.png');
    this.load.image('smartscreen', 'objects/smartscreen.png');
    this.load.image('photo', 'objects/picture1.png');
    this.load.image('safe', 'objects/safe1.png');
    this.load.image('book', 'objects/book1.png');
    this.load.image('book1', 'objects/book1.png'); // same image under its Tiled name, so an unclaimed book1 map sprite draws
    this.load.image('workstation', 'objects/workstation.png');
    this.load.image('lab-workstation', 'objects/lab-workstation.png');
    this.load.image('filing_cabinet', 'objects/filing_cabinet.png');
    this.load.image('bluetooth_scanner', 'objects/bluetooth_scanner.png');
    this.load.image('bluetooth', 'objects/bluetooth.png');
    this.load.image('tablet', 'objects/tablet.png');
    this.load.image('launch-device', 'objects/launch-device.png');
    this.load.image('fingerprint', 'objects/fingerprint_small.png');
    this.load.image('fingerprint-brush-red', 'objects/fingerprint-brush-red.png');
    this.load.image('lockpick', 'objects/lockpick.png');
    this.load.image('spoofing_kit', 'objects/office-misc-headphones.png');
    this.load.image('id_badge', 'objects/id_badge.png');
    this.load.image('text_file', 'objects/text_file.png');
    this.load.image('keyway', 'icons/keyway.png');
    this.load.image('password', 'icons/password.png');
    this.load.image('pin', 'icons/pin.png');
    this.load.image('talk', 'icons/talk.png');

    // Load RFID keycard and cloner assets
    this.load.image('keycard', 'objects/keycard.png');
    this.load.image('keycard-ceo', 'objects/keycard-ceo.png');
    this.load.image('keycard-security', 'objects/keycard-security.png');
    this.load.image('keycard-maintenance', 'objects/keycard-maintenance.png');
    this.load.image('rfid_cloner', 'objects/rfid_cloner.png');
    // lab_physical_pentest kit devices
    this.load.image('icon_deviceA', 'objects/icon_deviceA.png');
    this.load.image('lockpick_set', 'objects/lockpick_set.png');
    this.load.image('charging_cable', 'objects/charging_cable.png');
    this.load.image('qr_card', 'objects/qr_card.png');
    this.load.image('technique_card', 'objects/technique_card.png');
    this.load.image('technique_icon_password', 'objects/technique_icon_password.png');
    this.load.image('technique_icon_mark-exclamation', 'objects/technique_icon_mark-exclamation.png');
    this.load.image('technique_icon_pc-user-silhouette', 'objects/technique_icon_pc-user-silhouette.png');
    this.load.image('technique_icon_visible', 'objects/technique_icon_visible.png');
    this.load.image('icon_deviceB', 'objects/icon_deviceB.png');
    this.load.image('nfc-waves', 'icons/nfc-waves.png');

    // Load hospital object sprites (referenced by the objects tileset, tile ids 191-202)
    this.load.image('medical_cabinet1', 'objects/medical_cabinet1.png');
    this.load.image('medical_cabinet2', 'objects/medical_cabinet2.png');
    this.load.image('hospital_chair1', 'objects/hospital_chair1.png');
    this.load.image('hospital_chair2', 'objects/hospital_chair2.png');
    this.load.image('hospital_chair_north', 'objects/hospital_chair_north.png');
    this.load.image('hospital_chair_south', 'objects/hospital_chair_south.png');
    this.load.image('crash_cart1', 'objects/crash_cart1.png');
    this.load.image('crash_cart2', 'objects/crash_cart2.png');
    // 8-direction crash cart rotation frames — crash_cart1 swaps to these at runtime so it
    // rolls and spins like a swivel chair (see rooms.js / object-physics.js swivel handling).
    this.load.image('crash-cart-rotate1', 'objects/crash-cart-rotate1.png');
    this.load.image('crash-cart-rotate2', 'objects/crash-cart-rotate2.png');
    this.load.image('crash-cart-rotate3', 'objects/crash-cart-rotate3.png');
    this.load.image('crash-cart-rotate4', 'objects/crash-cart-rotate4.png');
    this.load.image('crash-cart-rotate5', 'objects/crash-cart-rotate5.png');
    this.load.image('crash-cart-rotate6', 'objects/crash-cart-rotate6.png');
    this.load.image('crash-cart-rotate7', 'objects/crash-cart-rotate7.png');
    this.load.image('crash-cart-rotate8', 'objects/crash-cart-rotate8.png');
    // 8-direction wheelchair rotation frames — wheelchair1 swaps to these the same way.
    for (let i = 1; i <= 8; i++) {
        this.load.image(`wheelchair-rotate${i}`, `objects/wheelchair-rotate${i}.png`);
    }
    // Linen cart, corridor IV stand, empty trolley bed and ward drug trolley: 8-direction frames for the same swap.
    for (const base of ['linen-cart-rotate', 'iv-stand-rotate', 'bed-empty-rotate', 'drug-trolley-rotate',
                        // wheeled props and office chairs that roll and spin (user, 2026-10-16)
                        'instrument-trolley-rotate', 'tool-trolley-rotate', 'book-trolley-rotate',
                        'chair-grey-4-rotate', 'chair-darkgray-1-rotate', 'chair-grey-1-rotate',
                        'chair-darkgreen-1-rotate', 'chair-grey-2-rotate']) {
        for (let i = 1; i <= 8; i++) {
            this.load.image(`${base}${i}`, `objects/${base}${i}.png`);
        }
    }
    this.load.image('sanitizer_stand1', 'objects/sanitizer_stand1.png');
    this.load.image('sanitizer_stand2', 'objects/sanitizer_stand2.png');
    this.load.image('hospital_chart_board1', 'objects/hospital_chart_board1.png');
    this.load.image('hospital_chart_board2', 'objects/hospital_chart_board2.png');

    // Load new object sprites from Tiled map tileset
    // These are the key objects that appear in the new room_reception2.json
    this.load.image('fingerprint_kit', 'objects/fingerprint_kit.png');
    this.load.image('revolver', 'objects/revolver.png');
    // The revolver in the player's hand (player-poses.js FIRE_TEXTURES) and its hit spark (player-gun.js)
    this.load.atlas('gun_revolver', 'characters/gun_revolver.png', 'characters/gun_revolver.json');
    this.load.image('gun_muzzle_flash', 'objects/gun_muzzle_flash.png');
    this.load.image('gun_hit_spark', 'objects/gun_hit_spark.png');
    this.load.image('pin-cracker', 'objects/pin-cracker.png');
    this.load.image('pin-cracker-large', 'objects/pin-cracker-large.png');
    this.load.image('bin11', 'objects/bin11.png');
    this.load.image('bin10', 'objects/bin10.png');
    this.load.image('bin9', 'objects/bin9.png');
    this.load.image('bin8', 'objects/bin8.png');
    this.load.image('bin7', 'objects/bin7.png');
    this.load.image('bin6', 'objects/bin6.png');
    this.load.image('bin5', 'objects/bin5.png');
    this.load.image('bin4', 'objects/bin4.png');
    this.load.image('bin3', 'objects/bin3.png');
    this.load.image('bin2', 'objects/bin2.png');
    this.load.image('bin1', 'objects/bin1.png');
    
    // Suitcases
    this.load.image('suitcase21', 'objects/suitcase21.png');
    this.load.image('suitcase20', 'objects/suitcase20.png');
    this.load.image('suitcase19', 'objects/suitcase19.png');
    this.load.image('suitcase18', 'objects/suitcase18.png');
    this.load.image('suitcase17', 'objects/suitcase17.png');
    this.load.image('suitcase16', 'objects/suitcase16.png');
    this.load.image('suitcase15', 'objects/suitcase15.png');
    this.load.image('suitcase14', 'objects/suitcase14.png');
    this.load.image('suitcase13', 'objects/suitcase13.png');
    this.load.image('suitcase12', 'objects/suitcase12.png');
    this.load.image('suitcase11', 'objects/suitcase11.png');
    this.load.image('suitcase10', 'objects/suitcase10.png');
    this.load.image('suitcase9', 'objects/suitcase9.png');
    this.load.image('suitcase8', 'objects/suitcase8.png');
    this.load.image('suitcase7', 'objects/suitcase7.png');
    this.load.image('suitcase6', 'objects/suitcase6.png');
    this.load.image('suitcase5', 'objects/suitcase5.png');
    this.load.image('suitcase4', 'objects/suitcase4.png');
    this.load.image('suitcase3', 'objects/suitcase3.png');
    this.load.image('suitcase2', 'objects/suitcase2.png');
    this.load.image('suitcase-1', 'objects/suitcase-1.png');
    
    // Plants
    this.load.image('plant-flat-pot7', 'objects/plant-flat-pot7.png');
    this.load.image('plant-flat-pot6', 'objects/plant-flat-pot6.png');
    this.load.image('plant-flat-pot5', 'objects/plant-flat-pot5.png');
    this.load.image('plant-flat-pot4', 'objects/plant-flat-pot4.png');
    this.load.image('plant-flat-pot3', 'objects/plant-flat-pot3.png');
    this.load.image('plant-flat-pot2', 'objects/plant-flat-pot2.png');
    this.load.image('plant-flat-pot1', 'objects/plant-flat-pot1.png');
    
    // Office furniture
    this.load.image('outdoor-lamp4', 'objects/outdoor-lamp4.png');
    this.load.image('outdoor-lamp3', 'objects/outdoor-lamp3.png');
    this.load.image('outdoor-lamp2', 'objects/outdoor-lamp2.png');
    this.load.image('outdoor-lamp1', 'objects/outdoor-lamp1.png');
    this.load.image('plant-large10', 'objects/plant-large10.png');
    this.load.image('plant-large-displacement', 'objects/plant-large-displacement.png');
    this.load.image('lamp-stand5', 'objects/lamp-stand5.png');
    this.load.image('plant-large9', 'objects/plant-large9.png');
    this.load.image('plant-large8', 'objects/plant-large8.png');
    this.load.image('plant-large7', 'objects/plant-large7.png');
    this.load.image('plant-large6', 'objects/plant-large6.png');
    this.load.image('lamp-stand4', 'objects/lamp-stand4.png');
    this.load.image('plant-large5', 'objects/plant-large5.png');
    this.load.image('plant-large4', 'objects/plant-large4.png');
    this.load.image('plant-large3', 'objects/plant-large3.png');
    this.load.image('plant-large2', 'objects/plant-large2.png');
    this.load.image('lamp-stand3', 'objects/lamp-stand3.png');
    this.load.image('plant-large1', 'objects/plant-large1.png');
    this.load.image('lamp-stand2', 'objects/lamp-stand2.png');
    this.load.image('lamp-stand1', 'objects/lamp-stand1.png');
    
    // Pictures
    this.load.image('picture14', 'objects/picture14.png');
    this.load.image('picture13', 'objects/picture13.png');
    this.load.image('picture12', 'objects/picture12.png');
    this.load.image('picture11', 'objects/picture11.png');
    this.load.image('picture10', 'objects/picture10.png');
    this.load.image('picture9', 'objects/picture9.png');
    this.load.image('picture8', 'objects/picture8.png');
    this.load.image('picture7', 'objects/picture7.png');
    this.load.image('picture6', 'objects/picture6.png');
    this.load.image('picture5', 'objects/picture5.png');
    this.load.image('picture4', 'objects/picture4.png');
    this.load.image('picture3', 'objects/picture3.png');
    this.load.image('picture2', 'objects/picture2.png');
    this.load.image('picture1', 'objects/picture1.png');
    
    // Office misc items
    this.load.image('office-misc-smallplant2', 'objects/office-misc-smallplant2.png');
    this.load.image('office-misc-smallplant3', 'objects/office-misc-smallplant3.png');
    this.load.image('office-misc-smallplant4', 'objects/office-misc-smallplant4.png');
    this.load.image('office-misc-smallplant5', 'objects/office-misc-smallplant5.png');
    this.load.image('office-misc-box1', 'objects/office-misc-box1.png');
    this.load.image('office-misc-container', 'objects/office-misc-container.png');
    this.load.image('office-misc-lamp3', 'objects/office-misc-lamp3.png');
    this.load.image('office-misc-hdd6', 'objects/office-misc-hdd6.png');
    this.load.image('office-misc-speakers6', 'objects/office-misc-speakers6.png');
    this.load.image('office-misc-pencils6', 'objects/office-misc-pencils6.png');
    this.load.image('office-misc-fan2', 'objects/office-misc-fan2.png');
    this.load.image('office-misc-cup5', 'objects/office-misc-cup5.png');
    this.load.image('office-misc-hdd5', 'objects/office-misc-hdd5.png');
    this.load.image('office-misc-speakers5', 'objects/office-misc-speakers5.png');
    this.load.image('office-misc-cup4', 'objects/office-misc-cup4.png');
    this.load.image('water_glass1', 'objects/water_glass1.png');
    this.load.image('office-misc-speakers4', 'objects/office-misc-speakers4.png');
    this.load.image('office-misc-pencils5', 'objects/office-misc-pencils5.png');

    this.load.image('office-misc-clock', 'objects/office-misc-clock.png');
    this.load.image('office-misc-fan', 'objects/office-misc-fan.png');
    this.load.image('office-misc-speakers3', 'objects/office-misc-speakers3.png');
    this.load.image('office-misc-camera', 'objects/office-misc-camera.png');
    this.load.image('office-misc-headphones', 'objects/office-misc-headphones.png');
    this.load.image('office-misc-hdd4', 'objects/office-misc-hdd4.png');
    this.load.image('office-misc-pencils4', 'objects/office-misc-pencils4.png');
    this.load.image('office-misc-cup3', 'objects/office-misc-cup3.png');
    this.load.image('office-misc-cup2', 'objects/office-misc-cup2.png');
    this.load.image('office-misc-speakers2', 'objects/office-misc-speakers2.png');
    this.load.image('office-misc-stapler', 'objects/office-misc-stapler.png');
    this.load.image('office-misc-hdd3', 'objects/office-misc-hdd3.png');
    this.load.image('office-misc-hdd2', 'objects/office-misc-hdd2.png');
    this.load.image('office-misc-pencils3', 'objects/office-misc-pencils3.png');
    this.load.image('office-misc-pencils2', 'objects/office-misc-pencils2.png');
    this.load.image('office-misc-pens', 'objects/office-misc-pens.png');
    this.load.image('office-misc-lamp2', 'objects/office-misc-lamp2.png');
    this.load.image('office-misc-hdd', 'objects/office-misc-hdd.png');
    this.load.image('office-misc-smallplant', 'objects/office-misc-smallplant.png');
    this.load.image('office-misc-pencils', 'objects/office-misc-pencils.png');
    this.load.image('office-misc-speakers', 'objects/office-misc-speakers.png');
    this.load.image('office-misc-cup', 'objects/office-misc-cup.png');
    this.load.image('office-misc-lamp', 'objects/office-misc-lamp.png');
    this.load.image('phone5', 'objects/phone5.png');
    this.load.image('phone_friendface', 'objects/phone_friendface.png'); // a mobile, as dropped or left lying about
    this.load.image('phone4', 'objects/phone4.png');
    this.load.image('phone3', 'objects/phone3.png');
    this.load.image('phone2', 'objects/phone2.png');
    this.load.image('phone1', 'objects/phone1.png');
    
    // Bags and briefcases
    this.load.image('bag25', 'objects/bag25.png');
    this.load.image('bag24', 'objects/bag24.png');
    this.load.image('bag23', 'objects/bag23.png');
    this.load.image('bag22', 'objects/bag22.png');
    this.load.image('bag21', 'objects/bag21.png');
    this.load.image('bag20', 'objects/bag20.png');
    this.load.image('bag19', 'objects/bag19.png');
    this.load.image('bag18', 'objects/bag18.png');
    this.load.image('bag17', 'objects/bag17.png');
    this.load.image('bag16', 'objects/bag16.png');
    this.load.image('bag15', 'objects/bag15.png');
    this.load.image('bag14', 'objects/bag14.png');
    this.load.image('bag13', 'objects/bag13.png');
    this.load.image('bag12', 'objects/bag12.png');
    this.load.image('bag11', 'objects/bag11.png');
    this.load.image('bag10', 'objects/bag10.png');
    this.load.image('bag9', 'objects/bag9.png');
    this.load.image('bag8', 'objects/bag8.png');
    this.load.image('bag7', 'objects/bag7.png');
    this.load.image('bag6', 'objects/bag6.png');
    this.load.image('bag5', 'objects/bag5.png');
    this.load.image('bag4', 'objects/bag4.png');
    this.load.image('bag3', 'objects/bag3.png');
    this.load.image('bag2', 'objects/bag2.png');
    this.load.image('bag1', 'objects/bag1.png');
    
    // Briefcases
    this.load.image('briefcase-orange-1', 'objects/briefcase-orange-1.png');
    this.load.image('briefcase-yellow-1', 'objects/briefcase-yellow-1.png');
    this.load.image('briefcase13', 'objects/briefcase13.png');
    this.load.image('briefcase-purple-1', 'objects/briefcase-purple-1.png');
    this.load.image('briefcase-green-1', 'objects/briefcase-green-1.png');
    this.load.image('briefcase-blue-1', 'objects/briefcase-blue-1.png');
    this.load.image('briefcase-red-1', 'objects/briefcase-red-1.png');
    this.load.image('briefcase12', 'objects/briefcase12.png');
    this.load.image('briefcase11', 'objects/briefcase11.png');
    this.load.image('briefcase10', 'objects/briefcase10.png');
    this.load.image('briefcase9', 'objects/briefcase9.png');
    this.load.image('briefcase8', 'objects/briefcase8.png');
    this.load.image('briefcase7', 'objects/briefcase7.png');
    this.load.image('briefcase6', 'objects/briefcase6.png');
    this.load.image('briefcase5', 'objects/briefcase5.png');
    this.load.image('briefcase4', 'objects/briefcase4.png');
    this.load.image('briefcase3', 'objects/briefcase3.png');
    this.load.image('briefcase2', 'objects/briefcase2.png');
    this.load.image('briefcase1', 'objects/briefcase1.png');
    
    // Chairs
    this.load.image('chair-grey-4', 'objects/chair-grey-4.png');
    this.load.image('chair-grey-3', 'objects/chair-grey-3.png');
    this.load.image('chair-darkgreen-3', 'objects/chair-darkgreen-3.png');
    this.load.image('chair-grey-2', 'objects/chair-grey-2.png');
    this.load.image('chair-darkgray-1', 'objects/chair-darkgray-1.png');
    this.load.image('chair-darkgreen-2', 'objects/chair-darkgreen-2.png');
    this.load.image('chair-darkgreen-1', 'objects/chair-darkgreen-1.png');
    this.load.image('chair-grey-1', 'objects/chair-grey-1.png');
    this.load.image('chair-red-4', 'objects/chair-red-4.png');
    this.load.image('chair-red-3', 'objects/chair-red-3.png');
    this.load.image('chair-green-2', 'objects/chair-green-2.png');
    this.load.image('chair-green-1', 'objects/chair-green-1.png');
    this.load.image('chair-red-2', 'objects/chair-red-2.png');
    this.load.image('chair-red-1', 'objects/chair-red-1.png');
    this.load.image('chair-white-2', 'objects/chair-white-2.png');
    this.load.image('chair-white-1', 'objects/chair-white-1.png');
    
    // Keyboards
    this.load.image('keyboard8', 'objects/keyboard8.png');
    this.load.image('keyboard7', 'objects/keyboard7.png');
    this.load.image('keyboard6', 'objects/keyboard6.png');
    this.load.image('keyboard5', 'objects/keyboard5.png');
    this.load.image('keyboard4', 'objects/keyboard4.png');
    this.load.image('keyboard3', 'objects/keyboard3.png');
    this.load.image('keyboard2', 'objects/keyboard2.png');
    this.load.image('keyboard1', 'objects/keyboard1.png');
    
    // Safes
    this.load.image('safe5', 'objects/safe5.png');
    this.load.image('safe4', 'objects/safe4.png');
    this.load.image('safe3', 'objects/safe3.png');
    this.load.image('safe2', 'objects/safe2.png');
    this.load.image('safe1', 'objects/safe1.png');
    
    // Notes
    this.load.image('notes1', 'objects/notes1.png');
    this.load.image('notes2', 'objects/notes2.png');
    this.load.image('notes3', 'objects/notes3.png');
    this.load.image('notes4', 'objects/notes4.png');
    this.load.image('notes5', 'objects/notes5.png');
    // A found note drawn with notes5 shows one of these instead (systems/found-note-sprite.js)
    this.load.image('found_note_paper', 'objects/found_note_paper.png');
    this.load.image('found_note_aged', 'objects/found_note_aged.png');

    
    // Servers and tech
    this.load.image('servers', 'objects/servers.png');
    this.load.image('servers4', 'objects/servers4.png');
    this.load.image('servers3', 'objects/servers3.png');
    this.load.image('servers2', 'objects/servers2.png');
    this.load.image('sofa1', 'objects/sofa1.png');
    this.load.image('plant-large13', 'objects/plant-large13.png');
    this.load.image('office-misc-lamp4', 'objects/office-misc-lamp4.png');
    this.load.image('chair-waiting-right-1', 'objects/chair-waiting-right-1.png');
    this.load.image('chair-waiting-left-1', 'objects/chair-waiting-left-1.png');
    this.load.image('plant-large12', 'objects/plant-large12.png');
    this.load.image('plant-large11', 'objects/plant-large11.png');
    
    // Load animated plant frames
    this.load.image('plant-large11-top-ani1', 'objects/plant-large11-top-ani1.png');
    this.load.image('plant-large11-top-ani2', 'objects/plant-large11-top-ani2.png');
    this.load.image('plant-large11-top-ani3', 'objects/plant-large11-top-ani3.png');
    this.load.image('plant-large11-top-ani4', 'objects/plant-large11-top-ani4.png');
    
    this.load.image('plant-large12-top-ani1', 'objects/plant-large12-top-ani1.png');
    this.load.image('plant-large12-top-ani2', 'objects/plant-large12-top-ani2.png');
    this.load.image('plant-large12-top-ani3', 'objects/plant-large12-top-ani3.png');
    this.load.image('plant-large12-top-ani4', 'objects/plant-large12-top-ani4.png');
    this.load.image('plant-large12-top-ani5', 'objects/plant-large12-top-ani5.png');
    
    this.load.image('plant-large13-top-ani1', 'objects/plant-large13-top-ani1.png');
    this.load.image('plant-large13-top-ani2', 'objects/plant-large13-top-ani2.png');
    this.load.image('plant-large13-top-ani3', 'objects/plant-large13-top-ani3.png');
    this.load.image('plant-large13-top-ani4', 'objects/plant-large13-top-ani4.png');
    // fiddle-leaf fig in a grey planter (planter_fig1) with a 7-frame sway, m08 lobby (user, 2026-10-16)
    for (let i = 1; i <= 7; i++) {
        this.load.image(`planter-fig1-top-ani${i}`, `objects/planter-fig1-top-ani${i}.png`);
    }
    this.load.image('pc1', 'objects/pc1.png');
    this.load.image('pc3', 'objects/pc3.png');
    this.load.image('pc4', 'objects/pc4.png');
    this.load.image('pc5', 'objects/pc5.png');
    this.load.image('pc6', 'objects/pc6.png');
    this.load.image('pc7', 'objects/pc7.png');
    this.load.image('pc8', 'objects/pc8.png');
    this.load.image('pc9', 'objects/pc9.png');
    this.load.image('pc10', 'objects/pc10.png');
    this.load.image('pc11', 'objects/pc11.png');
    this.load.image('pc12', 'objects/pc12.png');
    // Locked screens for the workstation PCs (systems/screen-states.js shows `<key>_locked`
    // while the owner is away with the screen locked; scripts/room_gen/make_locked_screen.py).
    // The key `pc` is pc1.png, so `pc_locked` is an alias of `pc1_locked`, made in create()
    // (one fetch instead of two).
    this.load.image('pc1_locked', 'objects/pc1_locked.png');
    this.load.image('pc1_locked_note', 'objects/pc1_locked_note.png');
    this.load.image('pc1_locked_isolated', 'objects/pc1_locked_isolated.png');
    this.load.image('aw_notice_qr_parking1', 'objects/aw_notice_qr_parking1.png');
    // ca12's break reminder: Thandiwe's screen left on a break notice while she steps away.
    // Preloaded so the swap shows at 0 s with a cold cache (core/rooms.js loads variant keys on demand otherwise).
    this.load.image('pc1_break', 'objects/pc1_break.png');
    this.load.image('pc3_locked', 'objects/pc3_locked.png');
    this.load.image('pc4_locked', 'objects/pc4_locked.png');
    this.load.image('pc5_locked', 'objects/pc5_locked.png');
    this.load.image('pc6_locked', 'objects/pc6_locked.png');
    this.load.image('pc7_locked', 'objects/pc7_locked.png');
    this.load.image('pc8_locked', 'objects/pc8_locked.png');
    this.load.image('pc9_locked', 'objects/pc9_locked.png');
    this.load.image('pc10_locked', 'objects/pc10_locked.png');
    this.load.image('pc11_locked', 'objects/pc11_locked.png');
    this.load.image('pc12_locked', 'objects/pc12_locked.png');

    // VMs Launchers and Flag Stations
    this.load.image('vm-launcher', 'objects/vm-launcher.png');
    this.load.image('vm-launcher-kali', 'objects/vm-launcher-kali.png');
    this.load.image('vm-launcher-desktop', 'objects/vm-launcher-desktop.png');
    this.load.image('flag-station', 'objects/flag-station.png');

    // Bedside vital signs monitors (pole-mounted patient monitors, distinct from ehr-terminal minigame)
    // Variants: 1=green active waveform, 7=alarm/critical, 2-6=dark/offline screens
    this.load.image('vitals-monitor1', 'objects/vitals-monitor1.png');
    this.load.image('vitals-monitor2', 'objects/vitals-monitor2.png');
    this.load.image('vitals-monitor3', 'objects/vitals-monitor3.png');
    this.load.image('vitals-monitor4', 'objects/vitals-monitor4.png');
    this.load.image('vitals-monitor5', 'objects/vitals-monitor5.png');
    this.load.image('vitals-monitor6', 'objects/vitals-monitor6.png');
    this.load.image('vitals-monitor7', 'objects/vitals-monitor7.png');
    this.load.image('vitals-monitor8', 'objects/vitals-monitor8.png');
    this.load.image('vitals-monitor9', 'objects/vitals-monitor9.png');

    // Hospital ward furniture — loaded as spritesheets so frame 0 is accessible when used as NPC sprites
    this.load.spritesheet('bed1', 'objects/bed1.png', { frameWidth: 37, frameHeight: 72 });
    this.load.spritesheet('bed2', 'objects/bed2.png', { frameWidth: 36, frameHeight: 72 });
    this.load.spritesheet('bed3', 'objects/bed3.png', { frameWidth: 35, frameHeight: 78 });
    this.load.spritesheet('bed4', 'objects/bed4.png', { frameWidth: 35, frameHeight: 72 });
    this.load.spritesheet('bed_mr_pryce', 'objects/bed_mr_pryce.png', { frameWidth: 35, frameHeight: 72 }); // bed4 repainted as m02's Mr Pryce: olive skin, ventilator mask (PixelLab edit)
    this.load.spritesheet('bed5', 'objects/bed5.png', { frameWidth: 38, frameHeight: 72 });
    this.load.spritesheet('bed_ms_chen', 'objects/bed_ms_chen.png', { frameWidth: 38, frameHeight: 72 }); // bed5 repainted as m02's Ms Chen (PixelLab edit)
    this.load.spritesheet('bed_mr_ahmed', 'objects/bed_mr_ahmed.png', { frameWidth: 35, frameHeight: 72 }); // bed4 repainted as sis01's Mr Ahmed: light-brown skin, white beard, nasal cannula (hand-painted)
    this.load.spritesheet('bed_ms_okafor', 'objects/bed_ms_okafor.png', { frameWidth: 36, frameHeight: 72 }); // bed2 repainted as sis01's Ms Okafor: dark skin, satin bonnet, IV tape (hand-painted)
    this.load.spritesheet('bed_mrs_kowalski', 'objects/bed_mrs_kowalski.png', { frameWidth: 38, frameHeight: 72 }); // bed5 repainted as sis01's Mrs Kowalski: white hair, glasses, cardigan, gold cross (hand-painted)
    this.load.spritesheet('bed6', 'objects/bed6.png', { frameWidth: 46, frameHeight: 76 });
    this.load.image('curtain-divider', 'objects/curtain-divider.png');
    this.load.image('curtain-drawn-bed2', 'objects/curtain-drawn-bed2.png');
    this.load.image('chart', 'objects/chart.png');
    this.load.image('chart2', 'objects/chart2.png');
    this.load.image('bed_empty', 'objects/bed_empty.png');
    this.load.image('hotel_bed1', 'objects/hotel_bed1.png'); // eh02 room 12: a wooden hotel bed (static, no rotation frames)

    // SIS02 Energy scenario assets
    this.load.image('emergency-button',    'objects/emergency-button.png');
    this.load.image('screens',             'objects/screens.png');
    this.load.image('batrack',             'objects/batrack.png');
    this.load.image('alarm_panel',         'objects/alarm_panel.png');
    this.load.image('sis_config_panel',    'objects/sis_config_panel.png');
    this.load.image('scada_historian',     'objects/scada_historian.png');
    this.load.image('log_filter_terminal', 'objects/log_filter_terminal.png');
    this.load.image('ops_log_terminal', 'objects/log_filter_terminal.png');
    this.load.image('network_architecture','objects/network_architecture.png');
    this.load.image('thermometer', 'objects/thermometer.png');
    this.load.image('cable',       'objects/cable.png');

    // Minigame type sprites (placeholder pc.png until custom assets are ready)
    this.load.image('infusion_pump',           'objects/infusion_pump.png');
    // PixelLab Create Object batches (scripts/room_gen/import_pixellab_objects.py), tileset objects/hospital_extras
    this.load.image('iv_stand1', 'objects/iv_stand1.png');
    this.load.image('vending_machine1', 'objects/vending_machine1.png');
    this.load.image('supply_shelves1', 'objects/supply_shelves1.png');
    this.load.image('privacy_screen1', 'objects/privacy_screen1.png');
    this.load.image('stretcher1', 'objects/stretcher1.png');
    this.load.image('water_cooler1', 'objects/water_cooler1.png');
    this.load.image('wheelchair1', 'objects/wheelchair1.png');
    this.load.image('oxygen_cylinder1', 'objects/oxygen_cylinder1.png');
    this.load.image('linen_cart1', 'objects/linen_cart1.png');
    this.load.image('chairs_stacked1', 'objects/chairs_stacked1.png');
    this.load.image('monitor_stand1', 'objects/monitor_stand1.png');
    this.load.image('bedside_locker1', 'objects/bedside_locker1.png');
    this.load.image('coffee_station1', 'objects/coffee_station1.png');
    this.load.image('cake1', 'objects/cake1.png');
    this.load.image('first_aid_cabinet1', 'objects/first_aid_cabinet1.png');
    this.load.image('instrument_trolley1', 'objects/instrument_trolley1.png');
    this.load.image('step_stool1', 'objects/step_stool1.png');
    this.load.image('mop_bucket1', 'objects/mop_bucket1.png');
    this.load.image('fire_extinguisher1', 'objects/fire_extinguisher1.png');
    this.load.image('wet_floor_sign1', 'objects/wet_floor_sign1.png');
    this.load.image('sharps_bin1', 'objects/sharps_bin1.png');
    this.load.image('first_aid_kit1', 'objects/first_aid_kit1.png');
    this.load.image('sanitiser_dispenser1', 'objects/sanitiser_dispenser1.png');
    this.load.image('pedal_bin1', 'objects/pedal_bin1.png');
    this.load.image('clinical_waste_bin1', 'objects/clinical_waste_bin1.png');
    this.load.image('medicine_fridge1', 'objects/medicine_fridge1.png');
    this.load.image('rota_board1', 'objects/rota_board1.png');
    this.load.image('xray_lightbox1', 'objects/xray_lightbox1.png');
    this.load.image('fire_alarm_point1', 'objects/fire_alarm_point1.png');
    this.load.image('exit_sign1', 'objects/exit_sign1.png');
    this.load.image('binders1', 'objects/binders1.png');
    this.load.image('gloves_box1', 'objects/gloves_box1.png');
    this.load.image('clipboard_chart1', 'objects/clipboard_chart1.png');
    this.load.image('stethoscope1', 'objects/stethoscope1.png');
    this.load.image('kettle1', 'objects/kettle1.png');
    this.load.image('mugs_tray1', 'objects/mugs_tray1.png');
    this.load.image('test_tube_rack1', 'objects/test_tube_rack1.png');
    this.load.image('doctors_bag1', 'objects/doctors_bag1.png');
    this.load.image('bp_monitor1', 'objects/bp_monitor1.png');
    this.load.image('sanitiser_bottle1', 'objects/sanitiser_bottle1.png');
    this.load.image('eh_hip_flask', 'objects/eh_hip_flask.png');
    this.load.image('eh_keylogger', 'objects/eh_keylogger.png');
    this.load.image('eh_lodge_bookplate', 'objects/eh_lodge_bookplate.png');
    this.load.image('eh_lodge_cloakroom_ticket', 'objects/eh_lodge_cloakroom_ticket.png');
    this.load.image('eh_lodge_display_label', 'objects/eh_lodge_display_label.png');
    this.load.image('eh_lodge_oat_biscuits', 'objects/eh_lodge_oat_biscuits.png');
    this.load.image('eh_lodge_oilskins', 'objects/eh_lodge_oilskins.png');
    this.load.image('eh_lodge_phone_chat', 'objects/eh_lodge_phone_chat.png');
    this.load.image('eh_lodge_sandwich', 'objects/eh_lodge_sandwich.png');
    this.load.image('eh_lodge_sherry_glass', 'objects/eh_lodge_sherry_glass.png');
    this.load.image('eh_lodge_snack_bowl', 'objects/eh_lodge_snack_bowl.png');
    this.load.image('eh_lodge_thermos', 'objects/eh_lodge_thermos.png');
    this.load.image('eh_lodge_tie_clip', 'objects/eh_lodge_tie_clip.png');
    this.load.image('eh_lodge_tobacco_tin', 'objects/eh_lodge_tobacco_tin.png');
    this.load.image('eh_lodge_zip_pocket', 'objects/eh_lodge_zip_pocket.png');
    this.load.image('eh_lodge_brandy', 'objects/eh_lodge_brandy.png');
    this.load.image('eh_lodge_raffle_card', 'objects/eh_lodge_raffle_card.png');
    this.load.image('eh_cake_half', 'objects/eh_cake_half.png');
    this.load.image('eh_pizza_box', 'objects/eh_pizza_box.png');
    this.load.image('eh_sample_brush', 'objects/eh_sample_brush.png');
    this.load.image('eh_photo_print', 'objects/eh_photo_print.png');
    this.load.image('eh_ship_cloth_bundle', 'objects/eh_ship_cloth_bundle.png');
    this.load.image('eh_ship_fish_finder', 'objects/eh_ship_fish_finder.png');
    this.load.image('eh_ship_sample_bottle', 'objects/eh_ship_sample_bottle.png');
    this.load.image('eh_ship_sea_boots', 'objects/eh_ship_sea_boots.png');
    this.load.image('eye_chart1', 'objects/eye_chart1.png');
    this.load.image('kitchen_counter_sink1', 'objects/kitchen_counter_sink1.png');
    this.load.image('undercounter_fridge1', 'objects/undercounter_fridge1.png');
    this.load.image('microwave1', 'objects/microwave1.png');
    this.load.image('hot_water_boiler1', 'objects/hot_water_boiler1.png');
    this.load.image('soap_dispenser1', 'objects/soap_dispenser1.png');
    this.load.image('notice_board1', 'objects/notice_board1.png');
    this.load.image('dirty_mugs1', 'objects/dirty_mugs1.png');
    this.load.image('yellow_bin1', 'objects/yellow_bin1.png');
    this.load.image('notes6', 'objects/notes6.png');
    this.load.image('directory_sign1', 'objects/directory_sign1.png');
    this.load.image('whiteboard1', 'objects/whiteboard1.png');
    this.load.image('whiteboard2', 'objects/whiteboard2.png');
    this.load.image('key_cabinet1', 'objects/key_cabinet1.png');
    this.load.image('plaque1', 'objects/plaque1.png');
    this.load.image('empty_spot1', 'objects/empty_spot1.png'); // transparent marker: a tap target over scenery drawn into the room art
    this.load.image('power_panel1', 'objects/power_panel1.png');
    this.load.image('health_poster1', 'objects/health_poster1.png');
    this.load.image('health_poster2', 'objects/health_poster2.png');
    this.load.image('health_poster3', 'objects/health_poster3.png');
    this.load.image('health_poster4', 'objects/health_poster4.png');
    this.load.image('health_poster5', 'objects/health_poster5.png');
    this.load.image('health_poster6', 'objects/health_poster6.png');
    this.load.image('leaflet_holder1', 'objects/leaflet_holder1.png');
    this.load.image('magazine_rack1', 'objects/magazine_rack1.png');
    this.load.image('magazine_rack2', 'objects/magazine_rack2.png');
    this.load.image('toy_box1', 'objects/toy_box1.png');
    this.load.image('wall_clock1', 'objects/wall_clock1.png');
    this.load.image('server_rack1', 'objects/server_rack1.png');
    this.load.image('server_rack2', 'objects/server_rack2.png');
    this.load.image('ups_cabinet1', 'objects/ups_cabinet1.png');
    this.load.image('aircon_unit1', 'objects/aircon_unit1.png');
    this.load.image('staff_lockers1', 'objects/staff_lockers1.png');
    this.load.image('clinical_sink1', 'objects/clinical_sink1.png');
    this.load.image('sideboard1', 'objects/sideboard1.png');
    this.load.image('bedhead_panel1', 'objects/bedhead_panel1.png');
    this.load.image('bedhead_panel2', 'objects/bedhead_panel2.png');
    this.load.image('ppe_dispenser1', 'objects/ppe_dispenser1.png');
    this.load.image('fire_action_notice1', 'objects/fire_action_notice1.png');
    this.load.image('comms_cabinet1', 'objects/comms_cabinet1.png');
    this.load.image('no_smoking_sign1', 'objects/no_smoking_sign1.png');
    this.load.image('bedhead_unit1', 'objects/bedhead_unit1.png');
    this.load.image('cylinder_rack1', 'objects/cylinder_rack1.png');
    this.load.image('suppression_cylinders1', 'objects/suppression_cylinders1.png');
    this.load.image('cleaning_trolley1', 'objects/cleaning_trolley1.png');
    this.load.image('suppression_panel1', 'objects/suppression_panel1.png');
    this.load.image('aed_cabinet1', 'objects/aed_cabinet1.png');
    this.load.image('cctv_camera1', 'objects/cctv_camera1.png');
    this.load.image('nurse_call_display1', 'objects/nurse_call_display1.png');
    this.load.image('filing_cabinet_steel1', 'objects/filing_cabinet_steel1.png');
    this.load.image('binder_shelves1', 'objects/binder_shelves1.png');
    this.load.spritesheet('lw_deed_boxes', 'objects/lw_deed_boxes.png', { frameWidth: 38, frameHeight: 61 }); // lab_physical_pentest P4: bespoke japanned deed-box prop (38x61), so the deed-box scope entity reads as a distinct vault bank rather than a twin of the grey ledger shelves beside it. Single-frame NPC sprite sheet (createNPCSprite needs a spritesheet/atlas).
    this.load.image('kvm_cart1', 'objects/kvm_cart1.png');
    this.load.image('checkin_kiosk1', 'objects/checkin_kiosk1.png');
    this.load.image('drinks_vending1', 'objects/drinks_vending1.png');
    this.load.image('cctv_monitors1', 'objects/cctv_monitors1.png');
    this.load.image('info_screen1', 'objects/info_screen1.png');
    this.load.image('handwash_poster1', 'objects/handwash_poster1.png');
    this.load.image('photocopier1', 'objects/photocopier1.png');
    this.load.image('coat_stand1', 'objects/coat_stand1.png');
    this.load.image('dishwasher1', 'objects/dishwasher1.png');
    this.load.image('shredder1', 'objects/shredder1.png');
    this.load.image('filing_cabinet_locked1', 'objects/filing_cabinet_locked1.png');
    this.load.image('hospital_chair_north2', 'objects/hospital_chair_north2.png');
    this.load.image('pigeonholes1', 'objects/pigeonholes1.png');
    this.load.image('network_rack1', 'objects/network_rack1.png');
    this.load.image('storage_array1', 'objects/storage_array1.png');
    this.load.image('tape_library1', 'objects/tape_library1.png');
    this.load.image('patient_hoist1', 'objects/patient_hoist1.png');
    this.load.image('drug_trolley1', 'objects/drug_trolley1.png');
    this.load.image('bedside_cabinet_slim1', 'objects/bedside_cabinet_slim1.png');
    this.load.image('security_monitor1', 'objects/security_monitor1.png');
    this.load.image('cable_tray1', 'objects/cable_tray1.png');
    this.load.image('year_planner1', 'objects/year_planner1.png');
    this.load.image('conference_screen1', 'objects/conference_screen1.png');
    this.load.image('flip_chart1', 'objects/flip_chart1.png');
    this.load.image('supply_boxes1', 'objects/supply_boxes1.png');
    this.load.image('wall_rail1', 'objects/wall_rail1.png');
    this.load.image('it_workbench1', 'objects/it_workbench1.png');
    this.load.image('exec_desk1', 'objects/exec_desk1.png');
    this.load.image('radio_charger1', 'objects/radio_charger1.png');
    this.load.image('window_blinds1', 'objects/window_blinds1.png');
    this.load.image('cctv_monitors2', 'objects/cctv_monitors2.png');
    this.load.image('wall_rail2', 'objects/wall_rail2.png');
    this.load.image('checkin_kiosk_locked1', 'objects/checkin_kiosk_locked1.png');
    this.load.image('uni_crest_sign1', 'objects/uni_crest_sign1.png');
    this.load.image('projector_screen1', 'objects/projector_screen1.png');
    this.load.image('drop_box1', 'objects/drop_box1.png');
    this.load.image('uni_directory1', 'objects/uni_directory1.png');
    this.load.image('uni_doorcard1', 'objects/uni_doorcard1.png');
    this.load.image('uni_sign_library1', 'objects/uni_sign_library1.png');
    this.load.image('uni_sign_special1', 'objects/uni_sign_special1.png');
    this.load.image('uni_timetable1', 'objects/uni_timetable1.png');
    this.load.image('uni_poster1', 'objects/uni_poster1.png');
    this.load.image('uni_poster2', 'objects/uni_poster2.png');
    this.load.image('uni_poster3', 'objects/uni_poster3.png');
    this.load.image('uni_poster4', 'objects/uni_poster4.png');
    this.load.image('uni_poster6', 'objects/uni_poster6.png');
    this.load.image('uni_poster7', 'objects/uni_poster7.png');
    this.load.image('cryptosecure_banner1', 'objects/cryptosecure_banner1.png');
    this.load.image('student_lockers1', 'objects/student_lockers1.png');
    this.load.image('student_locker1', 'objects/student_locker1.png');
    this.load.image('lecture_ledge1', 'objects/lecture_ledge1.png');
    this.load.image('lecture_ledge2', 'objects/lecture_ledge2.png');
    this.load.image('alarm_panel2', 'objects/alarm_panel2.png');
    this.load.image('alarm_panel2_off', 'objects/alarm_panel2_off.png');
    // Lodge favours (Wrona): the sea steps door's storm bar, in its brackets and leaning on the wall
    this.load.image('lodge_storm_bar_shut', 'objects/lodge_storm_bar_shut.png');
    this.load.image('lodge_storm_bar_open', 'objects/lodge_storm_bar_open.png');
    this.load.image('pegboard_tools1', 'objects/pegboard_tools1.png');
    this.load.image('lectern1', 'objects/lectern1.png');
    this.load.image('book_trolley1', 'objects/book_trolley1.png');
    this.load.image('scope_cart1', 'objects/scope_cart1.png');
    this.load.image('lecture_seat_row1', 'objects/lecture_seat_row1.png');
    this.load.image('component_drawers1', 'objects/component_drawers1.png');
    this.load.image('robot_arm1', 'objects/robot_arm1.png');
    this.load.image('beanbag1', 'objects/beanbag1.png');
    this.load.image('stanchions1', 'objects/stanchions1.png');
    this.load.image('bankers_lamp1', 'objects/bankers_lamp1.png');
    this.load.image('pi_cluster1', 'objects/pi_cluster1.png');
    this.load.image('journal_stack1', 'objects/journal_stack1.png');
    this.load.image('soldering_iron1', 'objects/soldering_iron1.png');
    this.load.image('beanbag_orange1', 'objects/beanbag_orange1.png');
    this.load.image('beanbag_teal1', 'objects/beanbag_teal1.png');
    this.load.image('beanbag_teal_mirrored1', 'objects/beanbag_teal_mirrored1.png');
    this.load.image('uni_sign_staff1', 'objects/uni_sign_staff1.png');
    this.load.image('uni_tv1', 'objects/uni_tv1.png');
    this.load.image('uni_certificate1', 'objects/uni_certificate1.png');
    this.load.image('uni_portrait1', 'objects/uni_portrait1.png');
    this.load.image('uni_bunting1', 'objects/uni_bunting1.png');
    this.load.image('uni_bunting2', 'objects/uni_bunting2.png');
    this.load.image('smartscreen2', 'objects/smartscreen2.png');
    this.load.image('uni_fountain1', 'objects/uni_fountain1.png');
    this.load.image('uni_radiator1', 'objects/uni_radiator1.png');
    this.load.image('uni_firedoor_sign1', 'objects/uni_firedoor_sign1.png');
    this.load.image('uni_dartboard1', 'objects/uni_dartboard1.png');
    this.load.image('uni_sign_returns1', 'objects/uni_sign_returns1.png');
    this.load.image('uni_sign_study1', 'objects/uni_sign_study1.png');
    this.load.image('uni_banner_soc1', 'objects/uni_banner_soc1.png');
    this.load.image('study_carrels1', 'objects/study_carrels1.png');
    this.load.image('periodicals_rack1', 'objects/periodicals_rack1.png');
    this.load.image('balloons1', 'objects/balloons1.png');
    this.load.image('freshers_stall2', 'objects/freshers_stall2.png');
    this.load.image('display_case3', 'objects/display_case3.png');
    this.load.image('plan_chest2', 'objects/plan_chest2.png');
    this.load.image('printer_3d2', 'objects/printer_3d2.png');
    this.load.image('foosball_table2', 'objects/foosball_table2.png');
    this.load.image('laser_cutter2', 'objects/laser_cutter2.png');
    this.load.image('it_workbench2', 'objects/it_workbench2.png');
    this.load.image('electronics_bench2', 'objects/electronics_bench2.png');
    this.load.image('cnc_mill2', 'objects/cnc_mill2.png');
    this.load.image('uni_sofa2', 'objects/uni_sofa2.png');
    this.load.image('uni_poster8', 'objects/uni_poster8.png');
    this.load.image('pc_ransomware', 'objects/pc_ransomware.png');
    // The navy desktop PC and its locked screen (systems/screen-states.js shows `<key>_locked`
    // while the owner is away with the screen locked). The key `pc` is pc1.png, different art.
    this.load.image('pc_desktop', 'objects/pc_desktop.png');
    this.load.image('pc_desktop_locked', 'objects/pc_desktop_locked.png');
    this.load.image('pc5_ransomware', 'objects/pc5_ransomware.png');
    this.load.image('kvm_cart_ransomware', 'objects/kvm_cart_ransomware.png');
    this.load.image('checkin_kiosk_ransomware', 'objects/checkin_kiosk_ransomware.png');
    this.load.image('display_table1', 'objects/display_table1.png');
    this.load.image('whitehat_sign1', 'objects/whitehat_sign1.png');
    this.load.image('victoria_portrait1', 'objects/victoria_portrait1.png');
    this.load.image('market_board1', 'objects/market_board1.png');
    this.load.image('threat_map1', 'objects/threat_map1.png');
    this.load.image('leather_sofa1', 'objects/leather_sofa1.png');
    this.load.image('glass_coffee_table1', 'objects/glass_coffee_table1.png');
    this.load.image('trophy_cabinet1', 'objects/trophy_cabinet1.png');
    this.load.image('drinks_cabinet1', 'objects/drinks_cabinet1.png');
    this.load.image('exec_desk_mahogany1', 'objects/exec_desk_mahogany1.png');
    this.load.image('marble_desk1', 'objects/marble_desk1.png');
    this.load.image('fig_plant1', 'objects/fig_plant1.png');
    this.load.image('leather_chair1', 'objects/leather_chair1.png');
    this.load.image('exec_laptop1', 'objects/exec_laptop1.png');
    this.load.image('exec_desk_drawer1', 'objects/exec_desk_drawer1.png');
    this.load.image('camp_bed1', 'objects/camp_bed1.png');
    this.load.image('zds_conference_table1', 'objects/zds_conference_table1.png');
    this.load.image('magazine_cover1', 'objects/magazine_cover1.png');
    this.load.image('reception_counter1', 'objects/reception_counter1.png');
    this.load.image('club_chair_e1', 'objects/club_chair_e1.png');
    this.load.image('club_chair_w1', 'objects/club_chair_w1.png');
    this.load.image('credenza1', 'objects/credenza1.png');
    this.load.image('floor_globe1', 'objects/floor_globe1.png');
    this.load.image('exec_chair_black1', 'objects/exec_chair_black1.png');
    this.load.image('planter_fig1', 'objects/planter_fig1.png');
    this.load.image('brochure_rack1', 'objects/brochure_rack1.png');
    this.load.image('pizza_boxes1', 'objects/pizza_boxes1.png');
    this.load.image('energy_cans1', 'objects/energy_cans1.png');
    this.load.image('mini_fridge1', 'objects/mini_fridge1.png');
    this.load.image('wilted_plant1', 'objects/wilted_plant1.png');
    this.load.image('coffee_cups1', 'objects/coffee_cups1.png');
    // Eldritch Hacker favour rewards and keepsakes
    this.load.image('biscuit_tin1', 'objects/biscuit_tin1.png');
    this.load.image('coffee_thermos1', 'objects/coffee_thermos1.png');
    this.load.image('mythos_token1', 'objects/mythos_token1.png');
    this.load.image('supper_plate1', 'objects/supper_plate1.png');
    this.load.image('eh_relic_armring', 'objects/eh_relic_armring.png');
    this.load.image('eh_relic_armring_close', 'objects/eh_relic_armring_close.png');
    this.load.image('eh_relic_stone', 'objects/eh_relic_stone.png');
    this.load.image('eh_relic_stone_close', 'objects/eh_relic_stone_close.png');
    this.load.image('eh_relic_cthulhu', 'objects/eh_relic_cthulhu.png');
    this.load.image('eh_relic_cthulhu_close', 'objects/eh_relic_cthulhu_close.png');
    this.load.image('eh_ship_sea_boots_close', 'objects/eh_ship_sea_boots_close.png');
    this.load.image('eh_captain_asleep1', 'objects/eh_captain_asleep1.png');
    this.load.image('cable_tangle1', 'objects/cable_tangle1.png');
    this.load.image('book_pile1', 'objects/book_pile1.png');
    this.load.image('zds_desk1', 'objects/zds_desk1.png');
    this.load.image('zds_desk3', 'objects/zds_desk3.png');
    this.load.image('private_sign1', 'objects/private_sign1.png');
    this.load.image('restricted_sign1', 'objects/restricted_sign1.png');
    this.load.image('exec_chair_back1', 'objects/exec_chair_back1.png');
    this.load.image('usb_bowl1', 'objects/usb_bowl1.png');
    this.load.image('bar_cart1', 'objects/bar_cart1.png');
    this.load.image('aes_esd_station1', 'objects/aes_esd_station1.png');
    this.load.image('aes_esd_button2', 'objects/aes_esd_button2.png');
    this.load.image('aes_dial_thermometer1', 'objects/aes_dial_thermometer1.png');
    this.load.image('aes_h2_detector1', 'objects/aes_h2_detector1.png');
    this.load.image('aes_vent_fan1', 'objects/aes_vent_fan1.png');
    this.load.image('aes_ppe_rack1', 'objects/aes_ppe_rack1.png');
    this.load.image('aes_status_display1', 'objects/aes_status_display1.png');
    this.load.image('aes_first_aid1', 'objects/aes_first_aid1.png');
    this.load.image('aes_emergency_phone1', 'objects/aes_emergency_phone1.png');
    this.load.image('aes_breaker_panel1', 'objects/aes_breaker_panel1.png');
    this.load.image('aes_pegboard1', 'objects/aes_pegboard1.png');
    this.load.image('aes_cctv1', 'objects/aes_cctv1.png');
    this.load.image('aes_lockout_station1', 'objects/aes_lockout_station1.png');
    this.load.image('aes_hose_reel1', 'objects/aes_hose_reel1.png');
    this.load.image('aes_hose_reel2', 'objects/aes_hose_reel2.png');
    this.load.image('aes_radio_charger1', 'objects/aes_radio_charger1.png');
    this.load.image('aes_hv_sign1', 'objects/aes_hv_sign1.png');
    this.load.image('aes_barrier1', 'objects/aes_barrier1.png');
    this.load.image('aes_battery_module1', 'objects/aes_battery_module1.png');
    this.load.image('aes_battery_rack1', 'objects/aes_battery_rack1.png');
    this.load.image('aes_battery_rack2', 'objects/aes_battery_rack2.png');
    this.load.image('aes_beacon1', 'objects/aes_beacon1.png');
    this.load.image('aes_bms_bypass1', 'objects/aes_bms_bypass1.png');
    this.load.image('aes_bms_bypass2', 'objects/aes_bms_bypass2.png');
    this.load.image('aes_bollard1', 'objects/aes_bollard1.png');
    this.load.image('aes_cable_drum1', 'objects/aes_cable_drum1.png');
    this.load.image('aes_chiller1', 'objects/aes_chiller1.png');
    this.load.image('aes_clipboard1', 'objects/aes_clipboard1.png');
    this.load.image('aes_compressor1', 'objects/aes_compressor1.png');
    this.load.image('aes_cones1', 'objects/aes_cones1.png');
    this.load.image('aes_control_panel1', 'objects/aes_control_panel1.png');
    this.load.image('aes_drum1', 'objects/aes_drum1.png');
    this.load.image('aes_gas_cylinders1', 'objects/aes_gas_cylinders1.png');
    this.load.image('aes_generator1', 'objects/aes_generator1.png');
    this.load.image('aes_generator2', 'objects/aes_generator2.png');
    this.load.image('aes_inverter1', 'objects/aes_inverter1.png');
    this.load.image('aes_inverter2', 'objects/aes_inverter2.png');
    this.load.image('aes_junction_box1', 'objects/aes_junction_box1.png');
    this.load.image('aes_microwave1', 'objects/aes_microwave1.png');
    this.load.image('aes_pallet1', 'objects/aes_pallet1.png');
    this.load.image('aes_pallet_truck1', 'objects/aes_pallet_truck1.png');
    this.load.image('aes_suppression1', 'objects/aes_suppression1.png');
    this.load.image('aes_switchgear1', 'objects/aes_switchgear1.png');
    this.load.image('aes_switchgear2', 'objects/aes_switchgear2.png');
    this.load.image('aes_toolbox1', 'objects/aes_toolbox1.png');
    this.load.image('aes_tool_trolley1', 'objects/aes_tool_trolley1.png');
    this.load.image('aes_transformer1', 'objects/aes_transformer1.png');
    this.load.image('aes_bank_c_sign1', 'objects/aes_bank_c_sign1.png');
    this.load.image('aes_bank_a_sign1', 'objects/aes_bank_a_sign1.png');
    this.load.image('aes_bank_b_sign1', 'objects/aes_bank_b_sign1.png');
    this.load.image('aes_esd_sign1', 'objects/aes_esd_sign1.png');
    this.load.image('aes_inverter_sign1', 'objects/aes_inverter_sign1.png');
    this.load.image('aes_dock_sign1', 'objects/aes_dock_sign1.png');
    this.load.image('aes_ppe_sign1', 'objects/aes_ppe_sign1.png');
    this.load.image('aes_hv_danger1', 'objects/aes_hv_danger1.png');
    this.load.image('aes_process_diagram1', 'objects/aes_process_diagram1.png');
    this.load.image('aes_procedures_sign1', 'objects/aes_procedures_sign1.png');
    this.load.image('aes_round_terminal1', 'objects/aes_round_terminal1.png');
    this.load.image('aes_logo_sign1', 'objects/aes_logo_sign1.png');
    this.load.image('aes_roller_shutter1', 'objects/aes_roller_shutter1.png');
    this.load.image('aes_spill_kit1', 'objects/aes_spill_kit1.png');
    this.load.image('aes_spill_cabinet1', 'objects/aes_spill_cabinet1.png');
    this.load.image('aes_ladder1', 'objects/aes_ladder1.png');
    this.load.image('aes_combiner1', 'objects/aes_combiner1.png');
    this.load.image('aes_combiner2', 'objects/aes_combiner2.png');
    this.load.image('aes_floor_tray1', 'objects/aes_floor_tray1.png');
    this.load.image('aes_air_mover1', 'objects/aes_air_mover1.png');
    this.load.image('aes_condenser1', 'objects/aes_condenser1.png');
    this.load.image('aes_bms_tower1', 'objects/aes_bms_tower1.png');
    this.load.image('aes_ppe_cabinet1', 'objects/aes_ppe_cabinet1.png');
    this.load.image('aes_cabinet_dark1', 'objects/aes_cabinet_dark1.png');
    this.load.image('aes_floor_grate1', 'objects/aes_floor_grate1.png');
    this.load.image('aes_trestle1', 'objects/aes_trestle1.png');
    this.load.image('aes_trestle2', 'objects/aes_trestle2.png');
    this.load.image('aes_ups1', 'objects/aes_ups1.png');
    this.load.image('aes_lockers_grey1', 'objects/aes_lockers_grey1.png');
    this.load.image('aes_shelving1', 'objects/aes_shelving1.png');
    this.load.image('aes_pcs_cabinet1', 'objects/aes_pcs_cabinet1.png');
    this.load.image('aes_elec_cabinet1', 'objects/aes_elec_cabinet1.png');
    this.load.image('aes_console1', 'objects/aes_console1.png');
    this.load.image('aes_skip1', 'objects/aes_skip1.png');
    this.load.image('aes_tool_chest1', 'objects/aes_tool_chest1.png');
    this.load.image('aes_gas_detector2', 'objects/aes_gas_detector2.png');
    this.load.image('aes_hivis_hook1', 'objects/aes_hivis_hook1.png');
    this.load.image('aes_shutter_ctrl1', 'objects/aes_shutter_ctrl1.png');
    this.load.image('aes_bypass_module1', 'objects/aes_bypass_module1.png');
    this.load.image('aes_mimic_board1', 'objects/aes_mimic_board1.png');
    this.load.image('aes_speed_gate1', 'objects/aes_speed_gate1.png');
    this.load.image('aes_security_desk1', 'objects/aes_security_desk1.png');
    this.load.image('aes_dvr1', 'objects/aes_dvr1.png');
    this.load.image('aes_office_chair1', 'objects/aes_office_chair1.png');
    this.load.image('hce_logo_sign1', 'objects/hce_logo_sign1.png');
    this.load.image('hce_logo_small1', 'objects/hce_logo_small1.png');
    this.load.image('hce_ticker1', 'objects/hce_ticker1.png');
    this.load.image('hce_world_clocks1', 'objects/hce_world_clocks1.png');
    this.load.image('hce_chart_screen1', 'objects/hce_chart_screen1.png');
    this.load.image('hce_chart_screen2', 'objects/hce_chart_screen2.png');
    this.load.image('hce_chart_screen3', 'objects/hce_chart_screen3.png');
    this.load.image('hce_mining_rig1', 'objects/hce_mining_rig1.png');
    this.load.image('hce_mining_rig2', 'objects/hce_mining_rig2.png');
    this.load.image('hce_cage_panel1', 'objects/hce_cage_panel1.png');
    this.load.image('hce_cage_door1', 'objects/hce_cage_door1.png');
    this.load.image('hce_console_table1', 'objects/hce_console_table1.png');
    this.load.image('hce_bench1', 'objects/hce_bench1.png');
    this.load.image('hce_crypto_atm1', 'objects/hce_crypto_atm1.png');
    this.load.image('hce_node_shelf1', 'objects/hce_node_shelf1.png');
    this.load.image('hce_wallet_cabinet1', 'objects/hce_wallet_cabinet1.png');
    this.load.image('hce_price_board1', 'objects/hce_price_board1.png');
    this.load.image('hce_trading_station1', 'objects/hce_trading_station1.png');
    this.load.image('hce_comms_cabinet1', 'objects/hce_comms_cabinet1.png');
    this.load.image('hce_kiosk1', 'objects/hce_kiosk1.png');
    this.load.image('hce_hsm1', 'objects/hce_hsm1.png');
    this.load.image('hce_hsm2', 'objects/hce_hsm2.png');
    this.load.image('hce_coin_sculpture1', 'objects/hce_coin_sculpture1.png');
    this.load.image('hce_coin_pedestal1', 'objects/hce_coin_pedestal1.png');
    this.load.image('hce_display_case1', 'objects/hce_display_case1.png');
    this.load.image('hce_reception_desk1', 'objects/hce_reception_desk1.png');
    this.load.image('hce_press_clipping1', 'objects/hce_press_clipping1.png');
    this.load.image('hce_whiteboard_maths1', 'objects/hce_whiteboard_maths1.png');
    this.load.image('hce_whiteboard_graph1', 'objects/hce_whiteboard_graph1.png');
    this.load.image('hce_whitepaper_frame1', 'objects/hce_whitepaper_frame1.png');
    this.load.image('hce_custody_sign1', 'objects/hce_custody_sign1.png');
    this.load.image('hce_exec_sign1', 'objects/hce_exec_sign1.png');
    this.load.image('hce_staff_sign1', 'objects/hce_staff_sign1.png');
    this.load.image('hce_server_sign1', 'objects/hce_server_sign1.png');
    this.load.image('hce_lab_sign1', 'objects/hce_lab_sign1.png');
    this.load.image('hce_block_screen1', 'objects/hce_block_screen1.png');
    this.load.image('hce_phd_frame1', 'objects/hce_phd_frame1.png');
    this.load.image('hce_sconce1', 'objects/hce_sconce1.png');
    this.load.image('hce_art_canvas1', 'objects/hce_art_canvas1.png');
    this.load.image('qdc_cryostat1', 'objects/qdc_cryostat1.png');
    this.load.image('qdc_dewar1', 'objects/qdc_dewar1.png');
    this.load.image('qdc_key_lockers1', 'objects/qdc_key_lockers1.png');
    this.load.image('qdc_key_cabinet1', 'objects/qdc_key_cabinet1.png');
    this.load.image('qdc_fume_hood1', 'objects/qdc_fume_hood1.png');
    this.load.image('qdc_glovebox1', 'objects/qdc_glovebox1.png');
    this.load.image('qdc_optical_bench1', 'objects/qdc_optical_bench1.png');
    this.load.image('qdc_kitchenette1', 'objects/qdc_kitchenette1.png');
    this.load.image('qdc_espresso1', 'objects/qdc_espresso1.png');
    this.load.image('qdc_fridge1', 'objects/qdc_fridge1.png');
    this.load.image('qdc_recycling_bins1', 'objects/qdc_recycling_bins1.png');
    this.load.image('qdc_instrument_rack1', 'objects/qdc_instrument_rack1.png');
    this.load.image('qdc_rack_black1', 'objects/qdc_rack_black1.png');
    this.load.image('qdc_collection_tin1', 'objects/qdc_collection_tin1.png');
    this.load.image('qdc_logo_sign1', 'objects/qdc_logo_sign1.png');
    this.load.image('qdc_logo_small1', 'objects/qdc_logo_small1.png');
    this.load.image('qdc_lab_sign1', 'objects/qdc_lab_sign1.png');
    this.load.image('qdc_server_sign1', 'objects/qdc_server_sign1.png');
    this.load.image('qdc_vault_sign1', 'objects/qdc_vault_sign1.png');
    this.load.image('qdc_security_sign1', 'objects/qdc_security_sign1.png');
    this.load.image('qdc_it_sign1', 'objects/qdc_it_sign1.png');
    this.load.image('qdc_lab_rules1', 'objects/qdc_lab_rules1.png');
    this.load.image('qdc_badge_hook1', 'objects/qdc_badge_hook1.png');
    this.load.image('qdc_laser_warning1', 'objects/qdc_laser_warning1.png');
    this.load.image('qdc_whiteboard_lattice1', 'objects/qdc_whiteboard_lattice1.png');
    this.load.image('qdc_whiteboard_net1', 'objects/qdc_whiteboard_net1.png');
    this.load.image('qdc_suspects_board1', 'objects/qdc_suspects_board1.png');
    this.load.image('qdc_dispatch_screen1', 'objects/qdc_dispatch_screen1.png');
    this.load.image('qdc_kid_drawing1', 'objects/qdc_kid_drawing1.png');
    this.load.image('qdc_poster_secure1', 'objects/qdc_poster_secure1.png');
    this.load.image('qdc_poster_ready1', 'objects/qdc_poster_ready1.png');
    this.load.image('qdc_poster_team1', 'objects/qdc_poster_team1.png');
    this.load.image('qdc_it_notice1', 'objects/qdc_it_notice1.png');
    this.load.image('qdc_whiteboard_keys1', 'objects/qdc_whiteboard_keys1.png');
    this.load.image('qdc_two_person_sign1', 'objects/qdc_two_person_sign1.png');
    this.load.image('qdc_kitchenette2', 'objects/qdc_kitchenette2.png');
    this.load.image('qdc_cctv_desk1', 'objects/qdc_cctv_desk1.png');
    this.load.image('qdc_eyewash1', 'objects/qdc_eyewash1.png');
    this.load.image('qdc_lab_desk1', 'objects/qdc_lab_desk1.png');
    this.load.image('qdc_filing_steel1', 'objects/qdc_filing_steel1.png');
    this.load.image('filing_cabinet_locked2', 'objects/filing_cabinet_locked2.png');
    this.load.image('qdc_hsm1', 'objects/qdc_hsm1.png');
    this.load.image('pnw_logo_sign1', 'objects/pnw_logo_sign1.png');
    this.load.image('pnw_evac_board1', 'objects/pnw_evac_board1.png');
    this.load.image('pnw_nerc_notice1', 'objects/pnw_nerc_notice1.png');
    this.load.image('pnw_muster_sign1', 'objects/pnw_muster_sign1.png');
    this.load.image('pnw_video_wall1', 'objects/pnw_video_wall1.png');
    this.load.image('pnw_substation_map1', 'objects/pnw_substation_map1.png');
    this.load.image('pnw_countdown1', 'objects/pnw_countdown1.png');
    this.load.image('pnw_mimic1', 'objects/pnw_mimic1.png');
    this.load.image('notes_plantlog1', 'objects/notes_plantlog1.png');
    this.load.image('pnw_genplate_one1', 'objects/pnw_genplate_one1.png');
    this.load.image('pnw_genplate_two1', 'objects/pnw_genplate_two1.png');
    this.load.image('pnw_genplate_three1', 'objects/pnw_genplate_three1.png');
    this.load.image('pnw_ear_sign1', 'objects/pnw_ear_sign1.png');
    this.load.image('pnw_cable_ladder1', 'objects/pnw_cable_ladder1.png');
    this.load.image('pnw_splice1', 'objects/pnw_splice1.png');
    this.load.image('pnw_ops_sign1', 'objects/pnw_ops_sign1.png');
    this.load.image('pnw_server_sign1', 'objects/pnw_server_sign1.png');
    this.load.image('pnw_scada_sign1', 'objects/pnw_scada_sign1.png');
    this.load.image('pnw_genhall_sign1', 'objects/pnw_genhall_sign1.png');
    this.load.image('pnw_vault_sign1', 'objects/pnw_vault_sign1.png');
    this.load.image('pnw_security_sign1', 'objects/pnw_security_sign1.png');
    this.load.image('pnw_hose_reel1', 'objects/pnw_hose_reel1.png');
    this.load.image('pnw_genset1', 'objects/pnw_genset1.png');
    this.load.image('pnw_ats1', 'objects/pnw_ats1.png');
    this.load.image('pnw_switch_cabinet1', 'objects/pnw_switch_cabinet1.png');
    this.load.image('pnw_genset_panel1', 'objects/pnw_genset_panel1.png');
    this.load.image('pnw_engine_cabinet1', 'objects/pnw_engine_cabinet1.png');
    this.load.image('pnw_day_tank1', 'objects/pnw_day_tank1.png');
    this.load.image('pnw_console1', 'objects/pnw_console1.png');
    this.load.image('pnw_console2', 'objects/pnw_console2.png');
    this.load.image('pnw_console_pos1', 'objects/pnw_console_pos1.png');
    this.load.image('pnw_xray1', 'objects/pnw_xray1.png');
    this.load.image('pnw_arch1', 'objects/pnw_arch1.png');
    this.load.image('pnw_batteries1', 'objects/pnw_batteries1.png');
    this.load.image('pnw_cable_trolley1', 'objects/pnw_cable_trolley1.png');
    this.load.image('pnw_transformer1', 'objects/pnw_transformer1.png');
    this.load.image('pnw_junction_box1', 'objects/pnw_junction_box1.png');
    this.load.image('notes_ledger1', 'objects/notes_ledger1.png');
    this.load.image('notes_clip1', 'objects/notes_clip1.png');
    this.load.image('pnw_backup_tag1', 'objects/pnw_backup_tag1.png');
    this.load.image('pnw_portable_printer1', 'objects/pnw_portable_printer1.png');
    this.load.image('pnw_master_desk1', 'objects/pnw_master_desk1.png');
    this.load.image('pnw_badge_printer1', 'objects/pnw_badge_printer1.png');
    this.load.image('pnw_ats_cover1', 'objects/pnw_ats_cover1.png');
    this.load.image('notes_tucked1', 'objects/notes_tucked1.png');
    this.load.image('pnw_backup_server1', 'objects/pnw_backup_server1.png');
    this.load.image('pnw_office_chair_m1', 'objects/pnw_office_chair_m1.png');
    this.load.image('pnw_desk_return1', 'objects/pnw_desk_return1.png');
    this.load.image('hq_logo_sign1', 'objects/hq_logo_sign1.png');
    this.load.image('hq_logo_small1', 'objects/hq_logo_small1.png');
    this.load.image('hq_memorial1', 'objects/hq_memorial1.png');
    this.load.image('hq_alert_screen1', 'objects/hq_alert_screen1.png');
    this.load.image('hq_ops_board1', 'objects/hq_ops_board1.png');
    this.load.image('hq_tactical_board1', 'objects/hq_tactical_board1.png');
    this.load.image('hq_evidence_wall1', 'objects/hq_evidence_wall1.png');
    this.load.image('hq_disposition1', 'objects/hq_disposition1.png');
    this.load.image('hq_one_way_mirror1', 'objects/hq_one_way_mirror1.png');
    this.load.image('hq_recording1', 'objects/hq_recording1.png');
    this.load.image('hq_badge_reader1', 'objects/hq_badge_reader1.png');
    this.load.image('hq_poster_postit1', 'objects/hq_poster_postit1.png');
    this.load.image('hq_poster_ears1', 'objects/hq_poster_ears1.png');
    this.load.image('hq_poster_red1', 'objects/hq_poster_red1.png');
    this.load.image('hq_cipher_board1', 'objects/hq_cipher_board1.png');
    this.load.image('hq_ops_sign1', 'objects/hq_ops_sign1.png');
    this.load.image('hq_intel_sign1', 'objects/hq_intel_sign1.png');
    this.load.image('hq_crypto_sign1', 'objects/hq_crypto_sign1.png');
    this.load.image('hq_server_sign1', 'objects/hq_server_sign1.png');
    this.load.image('hq_break_sign1', 'objects/hq_break_sign1.png');
    this.load.image('hq_director_sign1', 'objects/hq_director_sign1.png');
    this.load.image('hq_archive_sign1', 'objects/hq_archive_sign1.png');
    this.load.image('hq_interview_sign1', 'objects/hq_interview_sign1.png');
    this.load.image('hq_flowers1', 'objects/hq_flowers1.png');
    this.load.image('hq_locker_a1', 'objects/hq_locker_a1.png');
    this.load.image('hq_locker_b1', 'objects/hq_locker_b1.png');
    this.load.image('hq_locker_c1', 'objects/hq_locker_c1.png');
    this.load.image('hq_badge_printer1', 'objects/hq_badge_printer1.png');
    this.load.image('hq_confidential_bin1', 'objects/hq_confidential_bin1.png');
    this.load.image('notes_postit1', 'objects/notes_postit1.png');
    this.load.image('notes_legalpad1', 'objects/notes_legalpad1.png');
    this.load.image('hq_interview_table1', 'objects/hq_interview_table1.png');
    this.load.image('hq_xray1', 'objects/hq_xray1.png');
    this.load.image('hq_enigma1', 'objects/hq_enigma1.png');
    this.load.image('hq_mobile_stack1', 'objects/hq_mobile_stack1.png');
    this.load.image('hq_archive_shelf1', 'objects/hq_archive_shelf1.png');
    this.load.image('hq_security_container1', 'objects/hq_security_container1.png');
    this.load.image('hq_green_safe1', 'objects/hq_green_safe1.png');
    this.load.image('hq_camera_tripod1', 'objects/hq_camera_tripod1.png');
    this.load.image('hq_detector_arch1', 'objects/hq_detector_arch1.png');
    this.load.image('hq_console1', 'objects/hq_console1.png');
    this.load.image('hq_rack1', 'objects/hq_rack1.png');
    this.load.image('hq_desk_safe1', 'objects/hq_desk_safe1.png');
    this.load.image('notes_notebook1', 'objects/notes_notebook1.png');
    this.load.image('hq_recorder1', 'objects/hq_recorder1.png');
    this.load.image('qdc_safety_shower1', 'objects/qdc_safety_shower1.png');
    this.load.image('qdc_first_aid_cabinet1', 'objects/qdc_first_aid_cabinet1.png');
    this.load.image('pnw_console2_p1', 'objects/pnw_console2_p1.png');
    this.load.image('pnw_console1_p2', 'objects/pnw_console1_p2.png');
    this.load.image('pnw_console1_p4', 'objects/pnw_console1_p4.png');
    this.load.image('pnw_console2_p5', 'objects/pnw_console2_p5.png');
    this.load.image('pnw_console1_p6', 'objects/pnw_console1_p6.png');
    this.load.image('m09_logo_sign1', 'objects/m09_logo_sign1.png');
    this.load.image('m09_sign_reading1', 'objects/m09_sign_reading1.png');
    this.load.image('m09_sign_restricted1', 'objects/m09_sign_restricted1.png');
    this.load.image('m09_sign_staff1', 'objects/m09_sign_staff1.png');
    this.load.image('m09_sign_tape1', 'objects/m09_sign_tape1.png');
    this.load.image('m09_sign_salvage1', 'objects/m09_sign_salvage1.png');
    this.load.image('m09_sign_bay2', 'objects/m09_sign_bay2.png');
    this.load.image('m09_sign_director1', 'objects/m09_sign_director1.png');
    this.load.image('m09_sign_series_r1', 'objects/m09_sign_series_r1.png');
    this.load.image('m09_sign_stacks1', 'objects/m09_sign_stacks1.png');
    this.load.image('m09_sign_returns1', 'objects/m09_sign_returns1.png');
    this.load.image('m09_shelf_legend1', 'objects/m09_shelf_legend1.png');
    this.load.image('m09_keypad1', 'objects/m09_keypad1.png');
    this.load.image('m09_door_controller1', 'objects/m09_door_controller1.png');
    this.load.image('m09_bay_plate10', 'objects/m09_bay_plate10.png');
    this.load.image('m09_bay_plate11', 'objects/m09_bay_plate11.png');
    this.load.image('m09_bay_plate12', 'objects/m09_bay_plate12.png');
    this.load.image('m09_bay_label1', 'objects/m09_bay_label1.png');
    this.load.image('m09_rubber_stamp1', 'objects/m09_rubber_stamp1.png');
    this.load.image('m09_hatch_counter1', 'objects/m09_hatch_counter1.png');
    this.load.image('m09_mesh_low1', 'objects/m09_mesh_low1.png');
    this.load.image('m09_crate_alpha1', 'objects/m09_crate_alpha1.png');
    this.load.image('m09_crate_beta1', 'objects/m09_crate_beta1.png');
    this.load.image('m09_box_taped1', 'objects/m09_box_taped1.png');
    this.load.image('m09_box_open1', 'objects/m09_box_open1.png');
    this.load.image('m09_box_empty1', 'objects/m09_box_empty1.png');
    this.load.image('m09_degausser1', 'objects/m09_degausser1.png');
    this.load.image('backup_recovery',         'objects/backup_recovery.png');
    this.load.image('dual_auth',               'objects/dual_auth.png');
    this.load.image('ehr-terminal',            'objects/ehr-terminal.png');
    this.load.image('network-segmentation-map','objects/network-segmentation-map.png');
    this.load.image('command_board',           'objects/command_board.png');
    this.load.image('siem_dashboard',          'objects/siem_dashboard.png');
    this.load.image('vpn_log_terminal',        'objects/vpn_log_terminal.png');
    this.load.image('drug_library_terminal',   'objects/drug_library_terminal.png');
    this.load.image('forensic_data_platform',  'objects/forensic_data_platform.png');
    this.load.image('coverage_decision_form',  'objects/coverage_decision_form.png');
    this.load.image('ncsc_brief',              'objects/ncsc_brief.png');

    
    // Laptops
    this.load.image('laptop7', 'objects/laptop7.png');
    this.load.image('laptop6', 'objects/laptop6.png');
    this.load.image('laptop5', 'objects/laptop5.png');
    this.load.image('laptop4', 'objects/laptop4.png');
    this.load.image('laptop3', 'objects/laptop3.png');
    this.load.image('laptop2', 'objects/laptop2.png');
    this.load.image('laptop1', 'objects/laptop1.png');
    
    // Chalkboards and bookcases
    this.load.image('chalkboard3', 'objects/chalkboard3.png');
    this.load.image('chalkboard2', 'objects/chalkboard2.png');
    this.load.image('chalkboard', 'objects/chalkboard.png');
    this.load.image('bookcase', 'objects/bookcase.png');
    
    // Spooky basement items
    this.load.image('spooky-splatter', 'objects/spooky-splatter.png');
    this.load.image('spooky-candles2', 'objects/spooky-candles2.png');
    this.load.image('spooky-candles', 'objects/spooky-candles.png');
    this.load.image('torch-left', 'objects/torch-left.png');
    this.load.image('torch-right', 'objects/torch-right.png');
    this.load.image('torch-1', 'objects/torch-1.png');
    this.load.image('spooky-candles-eh_lodge_stand', 'objects/spooky-candles-eh_lodge_stand.png');
    this.load.image('spooky-candles-eh_lodge_cluster', 'objects/spooky-candles-eh_lodge_cluster.png');
    this.load.image('eh_lodge_stone_pillar', 'objects/eh_lodge_stone_pillar.png'); // A7
    this.load.image('torch-eh_lodge_wall', 'objects/torch-eh_lodge_wall.png');
    this.load.image('eh_lodge_iron_pole_lantern', 'objects/eh_lodge_iron_pole_lantern.png');
    this.load.image('torch-eh_lodge_wall_short', 'objects/torch-eh_lodge_wall_short.png'); // A3 sea steps: 16x24 torch, flame on the back wall
    this.load.image('eh_lodge_iron_bollard', 'objects/eh_lodge_iron_bollard.png'); // A3 sea steps
    this.load.image('eh_lodge_crate', 'objects/eh_lodge_crate.png'); // A3 sea steps
    this.load.image('eh_lodge_pot_stack', 'objects/eh_lodge_pot_stack.png'); // A3 sea steps
    this.load.image('eh_lodge_rope_coil', 'objects/eh_lodge_rope_coil.png'); // A3 sea steps
    this.load.image('room_eh_lodge_sea_steps', 'tiles/rooms/room_eh_lodge_sea_steps.png'); // A3 sea steps shell sheet (352x320)
    // A4 quay and porch: two shell sheets (quay 672x320, porch 352x320), two tilemaps, six new props
    this.load.image('room_eh_lodge_quay', 'tiles/rooms/room_eh_lodge_quay.png');
    this.load.image('room_eh_lodge_porch', 'tiles/rooms/room_eh_lodge_porch.png');
    this.load.image('room_eh_lodge_terrace', 'tiles/rooms/room_eh_lodge_terrace.png'); // A5 terrace shell sheet (352x320)
    this.load.image('room_eh_lodge_culvert', 'tiles/rooms/room_eh_lodge_culvert.png'); // A5 culvert shell sheet (352x320)
    this.load.image('room_eh_lodge_vestry', 'tiles/rooms/room_eh_lodge_vestry.png'); // A6 vestry shell sheet (352x320)
    this.load.image('room_eh_lodge_library', 'tiles/rooms/room_eh_lodge_library.png'); // A6 library shell sheet (352x320)
    this.load.image('room_eh_lodge_undercroft', 'tiles/rooms/room_eh_lodge_undercroft.png'); // A7 undercroft shell sheet (672x320)
    this.load.image('room_eh_lodge_foyer', 'tiles/rooms/room_eh_lodge_foyer.png'); // A8 foyer shell sheet (352x320)
    this.load.image('room_eh_lodge_hall', 'tiles/rooms/room_eh_lodge_hall.png'); // A8 hall shell sheet (352x320)
    this.load.image('room_eh_lodge_taproom', 'tiles/rooms/room_eh_lodge_taproom.png'); // A9 bar shell sheet (352x320), twin-only type
    this.load.image('room_eh_lodge_office', 'tiles/rooms/room_eh_lodge_office.png'); // A9 office shell sheet (352x320)
    this.load.image('room_eh_lodge_cloakroom', 'tiles/rooms/room_eh_lodge_cloakroom.png'); // A9 cloakroom shell sheet (352x192)
    this.load.image('eh_lodge_serving_counter', 'objects/eh_lodge_serving_counter.png'); // A9
    this.load.image('eh_lodge_back_shelf', 'objects/eh_lodge_back_shelf.png'); // A9
    this.load.image('eh_lodge_spirits_rack', 'objects/eh_lodge_spirits_rack.png'); // A9
    this.load.image('eh_lodge_round_table', 'objects/eh_lodge_round_table.png'); // A9
    this.load.image('eh_lodge_snug_chair_e', 'objects/eh_lodge_snug_chair_e.png'); // A9
    this.load.image('eh_lodge_snug_chair_w', 'objects/eh_lodge_snug_chair_w.png'); // A9
    this.load.image('eh_lodge_dartboard_old', 'objects/eh_lodge_dartboard_old.png'); // A9
    this.load.image('eh_lodge_secretary_desk', 'objects/eh_lodge_secretary_desk.png'); // A9
    this.load.image('eh_lodge_side_table', 'objects/eh_lodge_side_table.png'); // A9
    this.load.image('eh_lodge_filing_cabinet_oak', 'objects/eh_lodge_filing_cabinet_oak.png'); // A9
    this.load.image('eh_lodge_bookcase_low', 'objects/eh_lodge_bookcase_low.png'); // A9
    this.load.image('eh_lodge_sash_window', 'objects/eh_lodge_sash_window.png'); // A9
    this.load.image('eh_lodge_peg_board', 'objects/eh_lodge_peg_board.png'); // A9
    this.load.image('eh_lodge_painting_sea', 'objects/eh_lodge_painting_sea.png'); // A9
    this.load.image('eh_lodge_hanging_cloak_a', 'objects/eh_lodge_hanging_cloak_a.png'); // A9
    this.load.image('eh_lodge_hanging_cloak_b', 'objects/eh_lodge_hanging_cloak_b.png'); // A9
    this.load.image('eh_lodge_hanging_cloak_hooded', 'objects/eh_lodge_hanging_cloak_hooded.png'); // A9
    this.load.image('eh_lodge_low_cupboard', 'objects/eh_lodge_low_cupboard.png'); // A9
    this.load.image('eh_lodge_settle', 'objects/eh_lodge_settle.png'); // A9
    this.load.image('eh_lodge_boot_rack', 'objects/eh_lodge_boot_rack.png'); // A9
    this.load.image('eh_lodge_porter_desk', 'objects/eh_lodge_porter_desk.png'); // A8
    this.load.image('eh_lodge_trestle_table', 'objects/eh_lodge_trestle_table.png'); // A8
    this.load.image('eh_lodge_long_table', 'objects/eh_lodge_long_table.png'); // A8
    this.load.image('eh_lodge_wide_table', 'objects/eh_lodge_wide_table.png'); // A8
    this.load.image('eh_lodge_coat_rack', 'objects/eh_lodge_coat_rack.png'); // A8
    // Sea relics for personal quests, and the containers that hold people's belongings (room and inventory)
    this.load.image('eh_coat_closed', 'objects/eh_coat_closed.png');
    this.load.image('eh_coat_open', 'objects/eh_coat_open.png');
    this.load.image('eh_locker_closed', 'objects/eh_locker_closed.png');
    this.load.image('eh_locker_open', 'objects/eh_locker_open.png');
    this.load.image('eh_satchel_closed', 'objects/eh_satchel_closed.png');
    this.load.image('eh_satchel_open', 'objects/eh_satchel_open.png');
    this.load.image('eh_sea_chest_closed', 'objects/eh_sea_chest_closed.png');
    this.load.image('eh_sea_chest_open', 'objects/eh_sea_chest_open.png');
    this.load.image('relic_amphora', 'objects/relic_amphora.png');
    this.load.image('relic_bell', 'objects/relic_bell.png');
    this.load.image('relic_bottle_ship', 'objects/relic_bottle_ship.png');
    this.load.image('relic_chart', 'objects/relic_chart.png');
    this.load.image('relic_concertina', 'objects/relic_concertina.png');
    this.load.image('relic_helmet', 'objects/relic_helmet.png');
    this.load.image('relic_lighthouse', 'objects/relic_lighthouse.png');
    this.load.image('relic_village', 'objects/relic_village.png');
    this.load.image('eh_lodge_coat_rack_b', 'objects/eh_lodge_coat_rack_b.png'); // A8
    this.load.image('eh_lodge_portrait', 'objects/eh_lodge_portrait.png'); // A8
    this.load.image('eh_lodge_pew', 'objects/eh_lodge_pew.png'); // A6
    this.load.image('eh_lodge_kneeler_stack', 'objects/eh_lodge_kneeler_stack.png'); // A6
    this.load.image('eh_lodge_chair_stack', 'objects/eh_lodge_chair_stack.png'); // A6
    this.load.image('eh_lodge_reading_table_lamp', 'objects/eh_lodge_reading_table_lamp.png'); // A6
    this.load.image('eh_lodge_tall_lantern', 'objects/eh_lodge_tall_lantern.png'); // A6
    this.load.image('eh_lodge_periodicals_rack', 'objects/eh_lodge_periodicals_rack.png'); // A6
    this.load.image('eh_lodge_globe', 'objects/eh_lodge_globe.png'); // A6
    this.load.image('eh_lodge_exec_desk', 'objects/eh_lodge_exec_desk.png'); // A6
    this.load.image('eh_lodge_exec_desk_bare', 'objects/eh_lodge_exec_desk_bare.png'); // A8 fix
    this.load.image('eh_lodge_catalogue_desk', 'objects/eh_lodge_catalogue_desk.png'); // A6
    this.load.image('eh_lodge_writing_desk', 'objects/eh_lodge_writing_desk.png'); // A6 fix
    this.load.image('spooky-candles-eh_lodge_candelabra', 'objects/spooky-candles-eh_lodge_candelabra.png'); // A6
    this.load.image('eh_lodge_wall_conduit', 'objects/eh_lodge_wall_conduit.png');
    this.load.image('eh_lodge_ladder_stub', 'objects/eh_lodge_ladder_stub.png');
    this.load.image('eh_lodge_storm_lantern', 'objects/eh_lodge_storm_lantern.png'); // animated, flame sheet in PROP_ANIMATIONS
    this.load.image('eh_lodge_caged_lantern', 'objects/eh_lodge_caged_lantern.png');
    this.load.image('eh_lodge_caged_lantern_out', 'objects/eh_lodge_caged_lantern_out.png');
    this.load.image('eh_lodge_net_stack', 'objects/eh_lodge_net_stack.png');
    this.load.image('eh_lodge_cask', 'objects/eh_lodge_cask.png');
    this.load.image('eh_lodge_stool', 'objects/eh_lodge_stool.png');
    this.load.image('eh_lodge_stick_stand', 'objects/eh_lodge_stick_stand.png');

    // Load legacy character sprite sheets (64x64, frame-based)
    this.load.spritesheet('hacker', 'characters/hacker.png', {
        frameWidth: 64,
        frameHeight: 64
    });

    this.load.spritesheet('hacker-red', 'characters/hacker-red.png', {
        frameWidth: 64,
        frameHeight: 64
    });

    // Character atlases (80x80, atlas-based) are not listed here. Only the ones the
    // scenario uses are loaded: see queueCharacterAtlases below and
    // systems/character-textures.js. Each costs about 7 MB of texture memory.
    if (window.breakEscapeConfig?.playerSprite) {
        queueCharacterAtlases(this, [window.breakEscapeConfig.playerSprite]);
    }

    // Animated plant textures are loaded above
    
    // Load swivel chair rotation images
    this.load.image('chair-exec-rotate1', 'objects/chair-exec-rotate1.png');
    this.load.image('chair-exec-rotate2', 'objects/chair-exec-rotate2.png');
    this.load.image('chair-exec-rotate3', 'objects/chair-exec-rotate3.png');
    this.load.image('chair-exec-rotate4', 'objects/chair-exec-rotate4.png');
    this.load.image('chair-exec-rotate5', 'objects/chair-exec-rotate5.png');
    this.load.image('chair-exec-rotate6', 'objects/chair-exec-rotate6.png');
    this.load.image('chair-exec-rotate7', 'objects/chair-exec-rotate7.png');
    this.load.image('chair-exec-rotate8', 'objects/chair-exec-rotate8.png');
    // Grey duty chair: the exec chair recoloured (tools/recolour_exec_chair.py), same frames.
    for (let i = 1; i <= 8; i++) {
        this.load.image(`chair-duty-rotate${i}`, `objects/chair-duty-rotate${i}.png`);
    }

    // Oak banker's swivel chair rotation images (lodge office), frame 1 south, clockwise
    this.load.image('chair-oak-rotate1', 'objects/chair-oak-rotate1.png');
    this.load.image('chair-oak-rotate2', 'objects/chair-oak-rotate2.png');
    this.load.image('chair-oak-rotate3', 'objects/chair-oak-rotate3.png');
    this.load.image('chair-oak-rotate4', 'objects/chair-oak-rotate4.png');
    this.load.image('chair-oak-rotate5', 'objects/chair-oak-rotate5.png');
    this.load.image('chair-oak-rotate6', 'objects/chair-oak-rotate6.png');
    this.load.image('chair-oak-rotate7', 'objects/chair-oak-rotate7.png');
    this.load.image('chair-oak-rotate8', 'objects/chair-oak-rotate8.png');
    this.load.image('lodge_pinned_notice1', 'objects/lodge_pinned_notice1.png');
    this.load.image('lodge_loose_sheet1', 'objects/lodge_loose_sheet1.png');
    this.load.image('lodge_notice_board1', 'objects/lodge_notice_board1.png');
    this.load.image('lodge_tide_board1', 'objects/lodge_tide_board1.png');
    this.load.image('lodge_raffle_drum1', 'objects/lodge_raffle_drum1.png');
    this.load.image('key_cabinet2', 'objects/key_cabinet2.png');
    this.load.image('snapped_steel_tip', 'objects/snapped_steel_tip.png');
    this.load.image('body_of_knowledge_chart', 'objects/body_of_knowledge_chart.png');
    this.load.image('visitor_chair_back1', 'objects/visitor_chair_back1.png');
    // Load white chair rotation images
    this.load.image('chair-white-1-rotate1', 'objects/chair-white-1-rotate1.png');
    this.load.image('chair-white-1-rotate2', 'objects/chair-white-1-rotate2.png');
    this.load.image('chair-white-1-rotate3', 'objects/chair-white-1-rotate3.png');
    this.load.image('chair-white-1-rotate4', 'objects/chair-white-1-rotate4.png');
    this.load.image('chair-white-1-rotate5', 'objects/chair-white-1-rotate5.png');
    this.load.image('chair-white-1-rotate6', 'objects/chair-white-1-rotate6.png');
    this.load.image('chair-white-1-rotate7', 'objects/chair-white-1-rotate7.png');
    this.load.image('chair-white-1-rotate8', 'objects/chair-white-1-rotate8.png');
    
    this.load.image('chair-white-2-rotate1', 'objects/chair-white-2-rotate1.png');
    this.load.image('chair-white-2-rotate2', 'objects/chair-white-2-rotate2.png');
    this.load.image('chair-white-2-rotate3', 'objects/chair-white-2-rotate3.png');
    this.load.image('chair-white-2-rotate4', 'objects/chair-white-2-rotate4.png');
    this.load.image('chair-white-2-rotate5', 'objects/chair-white-2-rotate5.png');
    this.load.image('chair-white-2-rotate6', 'objects/chair-white-2-rotate6.png');
    this.load.image('chair-white-2-rotate7', 'objects/chair-white-2-rotate7.png');
    this.load.image('chair-white-2-rotate8', 'objects/chair-white-2-rotate8.png');

    // ENTROPY field equipment (ruggedised hardware, used via scenario sprite overrides)
    this.load.image('entropy_drive_case1', 'objects/entropy_drive_case1.png');
    this.load.image('entropy_command_unit1', 'objects/entropy_command_unit1.png');
    this.load.image('entropy_comms_terminal1', 'objects/entropy_comms_terminal1.png');
    this.load.image('safetynet_flag_terminal1', 'objects/safetynet_flag_terminal1.png');
    this.load.image('m09_reel_deck1', 'objects/m09_reel_deck1.png');
    this.load.image('m09_microfiche1', 'objects/m09_microfiche1.png');
    this.load.image('m09_box_trolley1', 'objects/m09_box_trolley1.png');
    this.load.image('m09_reel_shelf1', 'objects/m09_reel_shelf1.png');
    this.load.image('m09_tape_cabinet1', 'objects/m09_tape_cabinet1.png');
    this.load.image('m09_drop_screen1', 'objects/m09_drop_screen1.png');
    this.load.image('m09_sign_bay1', 'objects/m09_sign_bay1.png');
    this.load.image('m09_deck_controller1', 'objects/m09_deck_controller1.png');
    this.load.image('m09_county_map1', 'objects/m09_county_map1.png');
    this.load.image('m09_sign_silence1', 'objects/m09_sign_silence1.png');
    this.load.image('m09_sign_personnel1', 'objects/m09_sign_personnel1.png');
    this.load.image('m09_shelves_white1', 'objects/m09_shelves_white1.png');
    this.load.image('m09_shelves_red1', 'objects/m09_shelves_red1.png');
    this.load.image('m09_shelves_half1', 'objects/m09_shelves_half1.png');
    this.load.image('m09_shelves_flip1', 'objects/m09_shelves_flip1.png');
    this.load.image('m09_mesh_rail1', 'objects/m09_mesh_rail1.png');
    this.load.image('m09_hatch_screen1', 'objects/m09_hatch_screen1.png');
    this.load.image('m09_hatch_counter2', 'objects/m09_hatch_counter2.png');
    this.load.image('m09_rubber_stamp2', 'objects/m09_rubber_stamp2.png');
    this.load.image('m09_strip_sack1', 'objects/m09_strip_sack1.png');
    this.load.image('m09_folder1', 'objects/m09_folder1.png');
    this.load.image('m10_sign_fallout1', 'objects/m10_sign_fallout1.png');
    this.load.image('m10_sign_security1', 'objects/m10_sign_security1.png');
    this.load.image('m10_sign_workshop1', 'objects/m10_sign_workshop1.png');
    this.load.image('m10_sign_plant1', 'objects/m10_sign_plant1.png');
    this.load.image('m10_sign_ops1', 'objects/m10_sign_ops1.png');
    this.load.image('m10_sign_gallery1', 'objects/m10_sign_gallery1.png');
    this.load.image('m10_sign_level1', 'objects/m10_sign_level1.png');
    this.load.image('m10_sign_level2', 'objects/m10_sign_level2.png');
    this.load.image('m10_sign_keepclear1', 'objects/m10_sign_keepclear1.png');
    this.load.image('m10_sign_post1', 'objects/m10_sign_post1.png');
    this.load.image('m10_sign_batteries1', 'objects/m10_sign_batteries1.png');
    this.load.image('m10_caged_lamp1', 'objects/m10_caged_lamp1.png');
    this.load.image('m10_readout1', 'objects/m10_readout1.png');
    this.load.image('m10_readout_side1', 'objects/m10_readout_side1.png');
    this.load.image('m10_door_panel1', 'objects/m10_door_panel1.png');
    this.load.image('m10_load_board1', 'objects/m10_load_board1.png');
    this.load.image('m10_bakelite_panel1', 'objects/m10_bakelite_panel1.png');
    this.load.image('m10_slit_window1', 'objects/m10_slit_window1.png');
    this.load.image('m10_plotting_board1', 'objects/m10_plotting_board1.png');
    this.load.image('m10_wall_ladder1', 'objects/m10_wall_ladder1.png');
    this.load.image('m10_hatch1', 'objects/m10_hatch1.png');
    this.load.image('m10_keypad_plate1', 'objects/m10_keypad_plate1.png');
    this.load.image('m10_service_door1', 'objects/m10_service_door1.png');
    this.load.image('m10_map_board1', 'objects/m10_map_board1.png');
    this.load.image('m10_field_screen1', 'objects/m10_field_screen1.png');
    this.load.image('m10_breaching_case1', 'objects/m10_breaching_case1.png');
    this.load.image('m10_kit_crate1', 'objects/m10_kit_crate1.png');
    this.load.image('m10_gate_hut1', 'objects/m10_gate_hut1.png');
    this.load.image('m10_gate_hut_dark1', 'objects/m10_gate_hut_dark1.png');
    this.load.image('m10_key_console1', 'objects/m10_key_console1.png');
    this.load.image('m10_cracker_rack1', 'objects/m10_cracker_rack1.png');
    this.load.image('m10_van1', 'objects/m10_van1.png');
    this.load.image('m10_van2', 'objects/m10_van2.png');
    this.load.image('m10_van3', 'objects/m10_van3.png');
    this.load.image('m10_bypass_panel1', 'objects/m10_bypass_panel1.png');
    this.load.image('m10_wall_screen1', 'objects/m10_wall_screen1.png');
    this.load.image('m10_plans1', 'objects/m10_plans1.png');
    this.load.image('m10_field_screen_dark1', 'objects/m10_field_screen_dark1.png');
    this.load.image('m10_console_controls1', 'objects/m10_console_controls1.png');
    this.load.image('m10_cupboard1', 'objects/m10_cupboard1.png');
    this.load.image('m10_locker1', 'objects/m10_locker1.png');
    this.load.image('m10_gate_post1', 'objects/m10_gate_post1.png');
    this.load.image('m10_gate_post_dark1', 'objects/m10_gate_post_dark1.png');
    this.load.image('m10_van_step1', 'objects/m10_van_step1.png');
    this.load.image('m10_van_step2', 'objects/m10_van_step2.png');
    this.load.image('m10_work_lamp1', 'objects/m10_work_lamp1.png');
    this.load.image('m10_generator1', 'objects/m10_generator1.png');
    this.load.image('m10_portal_head1', 'objects/m10_portal_head1.png');
    this.load.image('m10_blast_leaf1', 'objects/m10_blast_leaf1.png');
    this.load.image('m10_key_isolator1', 'objects/m10_key_isolator1.png');
    this.load.image('m10_wall_phone1', 'objects/m10_wall_phone1.png');
    this.load.image('m10_coat_hooks1', 'objects/m10_coat_hooks1.png');
    this.load.image('m10_sign_core1', 'objects/m10_sign_core1.png');
    this.load.image('m10_fire_buckets1', 'objects/m10_fire_buckets1.png');
    this.load.image('m10_tool_roll1', 'objects/m10_tool_roll1.png');
    this.load.image('m10_steel_stand1', 'objects/m10_steel_stand1.png');
    this.load.image('se_logo_sign1', 'objects/se_logo_sign1.png');
    this.load.image('se_sign_engagement1', 'objects/se_sign_engagement1.png');
    this.load.image('se_sign_recon1', 'objects/se_sign_recon1.png');
    this.load.image('se_sign_ops1', 'objects/se_sign_ops1.png');
    this.load.image('se_sign_blueteam1', 'objects/se_sign_blueteam1.png');
    this.load.image('m10_steel_bench1', 'objects/m10_steel_bench1.png');
    this.load.image('m10_steel_chair1', 'objects/m10_steel_chair1.png');
    this.load.image('m10_field_screen_curve1', 'objects/m10_field_screen_curve1.png');
    this.load.image('aw_logo_brightwell1', 'objects/aw_logo_brightwell1.png');
    this.load.image('aw_logo_tarrowby1', 'objects/aw_logo_tarrowby1.png');
    this.load.image('aw_logo_quayholt1', 'objects/aw_logo_quayholt1.png');
    this.load.image('aw_logo_merrin_sallow1', 'objects/aw_logo_merrin_sallow1.png');
    this.load.image('aw_poster_report_brightwell1', 'objects/aw_poster_report_brightwell1.png');
    this.load.image('aw_poster_report_tarrowby1', 'objects/aw_poster_report_tarrowby1.png');
    this.load.image('aw_poster_report_quayholt1', 'objects/aw_poster_report_quayholt1.png');
    this.load.image('aw_poster_report_merrin_sallow1', 'objects/aw_poster_report_merrin_sallow1.png');

    // Load audio files
    // NPC system sounds
    this.load.audio('message_received', 'sounds/message_received.mp3');
    this.load.audio('phone_vibrate', 'sounds/phone_vibrate.mp3');
    this.load.audio('page_turn', 'sounds/page_turn.mp3');
    this.load.audio('message_sent', 'sounds/message_sent.mp3');
    this.load.audio('heartbeat', 'sounds/heartbeat.mp3');
    this.load.audio('footsteps', 'sounds/footsteps.mp3');
    this.load.audio('drawer_open', 'sounds/drawer_open.mp3');
    this.load.audio('rfid_unlock', 'sounds/rfid_unlock.mp3');
    
    // Initialize sound manager and preload all sounds
    // Store as window property so we can access it later in create()
    window.soundManagerPreload = new SoundManager(this);
    window.soundManagerPreload.preloadSounds();

    // Queue the scenario's character atlases as soon as its JSON arrives. Files added
    // while the loader is running join the same pass, so create() waits for them.
    this.load.once('filecomplete-json-gameScenarioJSON', (key, type, scenario) => {
        const loaded = scenario || this.cache.json.get('gameScenarioJSON');
        // The version the tab holds: the bootstrap carries formatVersion (server step 7).
        // The format guard compares it against the header on every later engine response.
        try { setHeldFormatVersion(loaded?.formatVersion); } catch (e) { /* guard is best-effort */ }
        queueCharacterAtlases(this, collectCharacterSprites(loaded));
        // The player's look's gun-only shot frames, only in a mission with the revolver
        queueCharacterAtlases(this, gunAtlasKeys(loaded,
            window.breakEscapeConfig?.playerSprite || loaded?.player?.spriteSheet || 'male_hacker_hood_v2'));
        // Animated prop sheets (candle flames) only when the scenario opts in (propAnimations)
        window.queuePropAnimationLoads?.(this, loaded);
        // Room maps (ROOM_MAPS): only the types the scenario's rooms name, in this same loader pass
        queueRoomMapsForScenario(this, loaded);
        // Held art sets (systems/art-sets.js): only the room maps, props and door styles this scenario uses
        window.ArtSets?.queueForScenario?.(this, loaded);
        // A stomp's optional floor cracks (areaAttack.cracks): only the images a scenario names
        queueAreaCracks(this, loaded);
    });

    // The bootstrap is an XHR load the fetch guard never sees, so its format refusal is
    // handled here: on a load error for the scenario key, fetch the same URL once, and
    // when the answer is a 409 { error: "format" } show its message in #loading and stop
    // the boot. Any other failure keeps today's behaviour (Phaser shows nothing).
    this.load.once('loaderror', (file) => {
        if (!file || file.key !== 'gameScenarioJSON') return;
        // Any scenario bootstrap failure: take the credits cover down so the message below is seen.
        try { removeCreditsLoadingCover(); } catch (e) { /* best-effort */ }
        if (!window.breakEscapeConfig?.apiBasePath) return;
        const url = `${window.location.origin}${window.breakEscapeConfig.apiBasePath}/scenario`;
        try { showBootstrapRefusal(url); } catch (e) { /* refusal display is best-effort */ }
    });

    // Load scenario from Rails API endpoint if available, otherwise try URL parameter
    if (window.breakEscapeConfig?.apiBasePath) {
        // Load scenario from Rails API endpoint (returns filtered scenario for security)
        // Use absolute URL with origin to prevent Phaser baseURL from interfering
        const scenarioUrl = `${window.location.origin}${window.breakEscapeConfig.apiBasePath}/scenario`;
        this.load.json('gameScenarioJSON', scenarioUrl);
    } else {
        // Fallback to old behavior for standalone HTML files
        const urlParams = new URLSearchParams(window.location.search);
        let scenarioFile = urlParams.get('scenario') || 'scenarios/ceo_exfil.json';
        
        // Ensure scenario file has proper path prefix
        if (!scenarioFile.startsWith('scenarios/')) {
            scenarioFile = `scenarios/${scenarioFile}`;
        }
        
        // Ensure .json extension
        if (!scenarioFile.endsWith('.json')) {
            scenarioFile = `${scenarioFile}.json`;
        }
        
        // Add cache buster query parameter to prevent browser caching
        scenarioFile = `${scenarioFile}${scenarioFile.includes('?') ? '&' : '?'}v=${Date.now()}`;
        
        // Load the specified scenario
        this.load.json('gameScenarioJSON', scenarioFile);
    }
}


// Create function - sets up the game world and initializes all systems
export async function create() {
    // Hide loading text
    document.getElementById('loading').style.display = 'none';

    // Set game instance for interactions module early
    setGameInstance(this);

    // ca16 M-1: the floating receptacle labels live in document.body, so the scene's end removes them
    try { this.events?.once?.('shutdown', resetReceptacleLabels); this.events?.once?.('destroy', resetReceptacleLabels); } catch (e) { /* no events */ }

    // The key `pc` is pc1.png, so its locked look is pc1's picture under a second key
    // (systems/screen-states.js looks for `<key>_locked`); preload fetches the file once
    if (this.textures.exists('pc1_locked') && !this.textures.exists('pc_locked')) {
        this.textures.addImage('pc_locked', this.textures.get('pc1_locked').getSourceImage());
    }

    // NPC lazy loading uses the scene to load any character atlas the boot list missed
    window.npcLazyLoader?.setScene(this);

    // Ensure gameScenario is loaded before proceeding
    if (!window.gameScenario) {
        window.gameScenario = this.cache.json.get('gameScenarioJSON');
    }
    gameScenario = window.gameScenario;
    // Access slice 9.2 C (8.3): the posts the server has revealed, with their facts, merged now,
    // before anything can open the browser; then the listener that asks after each met use
    try { installSocialFeed(ApiClient, gameScenario?.feedPosts || null); } catch (e) { console.warn('social feed failed to install', e); }
    try { installFriendfacePhones(ApiClient, { registerTrayRule, refreshTray: refreshInventoryTray, socialOverlayParams }); } catch (e) { console.warn('Friendface phones failed to install', e); }
    
    console.log('🔍 Raw gameScenario loaded from cache:', gameScenario);
    if (gameScenario?.npcs && gameScenario.npcs.length > 0) {
        console.log('🔍 First NPC in loaded scenario:', gameScenario.npcs[0]);
        console.log('🔍 First NPC spriteTalk property:', gameScenario.npcs[0].spriteTalk);
    }
    
    // Safety check: if gameScenario is still not loaded, log error
    if (!gameScenario) {
        console.error('❌ ERROR: gameScenario failed to load. Check scenario file path.');
        console.error('   Scenario URL parameter may be incorrect.');
        console.error('   Use: scenario_select.html or direct scenario path');
        return;
    }
    
    // Initialize global narrative variables from scenario defaults
    if (gameScenario.globalVariables) {
        window.gameState.globalVariables = { ...gameScenario.globalVariables };
        console.log('🌐 Initialized global variables from scenario:', window.gameState.globalVariables);
    } else {
        window.gameState.globalVariables = {};
    }

    // The scenario's declared globals are the ones that sync into ink stories
    // (npc-conversation-state.js isGlobalVariable). Recorded before the saved
    // globals are merged: a save can hold names the scenario no longer declares,
    // which stay in gameState but don't sync. Nothing is pruned from the save.
    window.npcConversationStateManager?.setDeclaredGlobals?.(Object.keys(gameScenario.globalVariables || {}));
    // Globals imported from earlier missions (the server resolved them into
    // globalVariables when the game was created): read-only from here on.
    const importedNames = Object.keys(gameScenario.importedGlobals || {});
    window.npcConversationStateManager?.setReadOnlyGlobals?.(importedNames);

    // Seed the sync's `confirmed` from the saved blocks before anything is restored,
    // so the first sync after a load sends only what changed since the server saved
    // it, not every section whole (R1, SYNC_DELTAS_PLAN 3.2). Seeding first matters:
    // some restores keep references to the saved objects, so the seed must read their
    // values before any in-place change touches them. The flattened mail is passed in
    // so state-sync.js needs no import of mail-scheduler.js.
    window.stateSync?.seedFromBootstrap?.(gameScenario, { mailKeys: flattenSavedMailState(gameScenario.savedMailState) });

    // Merge in server-saved global variables (from a resumed session).
    // Saved values take precedence over scenario defaults so that persistent
    // flags (e.g. briefing_played) survive page reloads.
    if (gameScenario.savedGlobalVariables && typeof gameScenario.savedGlobalVariables === 'object') {
        Object.assign(window.gameState.globalVariables, gameScenario.savedGlobalVariables);
        console.log('🌐 Merged saved global variables from server:', gameScenario.savedGlobalVariables);
    }
    // The server-owned capture record (sync deltas R2, 6a): se_captures no longer rides the sync,
    // so the bootstrap ships it as `captures`. Mirror it into the global the readers watch (capture
    // log, captures view, password minigame), only for a mission that has captures or declares
    // se_captures, so a mission with none gets no mirror.
    if (gameScenario.captures && typeof gameScenario.captures === 'object') {
        window.gameState.globalVariables.se_captures = gameScenario.captures;
    } else if (window.gameState.globalVariables.se_captures === undefined
        && gameScenario.globalVariables && 'se_captures' in gameScenario.globalVariables) {
        window.gameState.globalVariables.se_captures = {};
    }
    // The worn item (wearables.js): the server's record, so the tray frame comes back
    window.gameState.wornItem = gameScenario.wornItem && typeof gameScenario.wornItem.itemId === 'string'
        ? gameScenario.wornItem : null;
    import('../systems/wearables.js').catch(e => console.warn('⚠️ wearables failed to load:', e));
    // Sign-in PC sessions and the PCs signed in to (access model 5.3): password
    // sessions survive a reload, a claimed one ends (pc-sessions.js load).
    pcSessions.load(gameScenario.sessions || {}, gameScenario.signedInPcs || [],
        { lockingSupported: gameScenario.sessionLockingSupported === true });
    // Keyring K3a: the page-start keyring answer (only with credentials declared; no import)
    try { window.keyring?.prime?.(); } catch (e) { /* no keyring */ }
    // Footholds and the jacks they were gained at (slice 9.3a, 4.1): publishes
    // <jackId>_planted before any room loads; no request.
    networkLinks.load(gameScenario.footholds || [], gameScenario.gainedFootholds || []);
    wifiPanel.attach();
    // Hideable devices and where each hidden one sits (plant-hiding plan, section 7): no request
    plantHiding.load(gameScenario.hideables || {}, gameScenario.hiddenDevices || []);
    // Keylogger take-back: what this player has fitted to takeBack objects (take-back.js)
    import('../systems/take-back.js').then(m => m.takeBack.load(gameScenario.takeBackFitted || []))
        .catch(e => console.warn('⚠️ take-back failed to load:', e));
    // A save never overrides an imported value.
    importedNames.forEach(name => {
        window.gameState.globalVariables[name] = gameScenario.globalVariables?.[name];
    });
    
    // Restore saved notes from a previous session (includes player observations).
    // Deduplicate by id so notes added this session aren't lost if restore races with addNote.
    if (gameScenario.savedNotes && Array.isArray(gameScenario.savedNotes) && gameScenario.savedNotes.length > 0) {
        const existing = window.gameState.notes || [];
        const existingIds = new Set(existing.map(n => String(n.id)));
        for (const note of gameScenario.savedNotes) {
            if (!existingIds.has(String(note.id))) {
                existing.push(note);
                existingIds.add(String(note.id));
            }
        }
        window.gameState.notes = existing;
        console.log(`📝 Restored ${gameScenario.savedNotes.length} note(s) from server`);
    }

    restoreWifiCardsSeen(gameScenario.savedWifiCardsSeen);

    // Restore lifted fingerprints (best per owner) so the reader has them after a reload.
    window.restoreBiometricSamples?.(gameScenario.savedBiometricSamples);

    // Restore NPC-local ink variables (met_x, first_meeting, ...) so an NPC's
    // next conversation restarts at its start knot with them set, the same as
    // re-talking without a reload. Inert until the manager provides the method.
    if (gameScenario.savedNpcInkVariables) {
        window.npcConversationStateManager?.importNpcInkVariables?.(gameScenario.savedNpcInkVariables);
    }
    // Person-chat story positions (MI2 npcstate): after the ink variables, so each
    // entry merges into the variables-only seed and the fallback keeps its locals.
    if (gameScenario.savedNpcStoryStates) {
        window.npcConversationStateManager?.importNpcStoryStates?.(gameScenario.savedNpcStoryStates);
    }

    // Restore which onceOnly / maxTriggers eventMapping handlers already fired, so a
    // reload doesn't replay one-shot cutscenes, barks and messages. Must run before
    // game_loaded, the first event mappings can react to.
    if (gameScenario.savedTriggeredEvents) {
        window.npcManager?.restoreTriggeredEvents?.(gameScenario.savedTriggeredEvents);
    }

    // Timed texts that were counting down at the last sync, and NPC-level timed
    // texts already delivered, so a reload neither loses nor repeats them (E12).
    if (gameScenario.savedTimedMessages) {
        window.npcManager?.restoreTimedMessages?.(gameScenario.savedTimedMessages);
    }

    // NPCs revealed or hidden by setVisible (eventMappings) before a reload. Applied when
    // each NPC registers, over behavior.initiallyHidden, since a onceOnly reveal doesn't
    // replay (N2).
    if (gameScenario.savedNpcVisibility) {
        window.npcManager?.restoreNpcVisibility?.(gameScenario.savedNpcVisibility);
    }

    // Game time: resumes from the elapsed time saved at the last sync, so scenario timers
    // don't restart on a reload (D14). Also the optional in-game clock (scenario.gameClock).
    window.gameClock = new GameClock({
        config: gameScenario.gameClock || null,
        saved: gameScenario.savedScenarioClock || null
    });
    watchGameClockAnchors(window.gameClock);

    // Scenarios with a command board (the server sends its config as commandBoard): record
    // its entries from game start, each stamped with the game time it happened, even while
    // the board is closed or its room isn't loaded. Anything true now but not yet recorded
    // (a save from before this, or a change after the last sync) is stamped now.
    window.commandBoardRecorder?.detach?.();
    window.commandBoardRecorder = null;
    if (gameScenario.commandBoard) {
        const clock = window.gameClock;
        window.commandBoardRecorder = new CommandBoardRecorder({
            config: gameScenario.commandBoard,
            saved: gameScenario.savedCommandBoardLog || [],
            initialGlobals: gameScenario.globalVariables || {},
            now: () => clock.elapsedMs()
        });
        window.commandBoardRecorder.reconcile(window.gameState.globalVariables);
        window.commandBoardRecorder.attach(window.eventDispatcher, () => window.gameState.globalVariables);
    }

    // Phone threads (texts, read state, story position). Applied to each contact as
    // it registers, which for phone NPCs is the starting room's NPC load below (E9).
    if (gameScenario.savedPhoneState) {
        window.npcManager?.restorePhoneState?.(gameScenario.savedPhoneState, { keyOf: window.stateSync?.constructor?.stableJson, seq: gameScenario.savedPhoneSeq });
    }

    // Mail (social missions): the saved mailState, or the scenario's seeded mail on a
    // first load. A mission with no social.mailClient and nothing saved stays inactive
    // and sends no mailState (00 S9). Jobs restart their countdown from remainingMs.
    mailScheduler.init({ scenario: gameScenario, saved: gameScenario.savedMailState || null });
    // People in the building are seen reading what the player sends them (targets with `inRoom`)
    import('../systems/mail-readers.js')
        .then(m => m.installMailReaders({ scheduler: mailScheduler }))
        .catch(e => console.warn('mail readers failed to load', e));
    // Ink-email contacts' timedEmails: queued once each (marked by mail_timed_<npc>_<n>), now or
    // when their waitForEvent fires. A mission with no ink contacts schedules nothing.
    try {
        installTimedEmails({
            scenario: gameScenario, scheduler: mailScheduler, dispatcher: window.eventDispatcher,
            globals: window.gameState.globalVariables,
            writeGlobal: (name, value) => writeMailGlobal(name, value, { openChat: false })
        });
    } catch (error) {
        console.error('Failed to schedule ink-email timedEmails:', error);
    }
    // Readiness slots that wait on a global (needsGlobal) re-check when it changes. A
    // scenario with no such slot (every shipped mission) installs nothing.
    watchReadinessGlobals({ scenario: gameScenario });
    // Deduction plan 4.10: each installer returns null, touching nothing, when its switch is absent
    // (a non-empty top-level `triggers` array; `social.deduction`). Both before the game_loaded emit.
    // The two calls are lifted and evaluated by test/js/social-deduction-runtime.test.mjs (T9).
    try {
        installScenarioTriggers({ scenario: gameScenario, dispatcher: window.eventDispatcher, applyActions: (...a) => window.applyActions?.(...a) });
        installDeductionRuntime({ scenario: gameScenario, dispatcher: window.eventDispatcher });
    } catch (error) {
        console.error('Failed to install scenario triggers or the deduction runtime:', error);
    }
    // Doom bar (DOOM_BAR_DESIGN.md section 5): returns null, touching nothing, without a top-level `doom` object.
    try {
        const doomBar = installDoomBar({ scenario: gameScenario, dispatcher: window.eventDispatcher });
        if (doomBar) import('../ui/doom-bar-ui.js').then((m) => m.installDoomBarUI()).catch(() => {});
        // Seen fight (systems/fight-witness.js): only for a scenario whose doom block has `witness`.
        // Any earlier watcher goes first, so it cannot outlive the scenario that installed it.
        window.fightWitness?.uninstall?.();
        if (doomBar && gameScenario?.doom?.witness) {
            import('../systems/fight-witness.js').then((m) => m.installFightWitness()).catch(e => console.warn('fight witness failed', e));
        }
    } catch (error) {
        console.error('Failed to install the doom bar:', error);
    }
    // A delivered reply or timed message raises the mail notification (01 N14,
    // 00 S9): appended silently when a client is open on that mailbox, a toast
    // otherwise. Hooked once per page (P1-F, P1-C follow-up).
    if (!mailScheduler._notifyHooked) {
        mailScheduler._notifyHooked = true;
        mailScheduler.onEvent((event, data) => {
            if (event === 'mail_delivered' && data?.message) notifyNewMail(data.message);
        });
    }

    // Restore objectives state from server if available (passed via objectivesState)
    if (gameScenario.objectivesState) {
        window.gameState.objectives = gameScenario.objectivesState;
        console.log('📋 Restored objectives state from server');
    }
    
    // Restore submitted flags from server if available (for flag-station minigame)
    if (gameScenario.submittedFlags) {
        window.gameState.submittedFlags = gameScenario.submittedFlags;
        console.log('🏁 Restored submitted flags from server:', window.gameState.submittedFlags);
    } else {
        window.gameState.submittedFlags = [];
    }
    
    // Initialize objectives system AFTER scenario is loaded
    // This must happen in create() because gameScenario isn't available until now
    if (gameScenario.objectives && window.objectivesManager) {
        console.log('📋 Initializing objectives from scenario...');
        // Lab games (a `social` block) open a globalVariable-gated aim as soon as
        // the global changes; so does a scenario that sets `"liveGlobalUnlock": true`
        // at its top level (m07's optional feeder aim). Others keep the load-time check only
        window.objectivesManager.initialize(gameScenario.objectives, { liveGlobalUnlock: !!gameScenario.social || gameScenario.liveGlobalUnlock === true });
        
        // Create UI panel (dynamically import to avoid circular dependencies)
        import('../ui/objectives-panel.js').then(module => {
            window.objectivesPanel = new module.ObjectivesPanel(window.objectivesManager);
            // An ending overlay (credits, mission over, success screen) opened before this import resolved,
            // as on a reload of a finished mission, and asked for the panel to be hidden: do it now.
            applyPanelHideNote(window.objectivesPanel);
            console.log('✅ Objectives panel created');
        }).catch(err => {
            console.error('Failed to load objectives panel:', err);
        });
    }
    
    // Debug: log what we loaded
    console.log('🎮 Loaded gameScenario with rooms:', Object.keys(gameScenario?.rooms || {}));
    if (gameScenario?.rooms?.office1) {
        console.log('office1 room data:', gameScenario.rooms.office1);
    }

    // Room sizes and positions read every room's map: a map the preload pass did not bring (none, normally) loads
    // first. No wait when nothing is missing, so the normal boot runs straight on as before.
    const missingMaps = missingRoomMaps(this, roomTypesOf(gameScenario));
    if (missingMaps.length) await ensureRoomMaps(this, missingMaps);

    // Calculate world bounds after scenario is loaded
    const worldBounds = calculateWorldBounds(this);
    
    // Set the physics world bounds
    this.physics.world.setBounds(
        worldBounds.x, 
        worldBounds.y, 
        worldBounds.width, 
        worldBounds.height
    );

    // The player atlas is normally queued in preload. In standalone mode (no
    // breakEscapeConfig) or if the scenario omits it, load it now.
    await ensureCharacterTexture(this,
        window.breakEscapeConfig?.playerSprite || window.gameScenario?.player?.spriteSheet || 'male_hacker_hood_v2');

    // Create player first like in original
    createPlayer(this);
    installSeating(this);
    // Player poses (docs/achitechture/NPC_POSES.md): drink, use and phone frames when the player's atlas has them
    // then the phone light in dark rooms (systems/player-torch.js), after the poses so its postupdate runs second.
    // Lit rooms cost one property read a frame; its data loads only when a dark room first needs it.
    import('../systems/player-poses.js').then(m => m.installPlayerPoses(this)).catch(e => console.warn('player poses failed', e))
        .then(() => import('../systems/player-torch.js')).then(m => m.installPlayerTorch(this)).catch(e => console.warn('player light failed', e));
    // The revolver (systems/player-gun.js): only for a scenario whose case declares social.deduction.shot
    if (window.gameScenario?.social?.deduction?.shot) {
        import('../systems/player-gun.js').then(m => m.installPlayerGun(this, { facePlayerToward, stopClickToMove })).catch(e => console.warn('player gun failed', e));
    }
    // The Cthulhu fight (systems/cthulhu-fight.js): only for a scenario with a top-level cthulhuFight block
    if (window.gameScenario?.cthulhuFight) {
        import('../systems/cthulhu-fight.js').then(m => m.installCthulhuFight(this)).catch(e => console.warn('cthulhu fight failed', e));
    }
    installBehindWallFade(this);
    installSuspectCalls();

    // Store player globally for access from other modules
    window.player = player;

    // Object action menu (action-menu.js): a tap on an object that offers more than one
    // action shows the shared interaction-menu overlay listing them (e.g. a world keycard
    // the player could clone or take with a cloner in hand). Loaded unconditionally — it
    // applies to any scenario, not only office-life ones — and reached through window.
    import('../systems/action-menu.js').catch(e => console.warn('⚠️ action menu failed to load:', e));

    // A costume put on in an earlier session (global pp_disguise, restored above) is lost
    // with the page: re-dress the avatar now the sprite exists. No-op without a costume.
    if (window.gameState?.globalVariables?.pp_disguise) {
        import('../systems/costume-actions.js')
            .then(m => m.reapplyPersistedCostume())
            .catch(e => console.warn('⚠️ Could not re-apply persisted costume:', e));
    }

    // Register player in global character registry for speaker resolution
    if (window.characterRegistry && window.player) {
        const playerData = {
            id: 'player',
            displayName: window.gameState?.playerName || window.gameScenario?.player?.displayName || 'Agent 0x00',
            spriteSheet: chosenPlayerSprite(),
            // The scenario's player.spriteTalk only when it belongs to the played sprite: the
            // player's chosen avatar overrides the scenario's, and the portrait follows it (aw9).
            spriteTalk: playerTalkPath(chosenPlayerSprite(), window.gameScenario?.player?.spriteTalk),
            metadata: {}
        };
        window.characterRegistry.setPlayer(playerData);
    }
    
    // Door animations (door_open, door_top, door_side_open and any style's own) come from the
    // door style catalogue (systems/door-styles.js, window.DoorStyles).
    if (typeof window.DoorStyles?.createAnimations === 'function') {
        window.DoorStyles.createAnimations(this);
    } else {
        // door-styles.js did not load: make the three default door animations, as before the catalogue
        console.warn('window.DoorStyles missing; creating the default door animations directly');
        this.anims.create({ key: 'door_open', frames: this.anims.generateFrameNumbers('door_sheet', { start: 0, end: 4 }), frameRate: 8, repeat: 0 });
        this.anims.create({ key: 'door_top', frames: [{ key: 'door_sheet', frame: 5 }], frameRate: 1, repeat: 0 });
        this.anims.create({ key: 'door_side_open', frames: this.anims.generateFrameNumbers('door_side_sheet_32', { start: 1, end: 4 }), frameRate: 8, repeat: 0 });
    }

    // Create plant bump animations
    this.anims.create({
        key: 'plant-large11-bump',
        frames: [
            { key: 'plant-large11-top-ani1' },
            { key: 'plant-large11-top-ani2' },
            { key: 'plant-large11-top-ani3' },
            { key: 'plant-large11-top-ani4' }
        ],
        frameRate: 8,
        repeat: 0
    });
    
    this.anims.create({
        key: 'plant-large12-bump',
        frames: [
            { key: 'plant-large12-top-ani1' },
            { key: 'plant-large12-top-ani2' },
            { key: 'plant-large12-top-ani3' },
            { key: 'plant-large12-top-ani4' },
            { key: 'plant-large12-top-ani5' }
        ],
        frameRate: 8,
        repeat: 0
    });
    
    this.anims.create({
        key: 'plant-large13-bump',
        frames: [
            { key: 'plant-large13-top-ani1' },
            { key: 'plant-large13-top-ani2' },
            { key: 'plant-large13-top-ani3' },
            { key: 'plant-large13-top-ani4' }
        ],
        frameRate: 8,
        repeat: 0
    });

    this.anims.create({
        key: 'planter-fig1-bump',
        frames: [1, 2, 3, 4, 5, 6, 7].map(i => ({ key: `planter-fig1-top-ani${i}` })),
        frameRate: 10,
        repeat: 0
    });
    
    // Animated prop animations (one per sheet, at the scenario's rate); before any room makes a sprite
    window.createPropAnimations?.(this, window.gameScenario);

    // Initialize rooms system after player exists
    initializeRooms(this);

    // Room lighting (only when the scenario opts in); before the first room is created
    initLighting(this, window.gameScenario);

    // Scenario colour grade (saturation and contrast on the main camera); a no-op without "colorGrade"
    window.initColorGrade?.(this, window.gameScenario);

    // Initialize NPC Behavior Manager (async lazy loading)
    // window.npcWalkReady settles once the walk module is installed on the behaviour manager (or the
    // import failed). A walkIn/walkOut mapping fired before then (m05 vault: the player starts in the
    // vault, so room_entered fires during bootstrap) waits on it instead of being dropped.
    let settleNpcWalkReady;
    window.npcWalkReady = new Promise(resolve => { settleNpcWalkReady = resolve; });
    if (!window.npcManager) settleNpcWalkReady();
    if (window.npcManager) {
        // Calling someone away from their desk (call_away:<npcId>): listening before anything can raise
        // it; a call before the needs system is up waits for it
        installCallAway();
        // The phone moment (calls, messages, email reading): needs no needs system
        import('../systems/npc-phone-moment.js').then(m => m.installNpcPhoneMoment(this)).catch(e => console.warn('phone moment failed', e));
        import('../systems/npc-behavior.js')
            .then(module => {
                window.npcBehaviorManager = new module.NPCBehaviorManager(this, window.npcManager);
                console.log('✅ NPC Behavior Manager initialized');
                // NPC walk-in/walk-out (eventMapping walkIn/walkOut); a dynamic import so no
                // test harness copy list has to carry npc-walk.js
                import('../systems/npc-walk.js')
                    .then(m => m.installNpcWalk(window.npcBehaviorManager))
                    .catch(err => console.error('❌ npc-walk.js failed to load:', err))
                    .finally(() => settleNpcWalkReady());
                // Own rooms: guests behind an ownRoom gate go offstage (dynamic, like npc-walk.js)
                try { this.events?.once?.('shutdown', () => window.npcOwnRooms?.reset?.()); } catch (e) { /* no events */ }
                import('../systems/npc-own-rooms.js')
                    .then(m => m.installOwnRooms())
                    .catch(err => console.error('❌ npc-own-rooms.js failed to load:', err));
                // NOTE: Individual behaviors registered per-room in rooms.js createNPCSpritesForRoom()
                // That skips NPCs whose sprites were created before this import finished
                // (the start room can win the race), so register those now.
                const mgr = window.npcBehaviorManager;
                for (const roomData of Object.values(window.rooms || {})) {
                    for (const sprite of roomData?.npcSprites || []) {
                        const id = sprite?.npcId;
                        if (!id || mgr.behaviors.has(id) || !sprite.active) continue;
                        const npc = window.npcManager.getNPC(id);
                        mgr.registerBehavior(id, sprite, npc?.behavior || {});
                    }
                }
                // The start room won the race: its NPCs get their first seat check now (a no-op until the needs system is up)
                for (const rid of Object.keys(window.rooms || {})) window.seating?.settleRoomNPCs?.(rid);
                // NPC needs (npc-needs.js): only NPCs with a needs/interests block are touched
                import('../systems/item-drop.js').catch(e => console.error('❌ item-drop failed to load', e));
                // Affordance presets (office-presets.js, slice 4): installed first, and its table
                // fetched only when the scenario opts in, so the needs system sees preset objects
                // from its first tick. A failed fetch leaves objects with their own fields.
                const presetsReady = import('../systems/office-presets.js').then(op => {
                    window.officePresets = op;
                    if (op.presetsOn(window.gameScenario)) return op.loadOfficePresets();
                    return null;
                }).catch(e => console.warn('office presets failed to load', e));
                return presetsReady.then(() => import('../systems/npc-needs.js')).then(needs => {
                    needs.installNpcNeeds();
                    console.log('✅ NPC needs system initialised');
                    // Rooms built before the needs system came up: seat their NPCs now, in this task, not at the first tick
                    for (const rid of Object.keys(window.rooms || {})) window.seating?.settleRoomNPCs?.(rid);
                    // Access slice 9.2 (5.4): the report queue, and the frustration the server holds.
                    // Synchronous, in the same task as the install, so no tick runs before either
                    // exists: a start-room NPC's first fail is queued, and a reload's hold is applied
                    // before it can fail (review R1 m2).
                    try {
                        const reporter = installNpcReports(ApiClient);
                        reporter?.restore?.(window.gameScenario?.npcFrustration || null);
                        // Sub-slice B: the runner listens before the restore can emit a pending
                        // hand-over, and sets every done workaround's setGlobal again
                        const runner = installNpcWorkarounds(ApiClient);
                        runner?.restore?.(window.gameScenario?.npcFrustration || null);
                        window.npcNeedsSystem?.restoreFrustration?.(window.gameScenario?.npcFrustration || null);
                    } catch (e) { console.warn('npc reports or the workaround runner failed to install', e); }
                    // Workstation screen lock/unlock follows npc_left_post / npc_returned_post
                    const sceneRef = this;
                    import('../systems/npc-action-icons.js').then(m => m.installNpcActionIcons(sceneRef)).catch(e => console.warn('npc action icons failed', e));
                    import('../systems/npc-needs-debug.js').then(m => m.installNpcNeedsDebug(sceneRef)).catch(e => console.warn('npc needs debug overlay failed', e));
                    import('../systems/npc-office-visuals.js').then(m => m.installNpcOfficeVisuals(sceneRef)).catch(e => console.warn('npc office visuals failed', e))
                        // Room tone (slice 20): only with "roomTone": true; loads its table, then a bed at spawn
                        .then(() => import('../systems/office-room-tone.js')).then(m => m.installOfficeRoomTone(sceneRef)).catch(e => console.warn('room tone failed', e));
                    // NPC poses (docs/achitechture/NPC_POSES.md): drink, use and phone frames during uses, when the atlas has them
                    import('../systems/npc-poses.js').then(m => m.installNpcPoses(sceneRef)).catch(e => console.warn('npc poses failed', e));
                    import('../systems/npc-world-bubbles.js').then(m => m.installNpcWorldBubbles(sceneRef)).catch(e => console.warn('npc speech bubbles failed', e));
                    import('../systems/ask-cue.js').then(m => m.installAskCue(sceneRef)).catch(e => console.warn('ask cue failed', e));
                    import('../systems/npc-needs-chatter.js').then(m => m.installNpcChatterVoice()).catch(e => console.warn('npc voiced chatter failed', e));
                    // Left-card consequence (left-card-consequence.js, §3.3b): runs an object's
                    // onOwnerNoticesMissing actions when the owner returns and finds a left-behind
                    // item the player took (npc_left_item_gone:<owner>).
                    import('../systems/left-card-consequence.js').then(m => m.installLeftCardConsequence()).catch(e => console.warn('left-card consequence failed', e));
                    return import('../systems/workstation-state.js').then(ws => {
                        const state = ws.installWorkstationState();
                        // The locked-screen look and its sounds follow the workstation events
                        return import('../systems/screen-states.js').then(m => { m.installScreenStates(); return state; })
                            .catch(e => { console.warn('screen states failed', e); return state; })
                            .then(() => import('../systems/compromise-marks.js')).then(m => { m.installCompromiseMarks(); return state; })
                            .catch(e => { console.warn('compromise marks failed', e); return state; });
                    });
                });
            })
            .catch(error => {
                console.error('❌ Failed to initialize NPC Behavior Manager:', error);
                settleNpcWalkReady();
            });
    }

    // A sticky note picture on each sign-in PC whose screen shows a note (slice 9.1, 5.3);
    // core/rooms.js syncs each room as its sprites are made.
    installPostitMarks(this);

    // The punch hint when an NPC turns hostile, once, after any chat closes
    try { window._removeCombatHintOnHostile?.(); } catch (e) { /* replaced below */ }
    window._removeCombatHintOnHostile = installCombatHintOnHostile();

    // Initialize combat systems
    COMBAT_CONFIG.validate();
    // initPlayerHealth uses up the KO respawn mark, so read it first (combat.respawnCheckpoint)
    const afterRespawn = peekRespawnMark();
    // The Mission Brief popup (introduceScenario) must not reopen after ANY KO Respawn, checkpoint or not
    window.loadIsRespawn = !!afterRespawn;
    // Only a respawn that boots into combat.respawnCheckpoint counts here: others behave as a plain load.
    // (Read by the title card to skip its Continue? click, and by helpers.js introduceScenario; the card keeps its click otherwise.)
    window.loadFollowsRespawn = !!respawnCheckpointFor(gameScenario, window.gameState?.globalVariables, afterRespawn);
    // KO wake grace: hostile NPCs hold their attacks for a few seconds after every Respawn (npc-attack-guard.js).
    // The clock starts in the update loop once no minigame blocks attacks.
    window.koWakeGrace = afterRespawn ? { pending: true, startedAt: null, held: 0 } : null;
    window.playerHealth = initPlayerHealth();
    // HP saved before a reload (m05 E6); a save at 0 HP comes back as full. Always called, even
    // with no saved HP (the server withholds a 0 HP save): restore also uses up the Respawn mark,
    // so a stale mark cannot give a free full heal on a later reload (L7 staged review M1).
    window.playerHealth.restore(gameScenario?.savedPlayerHealth);
    // Slow regen out of combat, up to half HP (player-regen.js; scenario playerRegen)
    window.playerRegen?.stop?.();
    window.playerRegen = startPlayerRegen({ scenario: gameScenario, defaults: COMBAT_CONFIG.player.regen,
        eventDispatcher: window.eventDispatcher, hpEvent: 'player_hp_changed', getHealth: () => window.playerHealth,
        // hostile.roomTether "stay": no healing gap from stepping out of a boss's room mid-fight
        holdRegen: () => !!window.npcBehaviorManager?.regenHeldByTether?.() });
    window.npcHostileSystem = initNPCHostileSystem();
    // NPCs that turned hostile or were knocked out before a reload (E-B), before
    // any room's NPCs load; each behavior announces its restored hostility.
    if (gameScenario?.savedNpcHostility) {
        window.npcHostileSystem.restoreHostility(gameScenario.savedNpcHostility);
    }
    window.playerCombat = new PlayerCombat(this);
    window.npcCombat = new NPCCombat(this);

    // Initialize feedback systems
    window.damageNumbers = new DamageNumbersSystem(this);
    window.screenEffects = new ScreenEffectsSystem(this);
    window.glimpse = createGlimpse(this);   // the `glimpse` action (apply-actions.js)
    window.cameraLook = createCameraLook(this);   // a room's cameraLook: a short look north on arrival and at each step
    window.phoneCallCamera = createPhoneCallCamera(this);   // brings the person on the phone into view
    window.spriteEffects = new SpriteEffectsSystem(this);
    window.attackTelegraph = new AttackTelegraphSystem(this);
    window.npcGuardLook?.destroy?.();   // a scene restart: the old one stops listening
    window.npcGuardLook = new NPCGuardLook(this);
    // Telegraphed area attacks for hostiles with behavior.hostile.areaAttack (EP3)
    window.npcAreaAttacks = new NPCAreaAttacks(defaultAreaDeps(this));
    window.npcAreaAttacks.watch(window.eventDispatcher, (id) => window.npcBehaviorManager?.getBehavior?.(id)?.sprite || null);
    watchBodyWalks(window.eventDispatcher);

    // Initialize UI systems
    window.healthUI = new HealthUI();
    // Show restored HP (the hearts start full)
    if (window.playerHealth.getHP() < window.playerHealth.getMaxHP()) {
        window.healthUI.updateHP(window.playerHealth.getHP(), window.playerHealth.getMaxHP());
    }
    window.npcHealthBars = new NPCHealthBars(this);
    installBossBar(window);
    window.npcInfluencePips?.destroy?.();   // a scene restart: the old one stops listening
    window.npcInfluencePips = new NPCInfluencePips(this);
    window.gameOverScreen = new GameOverScreen();
    
    initCombatDebug();
    console.log('✅ Combat systems ready');

    // Load starting room via API endpoint
    const roomPositions = calculateRoomPositions(this);
    // combat.respawnCheckpoint (opt-in): after a KO Respawn boot into that room, not startRoom
    let checkpoint = respawnCheckpointFor(gameScenario, window.gameState?.globalVariables, afterRespawn);
    // resumeSpawn (opt-in): a reload may start in the room it names, once its whenGlobal holds
    let resumeAt = checkpoint ? null : resumeSpawnFor(gameScenario, window.gameState?.globalVariables);
    let startRoomId = gameScenario.startRoom;
    let startingRoomPosition = roomPositions[startRoomId];
    
    if (!startingRoomPosition) {
        console.error('Failed to get starting room position');
        return;
    }
    
    try {
        // Fetch starting room data from API endpoint
        const gameId = window.breakEscapeConfig?.gameId;
        if (!gameId) {
            console.error('Game ID not available in breakEscapeConfig');
            return;
        }
        
        // checkpoint, then a resumeSpawn room, then startRoom. A room the server refuses (it serves only start,
        // unlocked, world and route rooms: 403) or that fails to load falls to the next, never a blank game.
        const boot = await chooseBootRoom({
            checkpoint, resumeAt, startRoom: gameScenario.startRoom, roomPositions,
            fetchRoom: (id) => fetch(`/break_escape/games/${gameId}/room/${id}`)
        });
        const response = boot.response;
        startRoomId = boot.roomId;
        resumeAt = boot.resumeAt;
        if (boot.mode !== 'checkpoint') checkpoint = null;
        window.loadFollowsRespawn = boot.loadFollowsRespawn;
        startingRoomPosition = roomPositions[startRoomId];
        console.log(`Loaded starting room ${startRoomId} from API (${boot.mode})`);
        if (afterRespawn) {
            console.log(`🛏️ Respawn boot: ${boot.mode} ${startRoomId}`);
            // Earlier rooms keep their door sprites and stay on the map: discoveredRooms is empty after any load, so
            // put back the rooms the server says were visited. Rooms still build lazily as the player walks.
            const seeded = visitedRoomsForBoot(gameScenario.rooms, gameScenario.startRoom, startRoomId);
            for (const id of seeded) window.discoveredRooms?.add(id);
            console.log(`🛏️ Respawn boot: rooms kept on the map: ${JSON.stringify(seeded)}`);
        }

        if (!response.ok) {
            console.error(`Failed to load starting room: ${response.status} ${response.statusText}`);
            return;
        }
        
        const data = await response.json();
        const startingRoomData = data.room;
        
        if (!startingRoomData) {
            console.error('No room data returned for starting room');
            return;
        }
        
        console.log(`✅ Received starting room data from API`);
        
        // Load NPCs for starting room BEFORE creating room visuals
        // This ensures phone NPCs are registered before processInitialInventoryItems() is called
        if (window.npcLazyLoader && startingRoomData) {
            try {
                await window.npcLazyLoader.loadNPCsForRoom(startRoomId, startingRoomData);
                console.log(`✅ Loaded NPCs for starting room: ${startRoomId}`);
            } catch (error) {
                console.error(`Failed to load NPCs for starting room ${startRoomId}:`, error);
                // Continue with room creation even if NPC loading fails
            }
        }

        // respawnCheckpoint or resumeSpawn.room: the start room is not built, but its NPC definitions still register
        // (phone contacts such as a handler live there; they are not re-registered on entry)
        if (gameScenario.startRoom && gameScenario.startRoom !== startRoomId && window.npcLazyLoader) {
            try {
                const sr = await fetch(`/break_escape/games/${gameId}/room/${gameScenario.startRoom}`);
                const sd = sr.ok ? (await sr.json()).room : null;
                if (sd) await window.npcLazyLoader.loadNPCsForRoom(gameScenario.startRoom, sd);
            } catch (error) {
                console.error('Failed to register the start room NPCs for the respawn checkpoint:', error);
            }
        }

        // Headless NPC records (social.characters.*.emailRecord) have no room, so
        // they register here, once, at game start. No-op without a `social` key.
        try {
            window.npcLazyLoader?.registerHeadlessRecords?.(gameScenario);
        } catch (error) {
            console.error('Failed to register headless NPC records:', error);
        }

        // Social influence service (00 S5): only a scenario with social.characters
        // loads it. With no `social` key nothing is imported or installed.
        if (gameScenario.social?.characters && Object.keys(gameScenario.social.characters).length > 0) {
            try {
                const { installSocialInfluence } = await import('../systems/social-influence.js');
                installSocialInfluence({ scenario: gameScenario, dispatcher: window.eventDispatcher });
            } catch (error) {
                console.error('Failed to install the social influence service:', error);
            }
        }

        // A snuffable candle's unlit picture loads before the room is built, so a candle already out is built unlit
        try { await window.candleSnuff?.preloadRoom?.(startingRoomData); } catch (e) { /* cosmetic */ }
        // Art-set props the room's own objects name (art-sets.js); the maps came with the scenario
        try { await window.ArtSets?.preloadRoom?.(startingRoomData); } catch (e) { /* nothing stands in: a missing prop draws as missing, a missing map fails the build */ }
        // Its map, if the preload pass did not bring it (systems/room-maps.js reports a failure)
        try { await ensureRoomMap(startingRoomData, { scene: this }); } catch (e) { console.error('Room map check failed:', e); }
        createRoom(startRoomId, startingRoomData, startingRoomPosition);
        // The start room skips the loader in core/rooms.js, so it gets the same per-room syncs here
        // (UX slice 2a R5 M1: a sign-in PC in the start room had no post-it mark, since
        // installPostitMarks ran before any room existed).
        window.screenStates?.syncRoom?.(startRoomId);
        window.networkLinks?.syncRoom?.(startRoomId);
        window.plantHiding?.syncRoom?.(startRoomId);
        window.dispensers?.syncRoom?.(startRoomId);
        window.compromiseMarks?.syncRoom?.(startRoomId);
        window.postitMarks?.syncRoom?.(startRoomId);
        // A propped door in the start room (slice 9.2 B); restore() covers it when the runner comes later
        window.npcWorkarounds?.syncRoom?.(startRoomId);
        revealRoom(startRoomId);
    } catch (error) {
        console.error('Error loading starting room:', error);
        return;
    }
    
    // Position player in the starting room
    const startingRoom = rooms[startRoomId];
    if (startingRoom) {
        let playerX, playerY;
        // batch 13: a scenario may name where a reloaded player respawns (resumeSpawn, opt-in,
        // e.g. by an awareness kiosk). Null for a fresh game or a scenario without the key.
        if (checkpoint) {
            playerX = startingRoom.position.x + checkpoint.x * TILE_SIZE;
            playerY = startingRoom.position.y + checkpoint.y * TILE_SIZE;
        } else if (resumeAt) {
            playerX = startingRoom.position.x + resumeAt.x * TILE_SIZE;
            playerY = startingRoom.position.y + resumeAt.y * TILE_SIZE;
        } else if (gameScenario.startPosition) {
            playerX = startingRoom.position.x + gameScenario.startPosition.x * TILE_SIZE;
            playerY = startingRoom.position.y + gameScenario.startPosition.y * TILE_SIZE;
        } else {
            playerX = startingRoom.position.x + 160; // Room width / 2 (320/2)
            playerY = startingRoom.position.y + 144; // Room height / 2 (288/2)
        }
        player.setPosition(playerX, playerY);
        console.log(`Player positioned at (${playerX}, ${playerY}) in starting room ${startRoomId}`);
    }
    
    // Set up camera to follow player
    this.cameras.main.startFollow(player);
    
    // Door interactions are now handled by the door sprites themselves
    
    // Set up input handling. Right-click is the punch, so no browser menu
    // over the game. A second touch pointer lets a finger on the canvas keep
    // walking while another presses a HUD button.
    this.input.mouse?.disableContextMenu();
    this.input.addPointer(1);
    // The minigame framework knows the main scene from the start, not only once a starter
    // calls init: closing a minigame frees held touch pointers on this scene, and opening one
    // disables its mouse and keys (slice 7 R5 m2; person-chat from an NPC calls no init).
    if (window.MinigameFramework && !window.MinigameFramework.mainGameScene) {
        window.MinigameFramework.init(this);
    }
    // The person under a screen point, for the tray menu's "talk to them" hint (inventory-menu.js, PQ S8 U1)
    window.npcAtClientPoint = (clientX, clientY) => {
        try {
            const sx = this.scale?.transformX ? this.scale.transformX(clientX) : clientX;
            const sy = this.scale?.transformY ? this.scale.transformY(clientY) : clientY;
            const { x: wx, y: wy } = tapWorldPoint({ x: sx, y: sy }, this.cameras.main);
            // her figure under the tap (opaque pixels, the 2 px slop of a real tap), not just her frame box
            return findNPCsAtPosition(wx, wy).find((s) => opaqueNear(s, wx, wy, tapAlphaAt(this))) || null;
        } catch (e) { return null; }
    };
    // A press on a panel (its X, a choice) is stamped, so only a close it caused arms the
    // world-click guard (core/world-click-guard.js). Once per page, in the capture phase.
    if (!window.__panelPressWatch && typeof document !== 'undefined') {
        window.__panelPressWatch = true;
        document.addEventListener('pointerdown', notePanelPress, true);
        document.addEventListener('click', notePanelPress, true);
    }
    this.input.on('pointerdown', (pointer) => {
        // A repeat tap on a far thing on its way changes nothing
        if (repeatsFarTap(pointer, this)) return;
        lastTapScreen = { x: pointer.x, y: pointer.y, at: Date.now() };
        pendingGateWalk.clear();// any new click replaces a far click on a gate
        pendingTapUse.clear();   // ...and a far tap on an object
        pendingHandoverWalk.clear();   // ...and the overlap hand-over's walk
        pendingNpcTalk.clear();  // ...and a far tap on a person
        pendingPunchReach.clear();  // ...and a far tap on a boss
        pendingDoorUse.clear();  // ...and a far tap on a door
        pendingBodyLine.clear();  // ...and the line owed for a far tap on a body
        window.seating?.cancelPendingSit?.();   // ...and a far tap on a seat (an in-reach cup tap left it armed: m01 touch)
        window.doorWalkDropOnward?.();   // ...and the onward part of a tap past a shut door (door-walk-in.js)
        pendingCoverRepick = null;   // ...and the arrival re-pick when an NPC covered that object
        window.mythosCast?.newTap();   // ...and a walk to cast Mythos
        clearOverlapWalk();   // ...and a far tap on an overlap (overlap plan D2)
        coveredTapRetried = false;   // a new tap may retry a covered far target once
        window.__overlapStand = null; window.__overlapRetried = null;   // the live proofs read these per click
        window.__npcTalkVia = null; window.__npcTalkRetried = null;
        window.__bossPunchStand = null;
        // Check if a minigame is currently running - if so, don't process main game clicks
        if (window.MinigameFramework && window.MinigameFramework.currentMinigame) {
            console.log('Minigame is running, ignoring main game click', {
                currentMinigame: window.MinigameFramework.currentMinigame,
                minigameType: window.MinigameFramework.currentMinigame.constructor.name
            });
            return;
        }
        
        // The press that follows a panel's close (a double-click on the X) must not act on the world under it
        if (swallowWorldPressAfterClose()) { window.endWaitingWalk?.(); return; }
        seatTap.newTap();   // two seat taps count as one after the other only with no other tap between

        // Convert screen coordinates to world coordinates
        // (the zoom term matters: scroll + pointer is only right at zoom 1, B4c D)
        let { x: worldX, y: worldY } = tapWorldPoint(pointer, this.cameras.main);

        // Right-click punches towards the pointer (jab, jab, cross for clicks in
        // a row). Left click and touch always move or interact; touch players
        // punch with the on-screen button (hud.js).
        if (pointer.rightButtonDown()) {
            if (window.isWalkWaiting?.()) stopClickToMove();
            if (window.playerCombat) {
                window.mythosCast?.disarm();   // fists, not Mythos
                window.playerCombat.attack({ x: worldX, y: worldY });
            }
            return;
        }

        // A menu is already open — this tap is meant to dismiss it. Consume it so
        // it doesn't also move the player / trigger another interaction.
        if (isInteractionMenuOpen()) {
            closeInteractionMenu();
            return;
        }

        // A new action ends a walk waiting for someone to move (player.js), so it cannot set off later
        if (window.isWalkWaiting?.()) stopClickToMove();

        // The revolver drawn (systems/player-gun.js, social.deduction.shot only): a person under the tap, picked by the same
        // figure test as below, is shot or (staff) holstered for and talked to, ahead of a door or object behind them.
        // A tap under a person's feet is floor and walks. Doors, objects with nobody in front and a body's search spot
        // return false and go on as today.
        if (window.playerGun?.isDrawn?.()) {
            const gunAlpha = tapAlphaAt(this);
            const gunMod = window.playerGun;
            const framed = findNPCsAtPosition(worldX, worldY);
            const belowFeet = (n) => gunMod.tapBelowFeet?.(n, worldY) === true;
            const people = framed.filter(n => !belowFeet(n) && opaqueNear(n, worldX, worldY, gunAlpha));
            const objectsAtGunTap = findObjectsAtPosition(worldX, worldY);
            const took = gunMod.handleTap(worldX, worldY, {
                people,
                objects: objectsAtGunTap,
                underFeet: framed.some(belowFeet),
                thingUnderTap: objectsAtGunTap.some(o => o.interactable) || !!findDoorAtPosition(worldX, worldY),
                talk: (npc) => actOnTappedNpc(npc, worldX, worldY),
                walk: () => {
                    movePlayerToPoint(worldX, worldY, { onPersonBlocks: sayPersonInWay, outsideProps: true, roll: true });
                    startHoldWalk();
                }
            });
            if (took) return;
        }

        // --- the tap's target, then the seat being got onto, then Mythos ---
        // Before Mythos and the seat test, so all of them see one point (a near miss walked to a printer and only
        // described it, Mythos still armed).
        // A tap 1-2 px off a small object's art (an emergency button, a card) is for that object:
        // snap it to the object's nearest opaque pixel, only when nothing has the tap exactly
        // (an object on its pixels, a door, an NPC figure) so every rule below sees an exact hit.
        {
            const slopAlpha = tapAlphaAt(this);
            const slopFeet = window.player ? playerFeet(window.player) : null;
            const slop = slopAlpha && window.rooms ? smallObjectSlopPoint(worldX, worldY,
                Object.values(window.rooms).flatMap(r => (r && r.objects) ? Object.values(r.objects) : []), {
                    alphaAt: slopAlpha,
                    exactHit: () => findObjectsAtPosition(worldX, worldY).some(o => o.interactable && opaqueAt(o, worldX, worldY, slopAlpha))
                        || !!findDoorAtPosition(worldX, worldY)
                        || findNPCsAtPosition(worldX, worldY).some(n => opaqueNear(n, worldX, worldY, slopAlpha)),
                    eligible: (o) => !isSeatOrSwivel(o) && !o.isSwivelChair && sameRoomFrom(slopFeet, o)
                }) : null;
            if (slop) { worldX = slop.x; worldY = slop.y; }
        }
        // A tap on anything else while still getting on a seat drops the sit (m01 touch): a cup tapped
        // just after a chair must not end sitting down. A tap on that same seat is left to trySit.
        if (window.seating?.isMounting?.()) {
            const seat = window.seating.currentSeat();
            const under = findObjectsAtPosition(worldX, worldY).filter(o => o.interactable);
            const slopAlpha = tapAlphaAt(this);
            const onSeat = under.includes(seat)
                && !under.some(o => o !== seat && opaqueAt(o, worldX, worldY, slopAlpha))
                && !findNPCsAtPosition(worldX, worldY).some(n => opaqueNear(n, worldX, worldY, slopAlpha));
            if (!onSeat) window.seating.standUp();   // while mounting this only cancels: no stand step
        }

        // Mythos armed (systems/mythos-cast.js): a device is cast at, walking into reach first; anything else
        // clickable gets a line. Floor, doors, seats, hostiles and downed people go on as today.
        if (window.mythosCast?.armed?.()) {
            const alpha = tapAlphaAt(this);
            if (window.mythosCast.tapAt({
                objects: findObjectsAtPosition(worldX, worldY),
                npcs: findNPCsAtPosition(worldX, worldY),
                isSeat: isSeatOrSwivel,
                onNpc: (n) => opaqueNear(n, worldX, worldY, alpha),
                onPixels: (o) => opaqueAt(o, worldX, worldY, alpha),
                inReach: (o) => isObjectInInteractionRange(o),
                walk: (o) => walkToObjectThenUse(o, { tap: { x: worldX, y: worldY } }),
                // A person, where the mission casts at people: walked to as a tap on them would, and their talk reach
                walkToPerson: (n) => walkTowardNpc(n, { tap: { x: worldX, y: worldY } }),
                personInReach: (n) => tappedInRange(n)
            })) return;
        }

        // --- end of the armed tap ---

        // A tap goes to the thing under the pointer (tap-pick.js). An in-reach thing acts at once;
        // two or more in reach under or near the tap open the pick-one menu; out of reach, the
        // player only walks (the user's rule: no "walk over and use it" entries).
        // Order (overlap plan D1): a hostile under the tap first (D12); then, outside a fight, a far
        // overlap: two or more things whose own opaque pixels hold the tap, none in reach, walks to
        // a spot where all are in reach and stops (D2); then the in-reach gather (a far object or NPC
        // under the tap drops in-reach things only near it, C3 U3 and UX access finding 6; seats
        // give way to a far object, D6); then a far click on one thing, picked by pixels (D4), or
        // today's NPC, object and door branches. An NPC walking away gives way to an object under
        // the same tap (q55 d). Her figure counts with a 2 px slop (R2 m5); a FAR object of her room
        // drawn above her and opaque at the tap covers her there (R2 M2); an in-reach one does not,
        // so both are in the menu (D5). An in-reach object under the tap on its own pixels drops
        // NPCs not under it (R2 m1).
        const feetAtTap = window.player ? playerFeet(window.player) : null;
        const onPixels = (sprite) => opaqueAt(sprite, worldX, worldY, tapAlphaAt(this));
        const npcOnFigure = (sprite) => opaqueNear(sprite, worldX, worldY, tapAlphaAt(this));
        const sameRoomAsPlayer = (o) => sameRoomFrom(feetAtTap, o);
        const yieldDeps = {
            onPixels,
            npcOnPixels: npcOnFigure,
            hostile: (npc) => !!(npc.npcId && window.npcHostileSystem?.isNPCHostile?.(npc.npcId)),
            isSeat: (o) => !!window.seating?.isSeat(o),
            sameRoom: sameRoomAsPlayer,
            inReach: (o) => isObjectInInteractionRange(o)
        };
        // Every NPC whose frame holds the tap, nearest centre first
        const npcsUnderTap = findNPCsAtPosition(worldX, worldY);
        // Chairs give way to a boss tapped on his figure (EH1 bossreach): he fights among the chairs, and a tap
        // meant for him must not walk the player to a seat behind him. Other objects and doors keep the tap.
        const bossAtTap = npcsUnderTap.some(n => yieldDeps.hostile(n) && bossCanBePunched(n) && sameRoomAsPlayer(n) && npcOnFigure(n));
        const chairYields = (o) => bossAtTap && isSeatOrSwivel(o);
        const objectsUnderTap = findObjectsAtPosition(worldX, worldY).filter(o => o.interactable && !o.isSwivelChair && !chairYields(o));
        const objectUnderTap = () => objectsUnderTap.length > 0;
        const tapObjectIds = objectsUnderTap.map(objectIdOf);
        // A hostile under the tap, in the player's room (R4 m4: a frame spills over a shared wall).
        // A tap or E never strikes her (E7): she gets no priority. The gather, objects and doors
        // under the tap all go first (a chased touch player can still tap a door her frame
        // overlaps), and only a tap with nothing else under it gets the "past talking" toast,
        // near or far, never a walk into melee. A boss out of punch reach is the exception:
        // the tap walks to a spot a punch lands from (walkToPunchReach, EH1 bossreach).
        const hostileAtTap = npcsUnderTap.find(n => yieldDeps.hostile(n) && sameRoomAsPlayer(n)
            && (isObjectInInteractionRange(n) || npcOnFigure(n))) || null;
        // In a fight the overlap walk and the pixel pick (D4) are off and menus do not hold keys
        const fight = !!hostileAtTap || roomHasActiveHostile();
        // An NPC flagged keepsTap, tapped on her own figure where she is drawn above an object (m08
        // Nightshade in front of a locker), takes the tap near or far, ahead of the object rules below
        // (tap-pick.js keepsTapNpc). Unflagged NPCs keep the default: the object wins (objectOverNpcs).
        {
            const keepAlpha = tapAlphaAt(this);
            const keeper = keepsTapNpc({
                npcsUnderTap, objectsUnderTap, doorUnderTap: findDoorAtPosition(worldX, worldY)
            }, {
                keepsTap: (n) => !!(n.npcId && window.npcManager?.getNPC?.(n.npcId)?.keepsTap === true),
                onFigure: (n) => opaqueAt(n, worldX, worldY, keepAlpha, { unreadable: false }),
                onPixels: (o) => opaqueAt(o, worldX, worldY, keepAlpha),
                hostile: (n) => yieldDeps.hostile(n) || npcTalkMute(n.npcId),
                ko: (n) => !!(n.npcId && window.npcHostileSystem?.isNPCKO?.(n.npcId)),
                sameRoom: sameRoomAsPlayer
            });
            if (keeper) {
                window.__test?.recordTapPick?.({ worldX, worldY, pointerX: pointer.x, pointerY: pointer.y,
                    candidates: [], far: { objects: [], npcs: [] }, shown: [], keepsTap: keeper.npcId || null });
                actOnTappedNpc(keeper, worldX, worldY);
                return;
            }
        }
        // A tap passes over a hostile person (E7) and one with no conversation and no lines (npcTalkMute): neither is
        // walked to for a talk, so what is behind them, or plain movement, takes the tap
        const passedOver = (n) => yieldDeps.hostile(n) || npcTalkMute(n.npcId);
        let onlyHit = null;
        let farFirst = null;
        {
            if (!fight) {
                const alphaAt = tapAlphaAt(this);
                const { allHits, menuHits } = pixelHits({
                    objectsUnderTap: findObjectsAtPosition(worldX, worldY), npcsUnderTap, doorUnderTap: findDoorAtPosition(worldX, worldY)
                }, {
                    // Strict: a sprite whose alpha cannot be read is never a pixel hit (D3)
                    onPixels: (s) => opaqueAt(s, worldX, worldY, alphaAt, { unreadable: false }),
                    npcOnFigure: (s) => opaqueNear(s, worldX, worldY, alphaAt, undefined, { unreadable: false }),
                    sameRoom: sameRoomAsPlayer,
                    isSeat: isSeatOrSwivel,
                    givesWay: (npc) => npcGivesWay(window.player, npc, tapObjectIds),
                    hostile: passedOver,
                    stackKey: hitStackKey
                });
                // D1 rule 3: a far overlap. Walk to where every hit is in reach and stop; the next
                // click there opens the menu. No menu and nothing used on arrival. When no walkable
                // cell reaches every hit there is nothing to wait for: it is one far click on the
                // topmost hit, walked to and used on arrival like any far click (orchestrator
                // decision, handover 3 item 2).
                let noJoint = false;
                // One far object under only NPCs (a nurse over a wall pump) is a tap on the object,
                // unless a seated NPC drawn above it keeps the tap for her.
                const farCover = !menuHits.some(inReachNow);
                const seatedOver = farCover ? seatedNpcOverObject(menuHits, npcIsSeated, isSeatOrSwivel) : null;
                const objOverNpcs = farCover && !seatedOver ? objectOverNpcs(menuHits, isSeatOrSwivel, npcIsSeated) : null;
                if (seatedOver) {
                    onlyHit = seatedOver;
                } else if (objOverNpcs) {
                    onlyHit = objOverNpcs;
                    pendingCoverRepick = { x: worldX, y: worldY, scene: this, pointer };
                } else if (menuHits.length > 1 && !menuHits.some(inReachNow)) {
                    const standDeps = { ...standPointDeps(window.player), inReachFrom, reachSpan: overlapReachSpan, doorRange: DOOR_INTERACTION_RANGE, occupied: standsInsideNpc, pathClear: lineClearFromFeet };
                    // Margins 12, 8, 4, 0 over walkable cells
                    const joint = overlapStandPoint(menuHits, { x: worldX, y: worldY }, window.player, standDeps);
                    if (joint) {
                        if (!feetWithin(joint, ARRIVAL_THRESHOLD)) {
                            movePlayerToPoint(joint.x, joint.y, { avoidNpcs: true });
                            overlapRetry = { stand: joint, used: false };
                            window.__overlapStand = { stand: joint, joint: true };   // read by the live proofs
                            pendingOverlapWalk.arm(menuHits, Date.now());
                            return;
                        }
                        // The feet are already within the 8 px arrival of the stand point with nothing in
                        // reach (a second click after the walk ended short): one step past it, else the
                        // far click on the topmost hit. Never a toast and a dead end (review R2 M1)
                        overlapRetry = { stand: joint, used: false };
                        const step = overlapRetryNext(menuHits);
                        if (step) {
                            overlapRetry.used = true;
                            overlapRetry.stepAt = Date.now();
                            window.__overlapStand = { stand: joint, joint: true };
                            window.__overlapRetried = { from: playerFeet(window.player), to: step };
                            movePlayerToPoint(step.x, step.y, { avoidNpcs: true });
                            pendingOverlapWalk.arm(menuHits, Date.now());
                            return;
                        }
                        overlapRetry = { stand: null, used: false };
                    }
                    noJoint = true;
                    window.__overlapStand = { stand: joint || null, joint: false };   // read by the live proofs
                }
                if (!objOverNpcs && !seatedOver) onlyHit = noJoint ? menuHits[0] : soleHit({ allHits }, isSeatOrSwivel);   // D4, used when nothing in reach takes the tap
            }
            const { farObjects, farNpcs: farNpcsAll } = farUnderTap({ objectsUnderTap, npcsUnderTap }, {
                inReach: (o) => isObjectInInteractionRange(o),
                isSeat: (o) => !!window.seating?.isSeat(o),
                sameRoom: sameRoomAsPlayer,
                npcOnFigure,
                givesWay: (npc) => npcGivesWay(window.player, npc, tapObjectIds)
            });
            // A far hostile never takes the tap from what is near it: she is only toasted, below
            const farNpcs = farNpcsAll.filter(n => !passedOver(n));
            // Only a far object hides her: an in-reach one over her shares the menu (D5)
            const farObjectsUnderTap = objectsUnderTap.filter(o => !isObjectInInteractionRange(o));
            // A chair with someone seated on it, tapped on her figure, is for her (interaction-reach.js occupantUnderTap)
            const koSys = window.npcHostileSystem;
            const seatTakenByNpc = (obj) => !!occupantUnderTap(obj, npcsUnderTap, { npcOnFigure, isKo: (n) => !!(koSys && n.npcId && koSys.isNPCKO(n.npcId)) });
            const tapTests = { onPixels, onPixelsNear: npcOnFigure, npcOnFigure, seatTakenByNpc, bodyOnPixels: bodyTapped(worldX, worldY, tapAlphaAt(this)), npcCovered: (npc) => npcYieldsToObject(npc, farObjectsUnderTap, yieldDeps) };
            const nearClick = gatherInteractablesNearClick(worldX, worldY, tapObjectIds, tapTests).filter(c => !(bossAtTap && c.isChair));
            // BL1 seat pick: a tap on the seat you sit on is for it (get off, or the step up), not a menu with the
            // chair beside it or the high note behind it; a tap on a far free seat's own pixels walks to that
            // seat, not onto one in reach only near the tap (tap-pick.js ownSeatPick, farSeatUnderTap)
            const currentSeat = window.seating?.currentSeat?.() || null;
            const ownSeat = ownSeatPick(nearClick, currentSeat);
            if (ownSeat) { (ownSeat.onTap || ownSeat.onSelect)(); return; }
            const farSeat = farSeatUnderTap(nearClick,
                findObjectsAtPosition(worldX, worldY).filter(o => o.interactable && !chairYields(o) && window.seating?.isSeat(o)), {
                    inReach: (o) => isObjectInInteractionRange(o), onPixels, sameRoom: sameRoomAsPlayer, current: currentSeat,
                    taken: (o) => !!window.seating?.seatTaken?.(o), farOthers: [...farObjects, ...farNpcsAll]
                });
            if (farSeat) {
                const use = seatTap.target(farSeat);   // an away worker's seat is a tap on the workstation (seat-station.js)
                if (use !== farSeat) { useObjectInReachOrWalk(use); return; }
                if (walkToObjectThenUse(farSeat, { quietSeat: true })) return;   // no way onto it: today's pick below
            }
            const gathered = tapPickList(nearClick, farObjects, farNpcs,
                npcsUnderTap.some(n => yieldDeps.hostile(n) && sameRoomAsPlayer(n) && npcOnFigure(n)));
            const freshCard = freshCardPick(gathered);   // a written card just dropped is taken back in one tap
            if (freshCard) { freshCard.onSelect(); return; }
            const deskSeat = seatTap.pick(gathered);   // an away worker's seat with its workstation beside it (seat-station.js)
            if (deskSeat) { deskSeat.onTap(); return; }
            if (seatsGiveWay(nearClick.filter(c => !c.hostile), farObjects)) farFirst = farObjects[0];   // D6
            let nearbyInteractables = withoutLeavingNpcsIfObjects(withoutChairsIfOthers(gathered));
            if (nearbyInteractables.length && nearbyInteractables.every(c => c.leavingNpc) && objectUnderTap()) {
                nearbyInteractables = [];
            }
            // Test bridge only (window.__test.lastTapPick): what this tap gathered and showed. No production global.
            const tapBridge = window.__test;
            if (tapBridge && typeof tapBridge.recordTapPick === 'function') {
                const cam = this.cameras.main;
                tapBridge.recordTapPick({
                    worldX, worldY, pointerX: pointer.x, pointerY: pointer.y,
                    scrollX: cam.scrollX, scrollY: cam.scrollY, zoom: cam.zoom ?? 1,
                    candidates: nearClick.map(c => ({
                        label: c.label, id: c.entityId ?? null, kind: c.kind ?? null,
                        underTap: c.underTap ?? null, onObjectPixels: c.onObjectPixels ?? null, onObjectNear: c.onObjectNear ?? null,
                        inBounds: c.inBounds ?? (c.isObject ? c.underTap : null), leavingNpc: c.leavingNpc ?? null, isNpc: !!c.isNpc, frameOnly: c.frameOnly ?? null
                    })),
                    far: { objects: farObjects.map(o => o.scenarioData?.id || o.name || null), npcs: farNpcs.map(n => n.npcId || null) },
                    shown: nearbyInteractables.map(c => c.label)
                });
            }
            if (nearbyInteractables.length > 1) {
                // Opening the menu stops a walk under way (D13), outside a fight
                if (!fight) stopClickToMove();
                showTapMenu(nearbyInteractables, pointer, { fight, scene: this });
                return;
            }
            // Exactly one in-reach interactable near the tap: act on it directly, with the same
            // tap slop as the menu, so a small item need not be hit exactly.
            if (nearbyInteractables.length === 1) {
                const one = nearbyInteractables[0];
                // Unless it is a person standing beside a body that was tapped: on to the body branch
                if (!(one.kind === 'npc' && tapYieldsToBody(one.sprite, worldX, worldY, tapAlphaAt(this)))) {
                    (one.onTap || one.onSelect)();
                    return;
                }
            }
        }

        // The NPC under the tap: the one far thing hit on its pixels when that is an NPC (D4); else
        // the nearest frame, as before. A hostile is not one of them: she is handled last, after
        // objects and doors (E7). One walking away from the player gives way to an interactable
        // object under the same tap (q55 d).
        let npcAtPosition = null;
        let yieldTo = null;
        if (onlyHit) {
            npcAtPosition = onlyHit._isNPC ? onlyHit : null;
        } else {
            npcAtPosition = npcsUnderTap.find(n => !passedOver(n) && !tapYieldsToBody(n, worldX, worldY, tapAlphaAt(this))) ?? null;
            if (npcAtPosition && objectUnderTap() && npcGivesWay(window.player, npcAtPosition, tapObjectIds)) {
                npcAtPosition = null;
            }
            // An object drawn over her where the tap is, or a tap on the empty part of her frame
            // over an object, is for the object (code review R1 m3; tap-pick.js). The object she
            // gives way to goes first in the object branch below (R2 n5).
            yieldTo = npcAtPosition ? npcYieldTarget(npcAtPosition, objectsUnderTap, yieldDeps) : null;
            if (yieldTo) npcAtPosition = null;
        }
        if (npcAtPosition) {
            actOnTappedNpc(npcAtPosition, worldX, worldY);
            return;
        }
        
        // Check for objects at the clicked position
        const objectsAtPosition = onlyHit?.doorProperties ? [] : findObjectsAtPosition(worldX, worldY).filter(o => !chairYields(o));
        
        if (objectsAtPosition.length > 0) {
            const player = window.player;
            if (player) {
                // Rooms overlap by their wall rows, so the tap can land on objects of two
                // rooms. Offer the ones in the player's own room first (stable, so depth
                // order is kept within each group): an object of another room is never
                // interactable from here, and would otherwise swallow the tap and walk away.
                const feet = playerFeet(player);
                // Only when something here is in reach: a tap on a far spot keeps depth order, so
                // this never changes where the player walks to.
                if (objectsAtPosition.some(o => isObjectInInteractionRange(o))) {
                    objectsAtPosition.sort((a, b) => (sameRoomFrom(feet, b) ? 1 : 0) - (sameRoomFrom(feet, a) ? 1 : 0));
                }
                // A takeable item under the tap comes before a chair drawn above it, so a far
                // tap on a stick under a chair walks to the stick, not the seat (USB R3 m1)
                const ordered = takeablesBeforeChairs(objectsAtPosition, o => !!o.isSwivelChair || !!window.seating?.isSeat(o));
                // First: the one far thing hit on its pixels (D4), then a far object an in-reach seat
                // gives way to (D6), then the object an NPC gives way to (R2 n5)
                const lead = (onlyHit && !onlyHit._isNPC && !onlyHit.doorProperties ? onlyHit : null) || farFirst || yieldTo;
                const tapOrder = lead ? [lead, ...ordered.filter(o => o !== lead)] : ordered;
                for (const obj of tapOrder) {
                    if (obj.interactable && window.handleObjectInteraction) {
                        // An away worker's seat on a seatTapUses desk is a tap on the workstation: its own reach,
                        // walk and use from here on (seat-station.js; a second tap on the seat sits)
                        const use = seatTap.target(obj);
                        if (isObjectInInteractionRange(use)) {
                            // Object is in range - face toward it then interact directly.
                            // Click always targets the clicked object; no direction-based selection.
                            useObjectInReach(use);
                        } else if (use.isSwivelChair && !window.seating?.isSeat(use)) {
                            // Swivel props (trolleys, carts): move onto the clicked position.
                            movePlayerToPoint(worldX, worldY, { onPersonBlocks: sayPersonInWay });
                        } else if (!sameRoomFrom(feet, use) && tapThroughShutDoor(worldX, worldY, use)) {
                            // An object of the next room (never usable from this side of the wall) past a
                            // shut, unlocked door: through the door, then walked to and used (door-tap-through.js)
                        } else {
                            // Object is out of range - walk until it's within reach, then use it
                            walkToObjectThenUse(use, { tap: { x: worldX, y: worldY } });
                        }
                        return; // Handled (either interact or move)
                    }
                }
            }
        }
        
        // Check for door sprites at the clicked position.
        // Doors are not in room.objects, so they fall through the object check above and
        // would otherwise cause the player to walk straight into the wall.
        const doorAtPosition = onlyHit?.doorProperties ? onlyHit : findDoorAtPosition(worldX, worldY);
        if (doorAtPosition) {
            const player = window.player;
            // Whoever holds an own-room door open is drawn over it: a tap on them is for them
            const holder = doorGates.ownRoomHolder?.(doorAtPosition);
            const person = holder && npcsUnderTap.find(n => n.npcId === holder && npcOnFigure(n));
            if (person) {
                actOnTappedNpc(person, worldX, worldY);
                return;
            }
            if (player) {
                // An open gate the player may pass: walk through it, near or far, as a
                // click on an open ordinary door does. Its own click (doors.js) says nothing
                // for an open gate, and a refused one still refuses (door-gates.js).
                const through = doorGates.walkThroughTarget(doorAtPosition, playerFeet(player));
                const distance = Phaser.Math.Distance.Between(
                    player.x, player.y,
                    doorAtPosition.x, doorAtPosition.y
                );
                if (through && distance <= DOOR_INTERACTION_RANGE) {
                    movePlayerToPoint(through.x, through.y, { onPersonBlocks: sayPersonInWay });
                    return;
                }

                if (distance > DOOR_INTERACTION_RANGE) {
                    // A far click on an open gate walks to the near side first and goes on
                    // through only if the gate still lets him by on arrival (pending-gate-walk.js):
                    // a passing guard's hold can end on the way (code review R1 m2)
                    if (through) pendingGateWalk.arm(doorAtPosition, Date.now());
                    walkToDoor(doorAtPosition);
                }
                // In range: the scene handler owns door clicks (D10; the zone only shows the cursor)
                else if (window.handleDoorInteraction) window.handleDoorInteraction(doorAtPosition);
                return;
            }
        }

        // A hostile under the tap with nothing else under it: the "past talking" toast, no punch and
        // no walk into melee, near or far (E7). Objects and doors above took the tap first.
        // A boss (hostile.bossBar) is the one exception (EH1 bossreach): a tap on his figure from out of
        // punch reach walks the player to the nearest spot a punch lands from, with no toast; in punch
        // reach it is the same as any hostile (faced, the toast, no punch). A tap or arrow key cancels it.
        // Only a tap on her figure: a tap on the empty part of her 80 px frame falls through to
        // normal movement, so a chased player can still tap the ground beside or behind her to flee.
        // (isObjectInInteractionRange includes interactionLineClear, the same test
        // tryInteractWithNPC makes, so the in-reach branch never returns silently.)
        const hostileOnFigure = npcsUnderTap.find(n => yieldDeps.hostile(n) && sameRoomAsPlayer(n) && npcOnFigure(n)) || null;
        if (hostileOnFigure) {
            if (bossCanBePunched(hostileOnFigure) && !bossPunchLandsNow(hostileOnFigure)) {
                walkToPunchReach(hostileOnFigure);
            } else if (isObjectInInteractionRange(hostileOnFigure) || isBossNpc(hostileOnFigure)) {
                const centre = npcReachCentre(hostileOnFigure);
                facePlayerToward(centre.x, centre.y);
                // A boss in punch reach can be past talk range (a big body): still say why nothing opened
                if (!window.tryInteractWithNPC?.(hostileOnFigure)) window.showPastTalkingToast?.(hostileOnFigure.npcId);
            } else if (hostileOnFigure.npcId) {
                window.showPastTalkingToast?.(hostileOnFigure.npcId);
            }
            return;
        }

        // Check if player movement should be prevented (e.g., clicking on interactable items)
        if (window.preventPlayerMovement) {
            return;
        }

        // A tap on an unsearched body from out of reach is a far tap on its "Search <name>" spot (body-search.js):
        // walked to, then searched, with no line of its own
        const downed = downedUnderTap(npcOnFigure);
        const searchSpot = downed && window.bodySearch?.spot?.(downed.npcId);
        if (searchSpot) {
            if (!walkToObjectThenUse(searchSpot, { tap: { x: worldX, y: worldY } })) tapWalkStoppedShort(searchSpot);
            return;
        }

        // A downed body with a scenario koLine (a tide creature) says it when tapped; the walk below still happens
        window.sayDownedLine?.(window.rooms?.[window.currentPlayerRoom]?.npcSprites, (n) => !isGone(n) && npcOnFigure(n));
        // Anyone else knocked out gets "Out cold." (combat-input.js): now if in talk reach, else when the walk gets there
        if (downed && tappedInRange(downed)) window.sayOutCold?.(downed);
        else if (downed) pendingBodyLine.arm(downed, Date.now());

        // No interactable objects found or player out of range - allow movement.
        // Begin hold-to-walk tracking: if the button stays held, the player will
        // continuously walk toward the live cursor position (see updateHoldWalk).
        // A tap inside an open doorway walks on through it (an open door has no sprite to tap)
        const doorwayThrough = window.player
            ? openDoorwayWalkThrough(window.pathfindingManager?.openDoorways, { x: worldX, y: worldY }, playerFeet(window.player))
            : null;
        // A person who still holds the way once the walk gives up gets the same words an object tap
        // has (tapWalkBlocked); player.js says it only when a person is against him (BL1).
        if (doorwayThrough) {
            movePlayerToPoint(doorwayThrough.x, doorwayThrough.y, { onPersonBlocks: sayPersonInWay });
            return;
        }
        // A tap on the back wall of his own room walks to the foot of that wall, not out of a door to
        // the room whose floor lies under the wall (back-wall-tap.js). Before the shut-door tap below.
        const wallFoot = window.player
            ? backWallFoot({ x: worldX, y: worldY }, playerFeet(window.player), window.rooms, window.pathfindingManager)
            : null;
        if (wallFoot) {
            movePlayerToPoint(wallFoot.x, wallFoot.y, { onPersonBlocks: sayPersonInWay, roll: true });   // open floor: a swivel rider rolls
            startHoldWalk();
            return;
        }
        // A spot in the next room past a shut door that is not locked: a tap on that door, near or far,
        // and on through it to the spot (door-tap-through.js). No hold-to-walk for this tap.
        if (tapThroughShutDoor(worldX, worldY)) return;
        // Open floor: a swivel rider rolls there in this room; every other tap walk stands him up (seating.js onMoveIntent)
        movePlayerToPoint(worldX, worldY, { onPersonBlocks: sayPersonInWay, outsideProps: true, roll: true });
        startHoldWalk();
    });

    // Releasing the press ends continuous hold-to-walk. pointerupoutside covers
    // the case where the release happens off-canvas.
    this.input.on('pointerup', () => stopHoldWalk());
    this.input.on('pointerupoutside', () => stopHoldWalk());
    
    // Initialize inventory
    initializeInventory();
    
    // Process initial inventory items
    processInitialInventoryItems();
    // A held foothold whose link item is missing from the tray gets it back (slice 9.3a)
    networkLinks.restoreHandles();
    
    // Initialize HUD with interaction mode toggle AFTER inventory is ready
    window.playerHUD = createPlayerHUD(this);
    window.playerHUD.create();
    createInfoLabel();
    
    // Initialize sound manager - reuse the instance created in preload()
    if (window.soundManagerPreload) {
        // Reuse the sound manager that was created in preload
        window.soundManagerPreload.initializeSounds();
        window.soundManager = window.soundManagerPreload;
        delete window.soundManagerPreload; // Clean up temporary reference
    } else {
        // Fallback in case preload didn't run properly
        const soundManager = new SoundManager(this);
        soundManager.preloadSounds();
        soundManager.initializeSounds();
        window.soundManager = soundManager;
    }
    console.log('🔊 Sound Manager initialized');
    // Lodge loops download only when this scenario's rooms name them (no-op for other missions)
    window.soundManager.loadLoopsForRooms?.(window.gameScenario?.rooms, window.gameScenario?.startRoom);
    
    // Show introduction
    introduceScenario();

    // Check if tutorial should be shown
    checkAndShowTutorial();

    // Initialize physics debug display (visual debug off by default)
    if (window.initializePhysicsDebugDisplay) {
        window.initializePhysicsDebugDisplay();
    }

    // Wire scenario-defined music events before emitting game_loaded so that
    // e.g. the 'game_loaded' → 'cutscene' playlist trigger is already registered.
    // Set for every scenario, with or without `music`, so one never keeps another's choice
    setScenarioVoiceDuck(gameScenario);
    if (gameScenario?.music) {
        initScenarioMusicEvents(gameScenario);
    }

    // Emit game_loaded event to trigger event-based timed conversations/messages
    // When the world was ready: the screen_shake action (apply-actions.js) drops shakes asked for
    // before this or just after it, so a mapping that replays on a reload does not shake again.
    window.gameLoadedAt = Date.now();
    if (window.eventDispatcher) {
        window.eventDispatcher.emit('game_loaded', {
            timestamp: Date.now(),
            startRoom: gameScenario.startRoom
        });
        console.log('📢 Emitted game_loaded event');
    }

    // Room preload: build the rooms joined to this one by unlocked doors, dormant, one at a time.
    // Off unless the scenario or ?preload=1 turns it on, so every other game is unchanged.
    window.roomWake?.install?.();   // wake on door open (S3b); does nothing unless preload is on
    if (window.roomPreload?.plans?.() && typeof window.loadRoom === 'function') {
        window.roomPreload.previewFrom([startRoomId], { load: (id) => window.loadRoom(id, { preview: true }) })
            .catch((e) => console.error('Room preload plan failed:', e));
    }

    // [Phase 5] Initialize scenario timer UI (countdown widget for event timers)
    if (gameScenario?.timers && gameScenario.timers.length > 0) {
        window.scenarioTimerUI = new ScenarioTimerUI(this, gameScenario);
        console.log(`⏱️ Scenario timer UI initialized with ${gameScenario.timers.length} timer(s)`);
    } else if (ScenarioTimerUI) {
        // Even if no timers in scenario, create UI (will hide until timers are added)
        window.scenarioTimerUI = new ScenarioTimerUI(this, { timers: [] });
    }

    // Before the dispatcher: a reload replays the tints of its fired timers as it is built
    installObjectTints();

    // [Phase 5] Initialize scenario timer dispatcher (fires timers and dispatches events)
    if (gameScenario?.timers && gameScenario.timers.length > 0) {
        // Always counts from the game clock's start, so every clock reader (HUD timers,
        // mail, command board, needs, ransom note) agrees however long this page took to
        // load. The saved block only carries fired, cancelled and started state. With no
        // game clock the dispatcher falls back to its own saved elapsed time.
        const savedTimers = gameScenario.savedScenarioClock?.timers || null;
        // ProgressBarTimers (the fill of "progressBar" timers) is passed in, not imported by the dispatcher
        window.scenarioTimerDispatcher = ScenarioTimerDispatcher.forGame(gameScenario, window.gameClock, savedTimers, gameScenario.savedScenarioClock?.elapsedMs, ProgressBarTimers);
        console.log(`⏱️ Scenario timer dispatcher initialized`);
    }

    // Toasts a Respawn reload carried over (systems/notifications.js)
    window.restoreKnockoutToasts?.();

    // Store game reference globally
    window.game = this;
    // Title screen is self-managing: it observes #loading and closes via its own
    // safety timer once loading is done (see title-screen-minigame.js).
}

/**
 * Check if tutorial should be shown and display it if needed
 */
async function checkAndShowTutorial() {
    // Not over replayed credits (ui/load-gates.js)
    if (!shouldShowTutorialPrompt(window.breakEscapeConfig, window.gameScenario)) return;

    const tutorialManager = getTutorialManager();
    const isBlocked = (capped) => openingScreenUp(window, { ignoreFlags: capped });

    // The scenario's casebook steps (tutorial.casebook; null without one). Their tracker watches
    // from now, so an opening chat that ends on the casebook and its key has done those two steps.
    const casebookCfg = tutorialCasebook.casebookConfig(window.gameScenario);
    if (casebookCfg) tutorialCasebook.startTracker(window, casebookCfg);
    const basicsSettled = tutorialManager.hasCompletedTutorial() || tutorialManager.hasDeclinedTutorial();
    const plan = tutorialCasebook.planRun(window, casebookCfg, basicsSettled);

    if (plan === 'resume') {
        // Under way when the page went: carry on with no prompt, once the opening screens are clear
        await tutorialManager.waitUntilClear(isBlocked);
        if (!tutorialManager.active) tutorialManager.start(() => {}, { casebookOnly: basicsSettled });
        return;
    }
    if (plan === 'prompt') {
        // The basics are settled (perhaps in another game): ask about the casebook steps alone, once a game
        const wantsCasebook = await tutorialManager.showTutorialPrompt({ delayMs: 1000, isBlocked, words: casebookCfg.prompt });
        if (wantsCasebook) tutorialManager.start(() => {}, { casebookOnly: true });
        else tutorialCasebook.markDeclined(window);
        return;
    }
    // Don't show tutorial if already completed or declined
    if (plan === 'none' || basicsSettled) {
        return;
    }

    // Ask if player wants tutorial, after a second for the game to settle, and then only once
    // the opening cutscene, title screen and Mission Brief have closed (openingScreenUp). The
    // prompt counts as open from now, so sight challenges hold through the wait too
    // (npc-sight-challenge.js).
    const wantsTutorial = await tutorialManager.showTutorialPrompt({ delayMs: 1000, isBlocked: (capped) => openingScreenUp(window, { ignoreFlags: capped }) });
    // "No" to the whole tutorial is "no" to the casebook steps as well
    if (!wantsTutorial && casebookCfg) tutorialCasebook.markDeclined(window);

    if (wantsTutorial) {
        // Start the tutorial
        tutorialManager.start(() => {
            console.log('Tutorial completed');
        });
    }
}

// Update function - main game loop. Phaser calls it with (time, delta); delta is the
// loop's smoothed frame step, the same one the physics world moves bodies by.
export function update(time, delta) {
    // Safety check: ensure player exists before running updates
    if (!window.player) {
        return;
    }
    
    // Update player movement
    updatePlayerMovement();
    window.seating?.afterPlayerMovement();
    
    // Update player room (check for room transitions)
    updatePlayerRoom();

    // KO wake grace: the clock starts on the first frame no minigame (title card, chat) blocks attacks
    if (window.koWakeGrace?.pending && !minigameBlocksAttacks()) startWakeGrace(window, Date.now());

    // Update NPC behaviors
    if (window.npcBehaviorManager) {
        window.npcBehaviorManager.update(this.time.now, this.time.delta);
    }
    // NPC needs: fixed-step ticks off the frame step the walks use (paused on the VM), so a
    // slow frame rate slows decisions and walks together and a walk deadline cannot pass
    // while the walker has hardly moved
    window.npcNeedsSystem?.update(delta);

    // NPCs with los.challengeOnSight react when the player walks into their sight
    // (not while the player is on the VM: R13, vm-context-pause.js)
    if (!window.isVmContextActive?.()) {
        sightChallengeWatcher.update(Date.now());
    }

    // Gate doors open as their NPCs near them and shut after the hold window
    doorGates.update(Date.now());
    // A far click on an open gate: walked through only if it is still open on arrival
    pendingGateWalk.update(Date.now());
    // A far tap on an object: used once the walk there ends in reach
    pendingTapUse.update(Date.now());
    pendingHandoverWalk.update(Date.now());
    pendingBodyLine.update(Date.now());   // a far tap on a knocked-out person
    // A far tap on a person: she is talked to once the walk there ends in reach
    pendingNpcTalk.update(Date.now());
    // A far tap on a boss: faced once the walk ends where a punch lands
    pendingPunchReach.update(Date.now());
    // A far tap on a door: it is opened once the walk there ends in reach
    pendingDoorUse.update(Date.now());
    // A far tap on an overlap: says why when the walk ends with nothing in reach
    pendingOverlapWalk.update(Date.now());
    // An open pick-one menu: greys entries whose target went, closes on a room change or fight
    tickInteractionMenu(Date.now());
    // ca16 M-1: floating labels over the receptacles a held item can go into
    tickReceptacleLabels();

    // Where the player and NPCs have been, for "walking away" (q55 d, interaction-reach.js)
    walkAwayTracker.sample(window.player, allNpcSprites, Date.now());

    // [Phase 5] Update scenario timers (fire timers and dispatch events)
    if (window.scenarioTimerDispatcher) {
        window.scenarioTimerDispatcher.update(Date.now());
    }

    // Behind-the-wall fade: after every writer of room-object alpha, before lighting reads its factors.
    // this.time.delta does not exist (Clock has no delta), so pass only this.time.now.
    window.behindWallFade?.update(this.time.now);
    window.updateWallTopBand?.();
    // "through" side walls: the cap and cut over a sloped doorway go see-through while someone crosses (doors.js)
    window.updateSideWallThrough?.(this.time.now, allNpcSprites);

    if (window.lightingSystem) {
        window.lightingSystem.update(this.time.now);
    }

    // Atmosphere effects (EH2): one hook, outside the lighting gate. A no-op unless the scenario opts in.
    window.atmosphere?.update(this.time.now, delta);

    // Update NPC LOS visualizations if enabled
    if (window.npcManager && window.npcManager.losVisualizationEnabled) {
        window.npcManager.updateLOSVisualizations(this);
    }

    // Check for object interactions
    checkObjectInteractions.call(this);

    // Update combat feedback systems
    if (window.damageNumbers) {
        window.damageNumbers.update();
    }
    if (window.attackTelegraph) {
        window.attackTelegraph.update();
    }
    if (window.npcHealthBars) {
        window.npcHealthBars.update();
    }
    if (window.bossBar) {
        window.bossBar.update();
    }
    if (window.npcInfluencePips) {
        window.npcInfluencePips.update();
    }
    // Under the KNOCKED OUT screen: no fight marks behind its text (after the redraws above)
    window.gameOverScreen?.hideFightMarks();
    if (window.playerHUD) {
        window.playerHUD.update();
    }

    // Check for player bump effect when walking over floor items
    if (window.createPlayerBumpEffect) {
        window.createPlayerBumpEffect();
    }
    
    // Check for plant bump effect when player walks near animated plants
    if (window.createPlantBumpEffect) {
        window.createPlantBumpEffect();
    }
    
    // Update swivel chair rotation based on movement
    if (window.updateSwivelChairRotation) {
        window.updateSwivelChairRotation();
    }
    
    updateInfoLabel();

    // Bluetooth device scanning is now handled by the minigame when active
}

// Bluetooth scanning is now handled by the minigame

// Helper functions

// Find all objects at a given world position
function findObjectsAtPosition(worldX, worldY) {
    const objectsAtPosition = [];
    
    // Check all rooms for objects at the given position
    Object.entries(window.rooms).forEach(([roomId, room]) => {
        if (room.objects) {
            Object.values(room.objects).forEach(obj => {
                if (obj && obj.active && obj.visible) {
                    // Check if the click is within the object's bounds (getBounds, as the
                    // tap's pick list measures them, so scale counts in both)
                    let b = null;
                    try { b = obj.getBounds(); } catch (e) { b = null; }
                    if (!b) {
                        b = { left: obj.x - obj.width * obj.originX, right: obj.x + obj.width * (1 - obj.originX),
                              top: obj.y - obj.height * obj.originY, bottom: obj.y + obj.height * (1 - obj.originY) };
                    }
                    if (worldX >= b.left && worldX <= b.right &&
                        worldY >= b.top && worldY <= b.bottom) {
                        objectsAtPosition.push(obj);
                    }
                }
            });
        }
    });
    
    // Topmost first: by depth, then the one drawn later (tap-pick.js drawnAbove)
    objectsAtPosition.sort(drawnAbove);
    
    return objectsAtPosition;
}

// Interaction icons for the disambiguation menu: openHandIcon, jabHandIcon and talkIcon
// come from ui/interaction-menu.js, the one definition the action menu shares.

/**
 * Gather every interactable entity (item, NPC, door) that is both within the
 * player's reach AND close to the tapped point, so the caller can offer a
 * disambiguation menu when more than one is found. Each candidate carries the
 * label/detail text to show and an onSelect handler that performs the interaction.
 *
 * @param {number} worldX - World X coordinate of the tap
 * @param {number} worldY - World Y coordinate of the tap
 * @param {string[]} [tapObjectIds] - ids of the objects under the tap (an NPC leaving one of them gives way)
 * @param {object} [tapTests] - pixel tests for the tap (tap-pick.js); bounds alone when not given
 * @param {function(object): boolean} [tapTests.onPixels] - the tap is on the sprite's opaque pixels (opaqueAt)
 * @param {function(object): boolean} [tapTests.onPixelsNear] - the same with the NPC figure's 2 px slop (opaqueNear)
 * @param {function(object): boolean} [tapTests.npcOnFigure] - the tap is on the NPC's figure, with a
 *   2 px slop (opaqueNear); an NPC is under the tap only there
 * @param {function(object): boolean} [tapTests.npcCovered] - an object of her room drawn above her is
 *   opaque at the tap (npcYieldsToObject): she is not under the tap (code review R2 M2)
 * @returns {Array<{label:string, detail:?string, onSelect:Function}>}
 */
function gatherInteractablesNearClick(worldX, worldY, tapObjectIds = [], tapTests = {}) {
    const { onPixels = null, onPixelsNear = onPixels, npcOnFigure = onPixels, npcCovered = null, seatTakenByNpc = null, bodyOnPixels = false } = tapTests || {};
    const player = window.player;
    if (!player || !window.rooms) return [];

    const TAP_SLOP = TILE_SIZE;            // how close the tap must be to count
    const TAP_SLOP_SQ = TAP_SLOP * TAP_SLOP;
    const DOOR_RANGE_SQ = DOOR_INTERACTION_RANGE * DOOR_INTERACTION_RANGE;
    const candidates = [];

    // True if the tap is inside the sprite's bounds or within TAP_SLOP of its centre.
    const tapHits = (cx, cy, sprite) => {
        try {
            const b = sprite.getBounds();
            if (worldX >= b.left && worldX <= b.right &&
                worldY >= b.top && worldY <= b.bottom) return true;
        } catch (e) { /* graphics fallback — fall through to radial test */ }
        const dx = cx - worldX;
        const dy = cy - worldY;
        return dx * dx + dy * dy <= TAP_SLOP_SQ;
    };

    // True if the tap is inside the sprite's own bounds, not just within the slop (tap-pick.js)
    const hitsBounds = (sprite) => {
        try {
            const b = sprite.getBounds();
            return worldX >= b.left && worldX <= b.right && worldY >= b.top && worldY <= b.bottom;
        } catch (e) { return false; }
    };

    const koSystem = window.npcHostileSystem;
    const doorwaysSeen = new Map();

    Object.values(window.rooms).forEach(room => {
        // Items
        if (room.objects) {
            Object.values(room.objects).forEach(obj => {
                if (!obj.active || !obj.interactable || !obj.visible) return;
                if (!isObjectInInteractionRange(obj)) return;
                // Swivel props (rolling chairs, trolleys) count only when the tap is on their own
                // sprite: the radial slop round their top-left put a chair into the menu for
                // the PC on the desk in front of it (user review 2026-10-16, more chairs swivel).
                // Plants that are hiding spots or host a hidden device are the same: wide, in walking
                // space, origin at the top-left (plant hiding R2 m1).
                // A knocked-out member's search spot (body-search.js) also takes a tap on the body itself, so the drops
                // lying on her do not leave the search out of the pick (join_proof M)
                const body = obj.scenarioData?.type === 'body_search' ? window.bodySearch?.bodyOf?.(obj) : null;
                const onBody = !!body && hitsBounds(body) && (npcOnFigure ? npcOnFigure(body) : true);
                const ownHit = obj.isSwivelChair || obj._hidingSpot || obj._hpOrig ? tapHits(Infinity, Infinity, obj) : tapHits(obj.x, obj.y, obj);
                if (!onBody && !ownHit) return;
                const data = obj.scenarioData || {};
                const name = data.name || obj.name || 'Item';
                const detail = worldObservations(data, resolveObjectField(data, 'observations', obj.observations || null), window.pcSessions);
                // Swivel props that aren't seats are kicked (jab); chairs are sat on, and
                // everything else uses the open-hand interact icon.
                const seat = !!window.seating?.isSeat(obj);
                // Someone sits here and the tap is on her: she takes it, not the chair
                if (seat && seatTakenByNpc && seatTakenByNpc(obj)) return;
                const icon = obj.isSwivelChair && !seat ? jabHandIcon() : openHandIcon();
                candidates.push({
                    label: seat ? `Sit: ${name}` : name,
                    detail,
                    icon,
                    isObject: true,
                    // Here only because the tap is on the lying body: gives way to someone standing over it (tapPickList)
                    viaBody: onBody && !ownHit,
                    isChair: !!obj.isSwivelChair || seat,
                    tooHigh: !!window.highObjects?.outOfReach?.(obj),   // usable only from a chair (withoutChairsIfOthers)
                    fromChair: data.high === true && !window.highObjects?.outOfReach?.(obj),   // and he stands on one (ownSeatPick)
                    underTap: onBody || hitsBounds(obj),
                    // On the object's own pixels: what the player points at (R2 m1)
                    onObjectPixels: onBody || (hitsBounds(obj) && (onPixels ? onPixels(obj) : true)),
                    // The same with the NPC figure's 2 px slop: a prop this near the tap is not dropped for her (R1 m4)
                    onObjectNear: onBody || (hitsBounds(obj) && (onPixelsNear ? onPixelsNear(obj) : true)),
                    // Menu order is topmost first (D14); kind and id name the entry for the bridge
                    depth: obj.depth || 0, inReach: true, kind: 'object', entityId: data.id || obj.objectId || obj.name || null,
                    sprite: obj,
                    onSelect: () => useObjectInReach(obj),
                    // The one pick of a near tap (no menu): an away worker's seat may be for the workstation (seat-station.js)
                    onTap: seat ? () => useObjectInReachOrWalk(seatTap.target(obj)) : null
                });
            });
        }

        // NPCs
        if (room.npcSprites && Array.isArray(room.npcSprites)) {
            room.npcSprites.forEach(sprite => {
                if (!sprite || isGone(sprite) || !sprite.visible || !sprite._isNPC) return;
                if (koSystem && sprite.npcId && koSystem.isNPCKO(sprite.npcId)) return;
                // Her own figure tapped: in reach even from beside the free half of her sofa (TAPPED)
                if (!(npcOnFigure?.(sprite) ? tappedInRange(sprite) : isObjectInInteractionRange(sprite))) return;
                if (!tapHits(sprite.x, sprite.y, sprite)) return;
                if (standsAsideForBody(sprite, bodyOnPixels, npcOnFigure)) return;
                const npc = sprite.npcId && window.npcManager
                    ? window.npcManager.getNPC(sprite.npcId) : null;
                const hostile = koSystem && sprite.npcId && koSystem.isNPCHostile(sprite.npcId);
                const name = npc?.displayName || sprite.npcId || 'Person';
                // Every NPC shows the chat icon. A tap never strikes (E7), and a hostile one is dropped
                // from the pick list (tapPickList); a tap on her alone gets the "past talking" toast.
                candidates.push({
                    label: name,
                    detail: npc?.observations || null,
                    icon: talkIcon(),
                    leavingNpc: npcGivesWay(player, sprite, tapObjectIds),
                    isNpc: true,
                    hostile: !!hostile,
                    noTalk: npcTalkMute(sprite.npcId),
                    underTap: hitsBounds(sprite) && (npcOnFigure ? npcOnFigure(sprite) : true)
                        && !(npcCovered && npcCovered(sprite)),
                    inBounds: hitsBounds(sprite),
                    // Only her empty frame box holds the tap, not the radial slop round her centre (tapPickList)
                    frameOnly: ((sprite.x - worldX) ** 2 + (sprite.y - worldY) ** 2) > TAP_SLOP_SQ,
                    depth: sprite.depth || 0, inReach: true, kind: 'npc', entityId: sprite.npcId || null,
                    sprite,
                    onSelect: () => {
                        facePlayerToward(sprite.x, sprite.y);
                        if (window.getTutorialManager) window.getTutorialManager().notifyPlayerInteracted();
                        if (window.tryInteractWithNPC) window.tryInteractWithNPC(sprite, TAPPED);
                    }
                });
            });
        }

        // Doors
        if (room.doorSprites && Array.isArray(room.doorSprites)) {
            room.doorSprites.forEach(door => {
                if (!door || !door.active || door.scene === null) return;
                if (!door.doorProperties || door.doorProperties.open) return;
                const ddx = door.x - player.x;
                const ddy = door.y - player.y;
                if (ddx * ddx + ddy * ddy > DOOR_RANGE_SQ) return;
                if (!tapHits(door.x, door.y, door)) return;
                // Each room draws its own sprite for a shared N/S doorway, so the two
                // sides of one door can both be in reach: list the doorway once, by the
                // sprite of the room the player is standing in (m09 dressing R2).
                const pairKey = [door.doorProperties.roomId, door.doorProperties.connectedRoom].sort().join('|');
                const seen = doorwaysSeen.get(pairKey);
                if (seen) {
                    if (door.doorProperties.roomId !== window.currentPlayerRoom) return;
                    candidates.splice(candidates.indexOf(seen), 1);
                }
                const entry = {
                    underTap: hitsBounds(door),
                    label: door.doorProperties.door_sign || 'Door',
                    detail: door.doorProperties.locked ? 'Locked' : null,
                    icon: openHandIcon(),
                    depth: door.depth || 0, inReach: true, kind: 'door',
                    entityId: `door:${door.doorProperties.roomId}->${door.doorProperties.connectedRoom}`,
                    sprite: door,
                    onSelect: () => {
                        if (window.handleDoorInteraction) window.handleDoorInteraction(door);
                    }
                };
                doorwaysSeen.set(pairKey, entry);
                candidates.push(entry);
            });
        }
    });

    return candidates;
}

// Someone standing beside a body, not tapped on their own figure: the tap is the body's (tap-pick.js)
function tapYieldsToBody(npc, x, y, alphaAt) {
    return standerYieldsToBody(npc, {
        bodyOnPixels: () => !!downedUnderTap(s => opaqueAt(s, x, y, alphaAt, { unreadable: false })),
        npcOnFigure: (n) => opaqueNear(n, x, y, alphaAt),
        hostile: (n) => !!(n.npcId && window.npcHostileSystem?.isNPCHostile?.(n.npcId)),
        doorUnderTap: () => !!findDoorAtPosition(x, y)
    });
}

// The tap is on a knocked-out person's drawn pixels (and on no door)
function bodyTapped(x, y, alphaAt) {
    return !!downedUnderTap(s => opaqueAt(s, x, y, alphaAt, { unreadable: false })) && !findDoorAtPosition(x, y);
}

// The knocked-out person whose figure the tap is on, if any
function downedUnderTap(onFigure) {
    return allNpcSprites().find(s => s.visible !== false && window.npcHostileSystem?.isNPCKO?.(s.npcId) && onFigure(s)) || null;
}

// Every NPC sprite in every loaded room (the walking-away tracker's samples)
function allNpcSprites() {
    const out = [];
    for (const room of Object.values(window.rooms || {})) {
        if (!Array.isArray(room?.npcSprites)) continue;
        for (const s of room.npcSprites) if (s && !isGone(s)) out.push(s);
    }
    return out;
}

// A far click on an open gate (scene pointerdown): walked through only if the gate still
// lets him by on arrival (systems/pending-gate-walk.js)
const pendingGateWalk = createPendingGateWalk({
    player: () => window.player,
    walkThroughTarget: (door, feet) => doorGates.walkThroughTarget(door, feet),
    moveTo: (x, y) => movePlayerToPoint(x, y),
    isMoving: () => playerIsMoving,
    feet: (p) => playerFeet(p),
    range: DOOR_INTERACTION_RANGE,
    minigameOpen: () => !!window.MinigameFramework?.currentMinigame
});
if (typeof window !== 'undefined') {
    window.__pendingGateWalk = () => pendingGateWalk.get();
    // The test bridge's no-click moves drop it as a click does (scene pointerdown)
    window.__clearPendingGateWalk = () => pendingGateWalk.clear();
    // A tap or E on a gate that is already open and lets him by (doors.js 'leave', 'pass'): walk him through
    // to the far side, as a tap on an open gate does. A tap that opens a shut gate leaves him where he stands.
    // doors.js takes the token when the tap lands; the walk is dropped if anything newer happened since.
    const gateWalkThrough = createGateWalkThrough({
        player: () => window.player,
        walkThroughTarget: (door, feet) => doorGates.walkThroughTarget(door, feet),
        moveTo: (x, y) => movePlayerToPoint(x, y),
        feet: (p) => playerFeet(p),
        range: DOOR_INTERACTION_RANGE,
        busy: () => tapWalkBusy(),
        serial: () => getMoveSerial(),
        walkingTo: (x, y) => isWalkingTo(x, y)
    });
    window.gateWalkToken = () => gateWalkThrough.token();
    window.walkThroughOpenedGate = (door, token) => gateWalkThrough.walk(door, token);
    // A tap past a shut door (tapThroughShutDoor) that then opens for him (doorWalkOpened): walk him to the far
    // side of the doorway, the point a tap inside the open doorway walks to, and on to the tapped thing.
    // A tap on the door alone (doorWalkBegin with no onward spot) opens it and walks nobody.
    const doorwayOf = (door) => {
        const pr = door.doorProperties;
        return pr ? canonicalDoorway({ x: pr.worldX ?? door.x, y: pr.worldY ?? door.y, direction: pr.direction, shared: pr.shared === true }) : null;
    };
    const doorWalkIn = createDoorWalkIn({
        player: () => window.player,
        throughPoint: (door, feet) => {
            const d = doorwayOf(door);
            return d ? openDoorwayWalkThrough([d], { x: d.cx, y: d.cy }, feet) : null;
        },
        inDoorway: (door, point) => {
            const d = doorwayOf(door);
            return !!d && inDoorwayTapZone(d, point);
        },
        // outsideProps: the onward spot is a floor tap's; the doorway's far side is never in a machine
        moveTo: (x, y, onBlocked) => movePlayerToPoint(x, y, { onPersonBlocks: () => {
            if (!onBlocked?.()) window.gameAlert?.("Someone's in the way.", 'info', '', 2500, { low: true });
        }, outsideProps: true }),
        feet: (p) => playerFeet(p),
        range: DOOR_INTERACTION_RANGE,
        busy: () => tapWalkBusy(),
        minigameOpen: () => !!window.MinigameFramework?.currentMinigame,
        serial: () => getMoveSerial(),
        walkingTo: (x, y) => isWalkingTo(x, y),
        isMoving: () => playerIsMoving,   // the onward leg waits for the walk through to end
        isWaiting: () => !!window.isWalkWaiting?.(),
        useOnward: (target) => useTargetPastDoor(target),
        useBlocker: (target) => useBlockingTarget(target)
    });
    // A tap in the next room (tapThroughShutDoor) passes its spot for the door interaction it starts
    window.doorWalkBegin = (door) => doorWalkIn.begin(door, doorTapOnward?.door === door ? doorTapOnward.to : null);
    window.__doorWalkInLast = () => ({ last: doorWalkIn.last(), pending: !!doorWalkIn.get(), carrying: !!doorWalkIn.carrying() });
    window.doorWalkOpened = (door) => doorWalkIn.opened(door);
    window.doorWalkCancel = (door) => doorWalkIn.cancel(door);
    window.doorWalkRetarget = (door, onward) => doorWalkIn.retarget(door, onward, REPEAT_WINDOW_MS);
    window.doorWalkDropOnward = () => doorWalkIn.dropOnward();
    window.doorWalkHeading = () => doorWalkIn.heading();
    window.doorWalkDoor = () => doorWalkIn.get()?.door;
    window.doorWalkOpening = (door) => doorWalkIn.opening(door);
}

// A tap on an away worker's seat that uses their workstation instead (BL1 seat laptop). Live reads only;
// the rule is seat-station.js. The workstation is looked for in the chair's own room.
const seatTap = createSeatTap({
    isSeat: (c) => !!window.seating?.isSeat?.(c),
    seatTaken: (c) => !!window.seating?.seatTaken?.(c),
    currentSeat: () => window.seating?.currentSeat?.() || null,
    chairKey: (c) => c?.objectId || c?.texture?.key || null,   // seating.js chairKey, as _ownChairId is keyed
    stations: (c) => seatRoomStations(c),
    needsHome: (id) => { const h = window.npcManager?.getNPC?.(id)?.needsHome; return typeof h === 'string' ? h : null; },
    postChair: (id, data, chair) => postSeatKey({ post: ownerPost(id, data.id), seats: seatRoomSeats(chair), others: otherNeedsPosts(id),
        sat: window.npcBehaviorManager?.getBehavior?.(id)?._ownChairId || null }),
    leftBy: (objId, npcId) => !!window.workstationState?.leftBy?.(objId, npcId),
    userOf: (objId) => window.workstationState?.presence?.(objId)?.userId || null,
    usable: (s) => !!s && !isGone(s) && s.active !== false && !!s.interactable
});

// The objects of the room that holds `chair`
function seatRoomObjects(chair) {
    for (const room of Object.values(window.rooms || {})) {
        const objs = room?.objects ? Object.values(room.objects) : [];
        if (objs.includes(chair)) return objs;
    }
    return [];
}

// The seatTapUses workstations in the room whose objects hold `chair`
function seatRoomStations(chair) {
    return seatRoomObjects(chair).filter(o => o?.scenarioData?.seatTapUses === true).map(o => ({ sprite: o, data: o.scenarioData }));
}

// The seats of that room, keyed as seating.js keys _ownChairId, with their feet (bottom centre)
function seatRoomSeats(chair) {
    const out = [];
    for (const o of seatRoomObjects(chair)) {
        if (!o?.active || !window.seating?.isSeat?.(o)) continue;
        const key = o.objectId || o.texture?.key;
        let b = null;
        try { b = o.getBounds(); } catch (e) { b = null; }
        if (key && b) out.push({ key, foot: { x: (b.left + b.right) / 2, y: b.bottom } });
    }
    return out;
}

// An owner's post: its resolved needs home, else its workstation's approach cell (as the needs system resolves it)
function ownerPost(npcId, stationId) {
    const needs = window.npcNeedsSystem;
    const home = needs?.states?.get?.(npcId)?.home;
    if (home && !home.provisional && Number.isFinite(home.x) && Number.isFinite(home.y)) return home;
    const obj = needs?.world?.getObject?.(stationId);
    return (obj && needs.world.approachCell?.(obj)) || null;
}

// The resolved posts of every other needs NPC (a chair nearer one of them is theirs)
function otherNeedsPosts(npcId) {
    const out = [];
    for (const [id, st] of window.npcNeedsSystem?.states || []) {
        if (id !== npcId && st?.home && !st.home.provisional) out.push(st.home);
    }
    return out;
}

// Use an object if it is in reach, else walk to it and use it there (a near seat tap sent to its workstation)
function useObjectInReachOrWalk(obj) {
    if (isObjectInInteractionRange(obj)) useObjectInReach(obj);
    else walkToObjectThenUse(obj);
}

// Face an in-reach object and use it (a tap, a pick from the menu, or a far tap's arrival)
function useObjectInReach(obj) {
    if (seatNeedsWalkRound(obj)) { walkToObjectThenUse(obj); return; }
    if (window.mythosCast?.takeUse?.(obj)) return;   // tapped while armed: never only looked at
    facePlayerToward(aimX(obj), obj.y); // faces from the body to the object's top edge (E scores with aimDiff in interaction-reach.js)
    if (window.getTutorialManager) window.getTutorialManager().notifyPlayerInteracted();
    if (window.handleObjectInteraction) window.handleObjectInteraction(obj);
}

// A far tap on one object an NPC covered: on arrival, re-pick if she is still under the tap
let pendingCoverRepick = null;
// An object tapped from out of reach: used once the walk there ends in reach (tap-pick.js)
const pendingTapUse = createPendingTapUse({
    // One tapped past an open way: only from its own room, never through the wall or from the doorway's far side
    inReach: (obj) => isObjectInInteractionRange(obj)
        && (!pendingTapUse.get()?.openWayTap || sameRoomFrom(playerFeet(window.player), obj)),
    isMoving: () => playerIsMoving,
    use: (obj) => useFarTapArrival(obj),
    feet: () => (window.player ? playerFeet(window.player) : null),
    onBlocked: (obj) => tapWalkBlocked(obj, { coveredRetry: true }),
    onStoppedShort: (obj) => tapWalkStoppedShort(obj, { coveredRetry: true }),
    busy: () => tapWalkBusy()
});
// The overlap hand-over's walk to one object (overlapStoppedShort): nothing is used on arrival, but a walk
// that ends out of reach says so (it was silent: the m09 rubber stamp under the hatch counter)
// A far tap on a searched (or never searchable) knocked-out person: their line waits for the walk to end in reach
const pendingBodyLine = createPendingTapUse({
    inReach: (body) => tappedInRange(body),
    isMoving: () => playerIsMoving,
    use: (body) => window.sayOutCold?.(body),
    onBlocked: () => tapWalkBlocked(),
    onStoppedShort: (body) => bodyWalkStoppedShort(body),
    alive: (body) => !!body && !isGone(body) && body.active !== false && body.visible !== false,
    feet: () => window.player ? playerFeet(window.player) : null,
    busy: () => tapWalkBusy()
});

const pendingHandoverWalk = createPendingTapUse({
    inReach: (obj) => isObjectInInteractionRange(obj),
    isMoving: () => playerIsMoving,
    use: () => {},
    feet: () => (window.player ? playerFeet(window.player) : null),
    onBlocked: () => tapWalkBlocked(),
    onStoppedShort: () => tapWalkStoppedShort(),
    busy: () => tapWalkBusy()
});
// The walk stops up to ARRIVAL_THRESHOLD short of its target, so the stand is aimed this far inside the talk
// range and cannot end past it (npcStandPoint, interaction-reach.js)
const NPC_STAND_OFFSET = INTERACTION_RANGE - ARRIVAL_THRESHOLD - 2;
// The retry's target is aimed past the stand the first walk used, so a body held 24 to 38px out by furniture
// takes one more step towards her
const NPC_RETRY_OFFSET = 10;
// One retry per tap: reset by walkTowardNpc (every tap on a person goes through it). The scene's pointerdown
// clears the pending use, which makes a stale record inert; the next tap on a person resets it
let npcRetry = { used: false, stepAt: 0, sawMove: false, altUsed: false };
function npcWalkingOut(npc) {
    return !!(npc?.npcId && window.npcBehaviorManager?.isWalkingOut?.(npc.npcId));
}
// The one more step: a direct walk to a point past the first stand, or null when there is none to take
// (not stopped near her, already spent, the feet already at it, or no clear straight line)
function npcRetryNext(npc) {
    const p = window.player;
    if (!p || !npc || npcRetry.used) return null;
    const feet = playerFeet(p);
    if (!feet || !sameRoomFrom(feet, npc)) return null;
    if (!inReachFrom(feet, npc, -ARRIVAL_THRESHOLD)) return null;   // further than range + 8px: not this fix's case
    const to = npcStandPoint({ playerSprite: { x: p.x, y: p.y }, playerFootD: playerFootD(p), npcCentre: npcReachCentre(npc),
        bodyRect: npc._staticNpc ? npc.body : null, maxOffset: NPC_RETRY_OFFSET });
    if (Math.hypot(to.x - feet.x, to.y - feet.y) <= ARRIVAL_THRESHOLD) return null;   // the walk would end at once
    if (lineClearFromFeet(to)) return to;   // direct route only: a pathed walk snaps a blocked target back
    // Something (a desk) lies on the line to her: aim at the nearest walkable cell in reach that does have a clear
    // line from the feet, found by the same ring search the first walk uses. First a cell the walk cannot end out of
    // reach at (22px, as the first stand); failing that, one inside 30px, walked to with a tight arrival (2px) so the
    // 8px slack does not end the step where the feet already are
    const search = (margin) => findClearStandPoint(npc, p, window.pathfindingManager, INTERACTION_RANGE, {
        maxReach: NPC_STAND_OFFSET, centre: npcReachCentre(npc), reachOf: (c) => (inReachFrom(c, npc, margin) ? 0 : Infinity), accept: lineClearFromFeet });
    const sure = search(ARRIVAL_THRESHOLD + 2);
    if (sure && Math.hypot(sure.x - feet.x, sure.y - feet.y) > ARRIVAL_THRESHOLD) return sure;
    const near = sure || search(2);
    // No such cell, or the feet already at it (within 2px) with the talk still out of reach: no step can help
    if (!near || !(Math.hypot(near.x - feet.x, near.y - feet.y) > 2)) return null;
    return { x: near.x, y: near.y, arrival: 2 };
}
// Her reach centre: sprite centre for 80px and legacy sprites, the body-anchored centre for a tall atlas
// (_reachDy, npc-reach.js), so the stand and the talk reach measure to the same point
function npcReachCentre(npc) {
    return { x: npc.x, y: npc.y + (npc._reachDy || 0) };
}
function playerFootD(p) {
    return { x: p?.body ? p.body.center.x - p.x : 0, y: p?.body ? p.body.center.y - p.y : 0 };
}
// A person tapped from out of reach: talked to once the walk there ends in reach, as a tap on her in
// reach does (the walk used to stop beside her with her talk icon up and nothing opened until a second
// tap, ca13 m6). A far hostile is armed too, but alive() drops it on the next update, so it is never
// struck on arrival. She is also talked to as soon as she is in reach while the walk still moves
// (inReachWhileMoving), and a walk that stops out of reach takes one more step (onPartial).
const pendingNpcTalk = createPendingTapUse({
    // A person tapped past an open way too: the range check a direct tap uses, which talks through an open
    // doorway with a clear line and never through a wall or a shut door (wallClearFrom)
    inReach: (npc) => tappedInRange(npc),
    // Read-only proof hooks: how the walk ended (stopped | moving | retried) and the retry step
    inReachWhileMoving: (npc) => tappedInRange(npc) && sameRoomFrom(playerFeet(window.player), npc),
    stopWalk: () => { window.cancelClickToMove?.(); stopClickToMove(); },   // also drops a replan still in flight
    isMoving: () => { if (playerIsMoving && npcRetry.stepAt) npcRetry.sawMove = true; return playerIsMoving; },
    use: (npc, how) => {
        if (window.mythosCast?.takeArrival?.(npc)) return;   // the walk was to cast Mythos at her
        window.__npcTalkVia = how?.via || null;
        facePlayerToward(npc.x, npc.y);
        if (window.getTutorialManager) window.getTutorialManager().notifyPlayerInteracted();
        if (window.tryInteractWithNPC) window.tryInteractWithNPC(npc, TAPPED);
    },
    onPartial: (npc, now = Date.now()) => {
        // The retry's path is found a frame or two after it starts: not moving yet is not "stopped"
        if (npcRetry.stepAt && !playerIsMoving && !npcRetry.sawMove && now - npcRetry.stepAt < RETRY_GRACE_MS) return true;
        // Not moving yet at the first stop either: wait RETRY_GRACE_MS after the last progress
        const pend = pendingNpcTalk.get();
        if (pend && now - pend.progressAt < RETRY_GRACE_MS) return false;
        const t = npcRetryNext(npc);
        if (!t) return false;
        npcRetry.used = true; npcRetry.stepAt = now; npcRetry.sawMove = false;
        window.__npcTalkRetried = { from: playerFeet(window.player), to: t };
        movePlayerToPoint(t.x, t.y, t.arrival ? { avoidNpcs: true, arrival: t.arrival } : { avoidNpcs: true });   // re-arms the direct-walk stall watch
        return true;
    },
    alive: (npc) => !!npc && !isGone(npc) && npc.active !== false && npc.visible !== false
        && !npcWalkingOut(npc)
        && !(npc.npcId && window.npcHostileSystem && (window.npcHostileSystem.isNPCHostile(npc.npcId) || window.npcHostileSystem.isNPCKO(npc.npcId))),
    feet: () => (window.player ? playerFeet(window.player) : null),
    onBlocked: (npc) => npcWalkBlocked(npc),
    onStoppedShort: (npc) => npcWalkStoppedShort(npc),
    busy: () => tapWalkBusy()
});
// A boss (EH1 bossreach decision 1): a hostile whose hostile block sets bossBar, as ui/boss-bar.js reads it
function isBossNpc(npc) {
    const beh = npc?.npcId ? window.npcBehaviorManager?.behaviors?.get?.(npc.npcId) : null;
    return isBossHostile(beh?.config?.hostileBase || beh?.config?.hostile);
}
// A held or unpunchable boss (hostile.wakeHoldGlobal, disableAttacks) keeps the ordinary toast: no punch can land
function bossCanBePunched(npc) {
    return isBossNpc(npc) && !attacksDisabled() && !window.npcHostileSystem?.isNPCWakeHeld?.(npc.npcId);
}
// Would the punch's auto-face (player-combat.js nearestHostile) turn to another hostile from feet `c`? It measures
// from the player sprite to each reach centre and takes the nearest with no wall between
function punchTurnsElsewhere(c, npc) {
    const p = window.player;
    const sys = window.npcHostileSystem;
    if (!p || !sys) return false;
    const fd = playerFootD(p);
    const from = (o) => { const at = npcReachCentre(o); return Math.hypot(at.x - (c.x - fd.x), at.y - (c.y - fd.y)); };
    const own = from(npc);
    return Object.values(window.rooms || {}).some((room) => (room?.npcSprites || []).some((o) =>
        o !== npc && o?.npcId && o.visible !== false && !isGone(o)
        && !sys.isNPCNonCombatant?.(o.npcId) && sys.isNPCHostile(o.npcId) && !sys.isNPCKO(o.npcId)
        && from(o) < own && wallClearFrom(c, o, { combat: true })));
}
// Would a punch from the player standing with feet at `c` land on her (punch-reach.js, the same cone and auto-face
// as player-combat.js)? `slack` px off the punch range covers a walk that ends a little off its goal.
function punchLandsFromFeet(c, npc, slack = 0) {
    const p = window.player;
    if (!p || !npc?.body) return false;
    const fd = playerFootD(p);
    const o = punchOrigin(p);
    return punchLandsFrom({ x: c.x - fd.x, y: c.y - fd.y }, {
        originD: { x: o.x - p.x, y: o.y - p.y }, aim: npcReachCentre(npc), body: npc.body,
        range: COMBAT_CONFIG.player.punchRange, halfAngleDeg: punchConeHalfAngle(), slack });
}
function bossPunchLandsNow(npc, slack = 0) {
    const feet = window.player ? playerFeet(window.player) : null;
    return !!feet && punchLandsFromFeet(feet, npc, slack) && wallClearFrom(feet, npc, { combat: true });
}
// The nearest standable cell by real walk cost from which a punch lands on her, or null (same search as a talk
// stand). A cell where the punch would turn to another hostile is passed over, unless every cell is like that
function bossPunchStand(npc, feet) {
    const pfm = window.pathfindingManager;
    if (!pfm?.worldGrid || !pfm.worldGridBounds || !feet || !npc?.body) return null;
    const seatedKeys = pfm.seatedCellKeys?.();
    const wallClear = (c) => wallClearFrom({ x: c.x, y: c.y, half: feet.half }, npc, { combat: true });
    const search = (ok) => npcStandPointAllSides({
        stand: null, feet, start: pfm.findNearestWalkableStartCell?.(feet.x, feet.y),
        centre: npcReachCentre(npc), radius: punchSearchRadius(npc.body, COMBAT_CONFIG.player.punchRange),
        grid: pfm.worldGrid, bounds: pfm.worldGridBounds,
        inReach: (c) => punchLandsFromFeet(c, npc, ARRIVAL_THRESHOLD + 2) && ok(c),
        inReachNear: (c) => punchLandsFromFeet(c, npc, 2) && ok(c),
        wallClear, berth: pfm._npcBerthBoxes?.() || [],
        seated: seatedKeys?.size ? (cx, cy) => seatedKeys.has(`${cx},${cy}`) : null });
    return search((c) => !punchTurnsElsewhere({ x: c.x, y: c.y, half: feet.half }, npc)) || search(() => true);
}
// One re-plan per tap (reset by walkToPunchReach), with the start-up grace pendingNpcTalk's retry uses
let punchReplan = { used: false, stepAt: 0, sawMove: false };
function moveToPunchStand(stand) {
    movePlayerToPoint(stand.x, stand.y, stand.arrival ? { avoidNpcs: true, arrival: stand.arrival } : { avoidNpcs: true });
}
// Walk to a spot a punch lands from; with none, towards him as far as the path goes (decision 2). Nothing is said
// either way: the walk is the answer, and a floor tap or arrow key cancels it like any walk (decision 3)
function walkToPunchReach(npc) {
    const p = window.player;
    if (!p) return;
    const feet = playerFeet(p);
    const stand = bossPunchStand(npc, feet);
    window.__bossPunchStand = stand ? { x: stand.x, y: stand.y, arrival: stand.arrival || null } : null;   // read-only proof hook
    punchReplan = { used: false, stepAt: 0, sawMove: false };
    if (stand) moveToPunchStand(stand);
    else { const c = npcReachCentre(npc); movePlayerToPoint(c.x, c.y, { avoidNpcs: true }); }
    pendingPunchReach.arm(npc, Date.now());
}
// The far tap on a boss: once a punch lands from where the walk is (moving or stopped), stop and face him. No punch
// and no talk. If he moved and the walk stopped short, one re-plan; then it lapses silently.
const pendingPunchReach = createPendingTapUse({
    inReach: (npc) => bossPunchLandsNow(npc),
    // Passing a spot where the punch would turn to another hostile: walk on to the stand
    inReachWhileMoving: (npc) => bossPunchLandsNow(npc) && !punchTurnsElsewhere(playerFeet(window.player), npc),
    stopWalk: () => { window.cancelClickToMove?.(); stopClickToMove(); },
    isMoving: () => { if (playerIsMoving && punchReplan.stepAt) punchReplan.sawMove = true; return playerIsMoving; },
    use: (npc) => facePlayerToward(npc.x, npc.y + (npc._reachDy || 0)),
    onPartial: (npc, now = Date.now()) => {
        // A path is found a frame or more after the walk starts: not moving yet is not "stopped"
        if (punchReplan.stepAt && !playerIsMoving && !punchReplan.sawMove && now - punchReplan.stepAt < RETRY_GRACE_MS) return true;
        const pend = pendingPunchReach.get();
        if (pend && now - pend.progressAt < RETRY_GRACE_MS) return false;
        if (punchReplan.used) return false;
        const stand = bossPunchStand(npc, playerFeet(window.player));
        if (!stand) return false;
        punchReplan = { used: true, stepAt: now, sawMove: false };
        moveToPunchStand(stand);
        return true;
    },
    alive: (npc) => !!npc && !isGone(npc) && npc.active !== false && npc.visible !== false
        && !!(npc.npcId && window.npcHostileSystem?.isNPCHostile(npc.npcId) && !window.npcHostileSystem.isNPCKO(npc.npcId)),
    feet: () => (window.player ? playerFeet(window.player) : null),
    busy: () => tapWalkBusy()
});
// The all-sides stand point (interaction-reach.js npcStandPointAllSides) for a person, or null to keep `stand`.
// One search over both tiers by real walk cost: a cell the walk cannot end out of reach at (22px), or one inside
// 30px walked to with a tight arrival (2px) at a small extra cost, so a cell straight across a counter beats a long
// walk round to the one behind it.
// Not for a hostile one (a far tap must not lead her round a counter into melee) nor one in another room (no talk is
// armed there): null for both, here, so the tap and the bridge's __npcStandFor share the rule. A moving one is not
// re-checked on arrival (the retry step covers a stand that fell a little short), and one who turns hostile
// mid-walk needs no retry: alive() drops her talk and the walk-stopped-short retry only runs for a live pending talk
function npcStandAllSides(npc, stand, feet) {
    const pfm = window.pathfindingManager;
    if (!pfm?.worldGrid || !pfm.worldGridBounds || !feet) return null;
    if (npc.npcId && window.npcHostileSystem?.isNPCHostile(npc.npcId)) return null;
    if (!sameRoomFrom(feet, npc)) return null;
    const seatedKeys = pfm.seatedCellKeys?.();
    return npcStandPointAllSides({
        stand, standLineClear: lineClearFromFeet(stand), feet, start: pfm.findNearestWalkableStartCell?.(feet.x, feet.y),
        centre: npcReachCentre(npc), radius: INTERACTION_RANGE, grid: pfm.worldGrid, bounds: pfm.worldGridBounds,
        inReach: (c) => inReachFrom(c, npc, ARRIVAL_THRESHOLD + 2), inReachNear: (c) => inReachFrom(c, npc, 2),
        wallClear: (c) => wallClearFrom({ x: c.x, y: c.y, half: feet.half }, npc),
        berth: pfm._npcBerthBoxes?.() || [],
        seated: seatedKeys?.size ? (cx, cy) => seatedKeys.has(`${cx},${cy}`) : null });
}
// The line-based stand for a tap on her: npcStandPoint works in her reach frame (sprite centre to sprite centre), so a
// tall or legacy sprite needs no feet-offset term of its own. The old 24px stop-short of a point 3px below her feet
// ended 27 to 35px out. Through a wall, "stop short on my side" lands behind the wall: walk round to a spot on the
// NPC's side instead (interaction-walls.js), with the same 22px cap and the reach the talk will use.
function npcLineStand(npc) {
    const p = window.player;
    let stand = npcStandPoint({ playerSprite: { x: p.x, y: p.y }, playerFootD: playerFootD(p), npcCentre: npcReachCentre(npc),
        bodyRect: npc._staticNpc ? npc.body : null, maxOffset: NPC_STAND_OFFSET });
    if (!wallClearFrom(stand, npc)) {
        stand = findClearStandPoint(npc, p, window.pathfindingManager, INTERACTION_RANGE,
            { maxReach: NPC_STAND_OFFSET, centre: npcReachCentre(npc), reachOf: (c) => (inReachFrom(c, npc, ARRIVAL_THRESHOLD + 2) ? 0 : Infinity) }) || stand;
    }
    return stand;
}
// Proof surface for the test bridge: the stand a real tap on her would walk to now ({x, y, arrival?}), or null
window.__npcStandFor = (npc) => (window.player && npc ? npcStandAllSides(npc, npcLineStand(npc), playerFeet(window.player)) : null);
// A far NPC: walk towards her to a stand point that cannot fall short of talk range (also the overlap
// walk's hand-over, which is walk only: its next click decides, review R3 m1)
// A tap that went to an NPC: in reach, face her and talk; out of reach, walk to her and talk on
// arrival (pendingNpcTalk: the arrival talks to her, it never re-picks the object behind her)
function actOnTappedNpc(npc, x = npc.x, y = npc.y) {
    if (tappedInRange(npc)) {
        facePlayerToward(npc.x, npc.y);
        if (window.getTutorialManager) window.getTutorialManager().notifyPlayerInteracted();
        if (window.tryInteractWithNPC) window.tryInteractWithNPC(npc, TAPPED);
    } else if (!window.player || sameRoomFrom(playerFeet(window.player), npc) || !tapThroughShutDoor(x, y, npc)) {
        // A person in the next room past a shut, unlocked door: through it, then to her (door-tap-through.js)
        walkTowardNpc(npc, { tap: { x, y } });
    }
}

function walkTowardNpc(npc, { walkOnly = false, tap = null } = {}) {
    npcRetry = { used: false, stepAt: 0, sawMove: false, altUsed: false };
    window.__npcTalkVia = null; window.__npcTalkRetried = null; window.__npcTalkOtherSide = null;   // the live proofs read these per tap
    const p = window.player;
    if (!p) return;
    const feet = playerFeet(p);
    let stand = npcLineStand(npc);
    // A table between her and the player puts the line-based point inside it, and the walk would end out of range
    // on the near side: search every side for the cell with the shortest real walk that is in talk range
    // (hostile and other-room skips live in npcStandAllSides)
    const alt = npcStandAllSides(npc, stand, feet);
    let arrival = null;
    window.__npcStandAllSides = { line: { x: stand.x, y: stand.y }, alt: alt ? { x: alt.x, y: alt.y } : null };   // read-only proof hook
    if (alt) { stand = alt; arrival = alt.arrival || null; }
    // Talk on arrival: her own room (a far person of another room is only walked towards), or her room
    // past an open way, once he is in it
    const own = sameRoomFrom(feet, npc);
    const openWay = !walkOnly && !own && pastOpenWay(npc);
    const talks = !walkOnly && (own || openWay);
    const opts = arrival ? { arrival } : {};
    // pendingNpcTalk says why a walk to her failed; nothing watches the walk towards someone in another
    // room, so someone else who holds the way (a doorway) is said here, as for an object there (BL1)
    // Past an open way pendingNpcTalk watches too: only a person holding the way from afar is said here, once
    if (openWay) {
        opts.toward = npc;
        opts.onPersonBlocks = (held) => { if (held) { pendingNpcTalk.clear(); sayPersonInWay(); } };
    } else if (!walkOnly && !talks) {
        opts.toward = npc;
        opts.onPersonBlocks = (held) => { if (held || npcBesidePlayer(npc)) sayPersonInWay(); };
    }
    movePlayerToPoint(stand.x, stand.y, opts);
    if (talks) pendingNpcTalk.arm(npc, Date.now());
    if (openWay) pendingNpcTalk.get().openWayTap = tap ? { x: tap.x, y: tap.y, target: npc } : { x: npc.x, y: npc.y, target: npc };
}

// The span a hit's reach is measured to, in the player sprite's coordinates (tap-pick.js m1): a scenario
// object's width (reachX), a wall-mounted one's height (reachY), a static NPC's body rectangle (npc-reach.js)
function overlapReachSpan(h) {
    if (!h || h.doorProperties) return null;
    const p = window.player;
    if (h._isNPC) {
        const b = h._staticNpc ? h.body : null;
        if (!b || !(b.width > 0) || !(b.height > 0)) return null;
        const fx = p?.body ? p.body.center.x - p.x : 0;
        const fy = p?.body ? p.body.center.y - p.y : 0;
        return { left: b.x - fx, right: b.x + b.width - fx, top: b.y - fy, bottom: b.y + b.height - fy };
    }
    const far = 1000000;   // clamps to the span's near end, whichever side
    return { left: reachX(h, -far), right: reachX(h, far), top: reachY(h, -far), bottom: reachY(h, far) };
}

// A far tap on an overlap (overlap plan D2): walks to where every hit is in reach and uses
// nothing on arrival; says why when the walk is blocked or ends with none in reach
let overlapRetry = { stand: null, used: false };
// The retry step's target, or null when there is none to take (no stand point, already used, the
// feet at it, or no cell past it that moves the feet and keeps every hit in reach). The walk's
// arrival test is 8 px, so the target is aimed past the stand point (overlapRetryTarget).
function overlapRetryNext(hits) {
    const r = overlapRetry;
    const player = window.player;
    if (!r.stand || r.used || !player) return null;
    const feet = playerFeet(player);
    if (feetWithin(r.stand, 1)) return null;
    const d = standPointDeps(player);
    return overlapRetryTarget(feet, r.stand, hits.filter(stillThere), {
        inReachFrom, findCell: d.findCell, arrival: ARRIVAL_THRESHOLD, occupied: standsInsideNpc,
        sameRoom: d.sameRoom   // a doorway overlap must not step the feet over the room line
    });
}
function clearOverlapWalk() {
    pendingOverlapWalk.clear();
    overlapRetry = { stand: null, used: false };
}
const pendingOverlapWalk = createPendingTapUse({
    inReach: (hits, now = Date.now()) => {
        if (!hits.some(inReachNow)) return false;
        // The retry step waits on the pathfinder (not moving yet): keep the watcher for a moment
        // rather than clearing it before the step starts (review R2 n6)
        if (overlapRetry.stepAt && !playerIsMoving && !overlapRetry.sawMove && now - overlapRetry.stepAt < RETRY_GRACE_MS) return false;
        if (hits.filter(stillThere).every(inReachNow)) return true;
        // Stopped with only some hits in reach: one more step to the stand point (onPartial),
        // then today's behaviour (finish with whatever is in reach)
        return !overlapRetryNext(hits);
    },
    onPartial: (hits, now = Date.now()) => {
        // The path is found a frame or two after the click: not moving yet is not "stopped". Wait
        // RETRY_GRACE_MS after the last progress before spending the retry (live c10: it fired
        // at the click, from the start point, and the real stop had none left)
        const pend = pendingOverlapWalk.get();
        if (pend && now - pend.progressAt < RETRY_GRACE_MS) return false;
        // With some hit in reach or none: the target keeps every hit in reach, so either is safe
        const t = overlapRetryNext(hits);
        if (!t) return false;
        overlapRetry.used = true;
        overlapRetry.stepAt = now;
        window.__overlapRetried = { from: playerFeet(window.player), to: t };   // read by the live proofs
        movePlayerToPoint(t.x, t.y, { avoidNpcs: true });
        return true;
    },
    alive: (hits) => Array.isArray(hits) && hits.some(stillThere),
    isMoving: () => { if (playerIsMoving && overlapRetry.stepAt) overlapRetry.sawMove = true; return playerIsMoving; },
    use: () => {},
    feet: () => (window.player ? playerFeet(window.player) : null),
    onBlocked: () => tapWalkBlocked(),
    onStoppedShort: (hits) => overlapStoppedShort(hits),
    busy: () => tapWalkBusy()
});
const RETRY_GRACE_MS = 300;
// The overlap walk ended (retry spent) with nothing in reach: hand over to the normal single far click
// on the topmost hit, which has its own approach logic (review R2 M1). It only walks: nothing is
// used or opened on arrival, the next click does that (review R3 m1). In a fight, or with a hit
// in reach, the old message.
function overlapStoppedShort(hits) {
    const live = (hits || []).filter(stillThere);
    const top = live[0];
    if (!top || live.some(inReachNow) || roomHasActiveHostile()) { tapWalkStoppedShort(); return; }
    window.__overlapStand = { ...(window.__overlapStand || {}), handedOver: top.npcId || top.name || true };
    if (top.doorProperties) {
        walkToDoor(top, { walkOnly: true });   // nothing is opened on arrival either
    } else if (top._isNPC) {
        walkTowardNpc(top, { walkOnly: true });
    } else {
        walkToObjectThenUse(top, { walkOnly: true });   // nothing is used on arrival (review R3 m1)
    }
}
if (typeof window !== 'undefined') {
    window.__pendingTapUse = () => pendingTapUse.get();
    window.__pendingNpcTalk = () => pendingNpcTalk.get();   // read-only, for live proofs
    window.walkingToTalkTo = () => pendingNpcTalk.get()?.obj || null;   // doors.js handleGateBump
    window.__pendingPunchReach = () => pendingPunchReach.get();   // read-only, for live proofs (EH1 bossreach)
    window.__pendingDoorUse = () => pendingDoorUse.get();
    window.__pendingOverlapWalk = () => pendingOverlapWalk.get();
    window.__pendingHandoverWalk = () => pendingHandoverWalk.get();
    // The E key (player.js) and the bridge's no-click moves drop both
    window.stopPlayerWalk = () => { window.cancelClickToMove?.(); stopClickToMove(); };
    window.__clearPendingTapUse = () => { pendingTapUse.clear(); pendingCoverRepick = null; pendingHandoverWalk.clear(); pendingNpcTalk.clear(); pendingPunchReach.clear(); pendingDoorUse.clear(); pendingBodyLine.clear(); clearOverlapWalk(); window.mythosCast?.newTap(); };
    window.roomHasActiveHostile = () => roomHasActiveHostile();
}

// The walk was blocked: say so, not drop the use silently (code review R2 m4)
// A covering NPC's body can hold the player mid-walk (onBlocked). Same one retry as a
// covered stop short: retryCoveredFarTap refuses a spent retry, so this cannot loop.
function tapWalkBlocked(obj, opts) {
    if (opts?.coveredRetry && retryCoveredFarTap(obj)) return;
    window.gameAlert?.(npcBesidePlayer() ? "Someone's in the way." : "Something's in the way.", 'info', '', 2500, { low: true });
}

// The walk ended out of reach: say so, not drop the use silently (code review R3 m1)
// A far tap whose target an NPC covers (m02 bed 2 pump dock under a ward nurse) retries once:
// #122's joint stand when one exists, else the nearest reachable stand in use range, then uses
// on arrival. A locked room, a wall, a hostile in the room, or no reachable stand keeps the toast.
let coveredTapRetried = false;
function tapWalkStoppedShort(obj, opts) {
    if (opts?.coveredRetry && retryCoveredFarTap(obj)) return;
    window.gameAlert?.(npcBesidePlayer() ? "Someone's in the way." : "Can't reach it from here.", 'info', '', 2500, { low: true });
}

function spriteWorldBounds(s) {
    if (!s) return null;
    try {
        const b = s.getBounds?.();
        if (b && Number.isFinite(b.left) && Number.isFinite(b.top)) return b;
    } catch (e) { /* graphics fallbacks have no bounds */ }
    if (Number.isFinite(s.x) && Number.isFinite(s.y) && Number.isFinite(s.width) && Number.isFinite(s.height)) {
        const originX = s.originX ?? 0;
        const originY = s.originY ?? 0;
        const left = s.x - originX * s.width;
        const boundTop = s.y - originY * s.height;
        return { left, top: boundTop, right: left + s.width, bottom: boundTop + s.height };
    }
    return null;
}

function rectsOverlap(a, b) {
    return !!(a && b && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top);
}

// Body rect when the sprite has one; otherwise the frame (the handler harness has no bodies)
function npcCoverRect(n) {
    const b = n?.body;
    if (b && b.enable !== false && Number.isFinite(b.left) && Number.isFinite(b.right)) {
        return { left: b.left, top: b.top, right: b.right, bottom: b.bottom };
    }
    return spriteWorldBounds(n);
}

// The NPC's body or frame overlaps the object, or her body holds the object's stand point.
// A wall fixture's body sits on the floor in front of it, so the frame cover is the live case.
function npcCoversFarTap(n, obj, stand) {
    if (!n || n.visible === false || n.active === false || isGone(n)) return false;
    if (n.npcId && window.npcHostileSystem?.isNPCKO?.(n.npcId)) return false;
    if (n.npcId && window.npcHostileSystem?.isNPCHostile?.(n.npcId)) return false;
    const feet = window.player ? playerFeet(window.player) : null;
    if (feet && !sameRoomFrom(feet, n)) return false;
    const body = npcCoverRect(n);
    const frame = spriteWorldBounds(n);
    const ob = spriteWorldBounds(obj);
    if (rectsOverlap(body, ob) || rectsOverlap(frame, ob)) return true;
    if (stand && body && stand.x >= body.left && stand.x <= body.right && stand.y >= body.top && stand.y <= body.bottom) return true;
    return false;
}

function nearestObjectStandClearOfNpcs(obj, player) {
    const pfm = window.pathfindingManager;
    if (pfm?.findNearestWalkableWorldCell) {
        coveredPathCache = new Map();
        try {
            const clear = findClearStandPoint(obj, player, pfm, INTERACTION_RANGE, {
                reachOf: (c) => (inReachFrom(c, obj, 4) ? 0 : Infinity),
                // A straight line, or a real walk round whoever is covering the object (m02 cov1:
                // the nurse's body blocked every line from where the far tap stopped)
                accept: (c) => !standsInsideNpc(c) && (lineClearFromFeet(c) || pathExistsFromFeet(c)),
                walkOf: pathWalkFromFeet
            });
            if (clear) return clear;
        } finally {
            coveredPathCache = null;
        }
    }
    const stand = objectStandPoint(obj, player, standPointDeps(player));
    if (stand && !standsInsideNpc(stand) && wallClearFrom(stand, obj) && sameRoomFrom(stand, obj)
        && (lineClearFromFeet(stand) || pathExistsFromFeet(stand))) return stand;
    return null;
}

// Why the last covered retry was refused (a test hook for live proofs; null when it ran)
function refuseCoveredRetry(reason) {
    window.__coveredRetryReason = reason;
    return false;
}

function retryCoveredFarTap(obj) {
    if (coveredTapRetried) return refuseCoveredRetry('spent');
    if (!obj || obj.doorProperties || obj._isNPC) return refuseCoveredRetry('not-object');
    if (roomHasActiveHostile()) return refuseCoveredRetry('hostile');
    const player = window.player;
    if (!player) return refuseCoveredRetry('no-player');
    const feet = playerFeet(player);
    if (!feet || !sameRoomFrom(feet, obj)) return refuseCoveredRetry('other-room');
    if (!wallClearFrom(feet, obj)) return refuseCoveredRetry('wall');
    const stand = objectStandPoint(obj, player, standPointDeps(player));
    const covers = allNpcSprites().filter((n) => npcCoversFarTap(n, obj, stand));
    if (!covers.length) return refuseCoveredRetry('not-covered');
    const hits = [obj, ...covers];
    const click = pendingCoverRepick ? { x: pendingCoverRepick.x, y: pendingCoverRepick.y } : { x: obj.x, y: obj.y };
    const jointDeps = {
        ...standPointDeps(player),
        inReachFrom,
        reachSpan: overlapReachSpan,
        doorRange: DOOR_INTERACTION_RANGE,
        occupied: standsInsideNpc,
        // Straight line only: overlapStandPoint already falls back to a no-line cell when
        // none has a clear line, so a blocked joint stand is not the cov1 no-stand case
        pathClear: lineClearFromFeet
    };
    let target = overlapStandPoint(hits, click, player, jointDeps);
    let joint = !!target;
    if (!target || feetWithin(target, ARRIVAL_THRESHOLD) || standsInsideNpc(target)) {
        target = nearestObjectStandClearOfNpcs(obj, player);
        joint = false;
    }
    if (!target) {
        window.__coveredRetryDetail = { stand, standInNpc: !!(stand && standsInsideNpc(stand)), standLineClear: !!(stand && lineClearFromFeet(stand)), covers: covers.map((c) => c.npcId) };
        return refuseCoveredRetry('no-stand');
    }
    if (feetWithin(target, ARRIVAL_THRESHOLD)) return refuseCoveredRetry('already-there');
    coveredTapRetried = true;
    window.__coveredRetryReason = null;
    window.__overlapStand = { stand: target, joint };
    movePlayerToPoint(target.x, target.y, walkOptsTo(target, obj));
    pendingTapUse.arm(obj, Date.now());
    return true;
}

// The same two toasts for a walk to a person: she is named, not "it", and she is not the one in the way
function npcWalkBlocked(npc) {
    window.gameAlert?.(npcBesidePlayer(npc) ? "Someone's in the way." : "Something's in the way.", 'info', '', 2500, { low: true });
}
// The walk ended out of reach. Not when someone stands in the way. Otherwise one try at another side: the first
// search keeps a line stand that is open floor, so a stand across a counter that the walk cannot reach is not
// caught until here; search again with no stand to keep, from where the feet are now, and walk to a cell that is
// reachable and in talk range, then talk on arrival as any tap does. Once per tap (npcRetry.altUsed, reset by
// walkTowardNpc); with no such cell, or after the try, say so. No "try the other side" hint: the search starts
// from the feet, so finding no cell means no side is reachable from here and the hint would send her nowhere.
function npcWalkStoppedShort(npc) {
    const name = (npc?.npcId && window.npcManager?.getNPC?.(npc.npcId)?.displayName) || 'them';
    if (npcBesidePlayer(npc)) {
        window.gameAlert?.("Someone's in the way.", 'info', '', 2500, { low: true });
        return;
    }
    if (!npcRetry.altUsed && window.player) {
        const feet = playerFeet(window.player);
        const alt = npcStandAllSides(npc, null, feet);
        if (alt && Math.hypot(alt.x - feet.x, alt.y - feet.y) > ARRIVAL_THRESHOLD) {
            npcRetry.altUsed = true;
            window.__npcTalkOtherSide = { from: feet, to: { x: alt.x, y: alt.y } };   // read-only proof hook
            if (alt.arrival) movePlayerToPoint(alt.x, alt.y, { arrival: alt.arrival }); else movePlayerToPoint(alt.x, alt.y);
            pendingNpcTalk.arm(npc, Date.now());
            return;
        }
    }
    window.gameAlert?.(`Can't reach ${name} from here.`, 'info', '', 2500, { low: true });
}

// A walk to a knocked-out person that ended out of reach: the line a walk to them standing would get
function bodyWalkStoppedShort(body) {
    const name = window.npcManager?.getNPC?.(body.npcId)?.displayName || 'them';
    window.gameAlert?.(npcBesidePlayer(body) ? "Someone's in the way." : `Can't reach ${name} from here.`, 'info', '', 2500, { low: true });
}

// A walk to a knocked-out person is called off (its search, line and "Can't reach" message; the player walks on)
// when a fight starts, so no search posts mid-fight, or when the player leaves the room the body lies in (its
// search then posts itself, body-search.js). A tap in reach, and a far tap on anything else, are left alone.
function watchBodyWalks(bus) {
    const drop = (roomId = null) => {
        const here = (target) => roomId === null || target?.roomId === roomId
            || !!window.rooms?.[roomId]?.npcSprites?.includes(target);
        const search = pendingTapUse.get()?.obj;
        if (search?.scenarioData?.type === 'body_search' && here(search)) pendingTapUse.clear();
        const body = pendingBodyLine.get()?.obj;
        if (body && here(body)) pendingBodyLine.clear();
    };
    bus?.on?.('npc_hostile_state_changed', (d) => { if (d?.isHostile === true) drop(); });
    bus?.on?.('room_exited', (d) => { if (d?.roomId) drop(d.roomId); });
}

// Something else took over on the way: a minigame, the pick-one menu or a confirm dialog;
// or the player cannot move (knocked out, game over, frozen), so no toast (R3 m2)
function tapWalkBusy() {
    return !!window.MinigameFramework?.currentMinigame || isInteractionMenuOpen()
        || (typeof document !== 'undefined' && !!document.querySelector?.('.game-confirm-overlay'))
        || !!window.playerHealth?.isKO?.() || !!window.player?.disableMovement;
}

// An NPC within about a tile of the player's feet (a blocked walk's message)
function npcBesidePlayer(except = null) {
    const p = window.player;
    if (!p) return false;
    const f = playerFeet(p);
    const ko = window.npcHostileSystem;
    // A knocked-out body on the floor is not "someone" in the way (code review R3 n2)
    return allNpcSprites().some(s => s !== except && s.visible !== false && s.active !== false
        && !(ko?.isNPCKO && s.npcId && ko.isNPCKO(s.npcId))
        && Math.hypot((s.body?.center?.x ?? s.x) - f.x, (s.body?.center?.y ?? s.y) - f.y) <= TILE_SIZE);
}

// The scene's pixel test for opaqueAt (tap-pick.js), or null without one
function tapAlphaAt(scene) {
    const tm = scene?.textures;
    return tm?.getPixelAlpha ? (x, y, key, frame) => tm.getPixelAlpha(x, y, key, frame) : null;
}

// How a walk to an object's stand point ends: tight when stopping the usual 8px short would leave it out of reach
function walkOptsTo(target, obj) {
    return objectWalkOpts(target, (p, margin) => inReachFrom(p, obj, margin), ARRIVAL_THRESHOLD);
}

// A walk given up because someone holds the way; player.js calls it at most once a tap (BL1)
function sayPersonInWay() {
    window.gameAlert?.("Someone's in the way.", 'info', '', 2500, { low: true });
}

// Walk until an out-of-reach object is in reach, then use it; a chair is sat on instead
// (seating.js). The stand point is tap-pick.js objectStandPoint.
// True when a walk started (quietSeat: a seat with no way onto it returns false and says nothing)
function walkToObjectThenUse(obj, { walkOnly = false, quietSeat = false, tap = null } = {}) {
    const player = window.player;
    if (!player) return false;
    const target = objectStandPoint(obj, player, standPointDeps(player));
    if (!target) { pendingCoverRepick = null; return false; }
    // The overlap hand-over (review R3 m1): a walk only, the player's next click decides
    if (walkOnly) {
        movePlayerToPoint(target.x, target.y, walkOptsTo(target, obj));
        // Nothing is used on arrival, but a walk that ends out of reach still says so: it was
        // silent here (the m09 rubber stamp under the hatch counter, 14 Dec)
        pendingHandoverWalk.arm(obj, Date.now());
        return true;
    }
    // A far object of another room (a wall row two rooms share, a doorway) is only walked
    // to, as before: it is not used on arrival (code review R1 m1). One past an open door
    // (or gate, or join) is used on arrival too, but only from its own room
    const ownRoom = sameRoomFrom(playerFeet(player), obj);
    const openWay = !ownRoom && pastOpenWay(obj);
    // A sign-in PC someone is using says so now instead of walking into them (R1 M2)
    if (ownRoom && !window.seating?.isSeat(obj) && window.pcInUseBy?.(obj)) {
        pendingCoverRepick = null;
        window.showPcInUse?.(obj);
        return false;
    }
    const isSeat = !!window.seating?.isSeat(obj);
    // A seat: a stand from which the player can really get on it (round the desk), or a line (BL1 chair tap)
    const seatStand = isSeat ? seatWalkStand(obj, target, { quiet: quietSeat }) : target;
    if (!seatStand) return false;
    const opts = seatStand === target ? walkOptsTo(target, obj) : { avoidNpcs: true, arrival: SEAT_ARRIVAL_PX };
    // pendingTapUse says why a walk to an object of this room failed; nothing watches the walk to a
    // seat or to another room's object, so a person who holds the way is said here (BL1).
    // Not when the walk ended in reach of the seat: the player sits down.
    // Past an open way pendingTapUse watches too; only a person holding the way from afar is said here, once.
    if (isSeat) opts.onPersonBlocks = () => { if (!isObjectInInteractionRange(obj)) { window.seating.cancelPendingSit?.(); sayPersonInWay(); } };
    else if (openWay) opts.onPersonBlocks = (held) => { if (held) { pendingTapUse.clear(); sayPersonInWay(); } };
    else if (!ownRoom) opts.onPersonBlocks = sayPersonInWay;
    // Route round anyone standing in the way, not into them (code review R3 m1)
    movePlayerToPoint(seatStand.x, seatStand.y, opts);
    if (isSeat) window.seating.queueSit(obj, { walking: () => playerIsMoving || !!window.isWalkWaiting?.() });
    else if (ownRoom) pendingTapUse.arm(obj, Date.now());
    else if (openWay) {
        pendingTapUse.arm(obj, Date.now());
        // repeatsFarTap reads the tap point; the arrival needs his feet in the object's room
        pendingTapUse.get().openWayTap = tap ? { x: tap.x, y: tap.y, target: obj } : { x: obj.x, y: obj.y, target: obj };
    } else pendingCoverRepick = null;
    return true;
}

// A seat walk ends this close to its stand: the stand was picked for the walk onto the seat from there
const SEAT_ARRIVAL_PX = 2;

// Where a tap on a seat walks to (BL1 chair tap): `stand` (objectStandPoint's) when the seat is in reach from it
// and the walk onto the seat from there is clear; else the cell nearest the seat, reachable from the feet, of its
// room, that passes the same. With none: a taken seat, or one already in reach, keeps the stand (a taken seat does
// nothing, one in reach is tried and says so itself); otherwise the line, and null (no walk).
function seatWalkStand(chair, stand, { quiet = false } = {}) {
    const seating = window.seating;
    const pfm = window.pathfindingManager;
    const player = window.player;
    if (!seating?.canMountFrom || !player || seating.seatTaken?.(chair)) return stand;
    if (seating.currentSeat?.() === chair) return stand;
    const feet = playerFeet(player);
    const aim = seating.seatApproach?.(chair, feet)?.target;
    if (!aim || !pfm?.worldGrid || typeof pfm.findNearestReachableWorldCell !== 'function') return stand;
    const half = feet?.half;
    const ok = (p) => inReachFrom(p, chair) && sameRoomFrom({ x: p.x, y: p.y, half, isPlayer: true }, chair)
        && seating.canMountFrom(chair, p);
    let picked = null;
    try {
        picked = seating.pickSeatStand({ feet, aim, stand }, {
            ok,
            reachable: (f, a, accept) => pfm.findNearestReachableWorldCell(f.x, f.y, a.x, a.y, { accept })
        });
    } catch (e) {
        console.error('🪑 seat stand search failed; walking to the usual stand', e);
        return stand;
    }
    if (picked) return picked;
    if (isObjectInInteractionRange(chair)) return stand;
    if (quiet) return null;
    window.gameAlert?.(seating.SEAT_UNREACHABLE || "Can't reach that seat from here.", 'info', 'Seat', 2500);
    return null;
}

// A seat in reach that cannot be got onto from here (a desk between): walk round to it instead (BL1 chair tap)
function seatNeedsWalkRound(obj) {
    const seating = window.seating;
    const player = window.player;
    if (!player || !seating?.isSeat?.(obj) || !seating.canMountFrom || seating.isSeated?.()) return false;
    if (seating.seatTaken?.(obj)) return false;
    try { return !seating.canMountFrom(obj, playerFeet(player), { standClear: false }); } catch (e) { return false; }
}

// objectStandPoint's deps for the player (a far tap's walk, the overlap walk)
function standPointDeps(player) {
    const pfm = window.pathfindingManager;
    return {
        range: INTERACTION_RANGE,
        reachX: (o, x) => reachX(o, x),   // a wide object: its nearest part (interaction-reach.js)
        reachY: (o, y) => reachY(o, y),   // a tall object: its nearest part (interaction-reach.js)
        findCell: pfm?.findNearestWalkableWorldCell ? (x, y, r) => pfm.findNearestWalkableWorldCell(x, y, r) : null,
        wallClear: (p, o) => wallClearFrom(p, o),
        // Stand on the object's own side of a shared strip (UX slice 15 R2, M1)
        sameRoom: (p, o) => sameRoomFrom({ x: p.x, y: p.y, half: playerFeet(player)?.half, isPlayer: true }, o)
    };
}

// A seat or swivel prop: never a menu hit, and gives way to anything else under the tap (D6)
function isSeatOrSwivel(o) {
    return !!o?.isSwivelChair || !!window.seating?.isSeat(o);
}

// Sitting, or on a seat or swivel: a far tap on her figure over an object stays hers
function npcIsSeated(npc) {
    if (!npc || !npc._isNPC) return false;
    const chair = npc.npcId ? window.npcBehaviorManager?.getBehavior?.(npc.npcId)?._seat?.chair : null;
    if (chair && !isGone(chair) && chair.active !== false) return true;
    const key = npc.anims?.currentAnim?.key;
    return typeof key === 'string' && /^sit[_-]/i.test(key);
}

// An NPC still on her figure at the original tap point, and in reach now
function coveringNpcStillInReach(cover) {
    if (!cover) return false;
    const alphaAt = tapAlphaAt(cover.scene);
    return findNPCsAtPosition(cover.x, cover.y).some(n => stillThere(n)
        && !(n.npcId && window.npcHostileSystem?.isNPCHostile?.(n.npcId))
        && inReachNow(n)
        && opaqueNear(n, cover.x, cover.y, alphaAt, undefined, { unreadable: false }));
}

// Arrival after a far tap on an object an NPC covered: menu if she is still there, else use it
function useFarTapArrival(obj) {
    const cover = pendingCoverRepick;
    pendingCoverRepick = null;
    if (window.mythosCast?.takeArrival?.(obj)) return;   // the walk was to cast at it
    if (cover && coveringNpcStillInReach(cover)) {
        openCoverArrivalMenu(cover, obj);
        return;
    }
    useObjectInReach(obj);
}

// The in-reach pick at the original tap point, as a near tap would open it
function openCoverArrivalMenu(cover, obj) {
    const tapX = cover.x;
    const tapY = cover.y;
    const arrivalScene = cover.scene;
    const alphaAt = tapAlphaAt(arrivalScene);
    const onPixels = (sprite) => opaqueAt(sprite, tapX, tapY, alphaAt);
    const npcOnFigure = (sprite) => opaqueNear(sprite, tapX, tapY, alphaAt);
    const objectsUnderTap = findObjectsAtPosition(tapX, tapY).filter(o => o.interactable && !o.isSwivelChair);
    const tapObjectIds = objectsUnderTap.map(objectIdOf);
    const npcsUnderTap = findNPCsAtPosition(tapX, tapY);
    const feet = window.player ? playerFeet(window.player) : null;
    const sameRoomAsPlayer = (o) => sameRoomFrom(feet, o);
    const yieldDeps = {
        onPixels: onPixels,
        npcOnPixels: npcOnFigure,
        hostile: (npc) => !!(npc.npcId && window.npcHostileSystem?.isNPCHostile?.(npc.npcId)),
        isSeat: (o) => !!window.seating?.isSeat(o),
        sameRoom: sameRoomAsPlayer,
        inReach: (o) => isObjectInInteractionRange(o)
    };
    const farObjectsUnderTap = objectsUnderTap.filter(o => !isObjectInInteractionRange(o));
    const farLists = farUnderTap({ objectsUnderTap: objectsUnderTap, npcsUnderTap: npcsUnderTap }, {
        inReach: (o) => isObjectInInteractionRange(o),
        isSeat: (o) => !!window.seating?.isSeat(o),
        sameRoom: sameRoomAsPlayer,
        npcOnFigure: npcOnFigure,
        givesWay: (npc) => npcGivesWay(window.player, npc, tapObjectIds)
    });
    const farObjects = farLists.farObjects;
    const farNpcs = farLists.farNpcs.filter(n => !yieldDeps.hostile(n) && !npcTalkMute(n.npcId));
    const koSys = window.npcHostileSystem;
    const seatTakenByNpc = (o) => !!occupantUnderTap(o, npcsUnderTap, { npcOnFigure: npcOnFigure, isKo: (n) => !!(koSys && n.npcId && koSys.isNPCKO(n.npcId)) });
    const tapTests = { onPixels: onPixels, onPixelsNear: npcOnFigure, npcOnFigure: npcOnFigure, seatTakenByNpc: seatTakenByNpc, bodyOnPixels: bodyTapped(tapX, tapY, alphaAt), npcCovered: (npc) => npcYieldsToObject(npc, farObjectsUnderTap, yieldDeps) };
    const nearClick = gatherInteractablesNearClick(tapX, tapY, tapObjectIds, tapTests);
    const nearbyInteractables = withoutLeavingNpcsIfObjects(withoutChairsIfOthers(tapPickList(nearClick, farObjects, farNpcs,
        npcsUnderTap.some(n => yieldDeps.hostile(n) && sameRoomAsPlayer(n) && npcOnFigure(n)))));
    if (nearbyInteractables.length > 1) {
        showTapMenu(nearbyInteractables, arrivalPointer(cover), { fight: roomHasActiveHostile(), scene: arrivalScene });
        return;
    }
    const only = nearbyInteractables.length === 1 ? nearbyInteractables[0] : null;
    if (only && !(only.kind === 'npc' && tapYieldsToBody(only.sprite, tapX, tapY, alphaAt))) {
        only.onSelect();
        return;
    }
    useObjectInReach(obj);
}

// The arrival menu opens over the original tap point as the camera now shows it, not wherever the
// cursor has moved to during the walk (the live pointer). A pointer-like snapshot: canvas x/y from the
// world point, no client event, so showTapMenu places it from the canvas rect.
function arrivalPointer(cover) {
    const pointer = cover.pointer;
    const cam = cover.scene?.cameras?.main;
    const view = cam?.worldView;
    if (!view) return pointer;
    const zoom = cam.zoom || 1;
    return {
        x: (cam.x || 0) + (cover.x - view.x) * zoom,
        y: (cam.y || 0) + (cover.y - view.y) * zoom,
        manager: pointer?.manager,
        wasTouch: !!pointer?.wasTouch,
        event: {}
    };
}

// Identical stacked copies collapse to one entry (D9): name, texture, frame and observations
function hitStackKey(h) {
    if (!h || h._isNPC || h.doorProperties) return null;
    const data = h.scenarioData || {};
    return [data.name || h.name || '', h.texture?.key || '', h.frame?.name ?? '', data.observations ?? h.observations ?? ''].join('|');
}

// The player-like position whose feet stand at `point` (the reach check reads the sprite position)
function playerAtFeet(point) {
    const p = window.player;
    const dx = p?.body ? p.body.center.x - p.x : 0;
    const dy = p?.body ? p.body.center.y - p.y : 0;
    return { x: point.x - dx, y: point.y - dy, body: { center: { x: point.x, y: point.y }, halfHeight: p?.body?.halfHeight } };
}

// In reach from a stand point, with a margin for a walk that ends up to ARRIVAL_THRESHOLD short (D2)
function inReachFrom(point, hit, margin = ARRIVAL_THRESHOLD + 4) {
    if (!point || !hit) return false;
    const from = playerAtFeet(point);
    if (hit.doorProperties) return Math.hypot(hit.x - from.x, hit.y - from.y) <= DOOR_INTERACTION_RANGE - margin;
    return isObjectInInteractionRange(hit, from, INTERACTION_RANGE - margin, TAPPED);
}

// A lattice stand point the player can walk to: a clear straight line from the feet (the walk's
// own direct-route test). The cheap stand-in for a path query, which is asynchronous.
function lineClearFromFeet(p) {
    const pfm = window.pathfindingManager;
    const f = window.player ? playerFeet(window.player) : null;
    if (!pfm?.hasPlayerLineOfSight || !f || !p) return true;
    try { return !!pfm.hasPlayerLineOfSight(f.x, f.y, p.x, p.y, null, { avoidNpcs: true }); } catch (e) { return true; }
}

// Cache of findWorldPath answers for one covered-retry stand search (cleared after it)
let coveredPathCache = null;

// Grid path from the feet to p, routing round NPCs as the player's walk does
// (player.js movePlayerToPoint: findWorldPath(..., true)). The world pathfinder is
// EasyStar in async mode (npc-pathfinding.js rebuildWorldGrid never calls enableSync),
// so this turns sync on for the one call, as seating.js and npc-needs.js do.
function worldPathFromFeet(p) {
    const pfm = window.pathfindingManager;
    const f = window.player ? playerFeet(window.player) : null;
    if (!pfm?.findWorldPath || !f || !p) return null;
    const key = `${Math.round(f.x)},${Math.round(f.y)}>${Math.round(p.x)},${Math.round(p.y)}`;
    if (coveredPathCache?.has(key)) return coveredPathCache.get(key);
    const pf = pfm.worldPathfinder;
    const canSync = !!(pf && pf.enableSync && pf.disableSync);
    let path = null;
    let called = false;
    if (canSync) pf.enableSync();
    try {
        pfm.findWorldPath(f.x, f.y, p.x, p.y, (wp) => { called = true; path = wp; }, true);
    } catch (e) {
        path = null;
        called = true;
    } finally {
        if (canSync) pf.disableSync();
    }
    // No callback: the search is still async, so this is not an answer
    const found = (called && path?.length) ? path : null;
    coveredPathCache?.set(key, found);
    return found;
}

function pathExistsFromFeet(p) {
    return !!worldPathFromFeet(p);
}

// Straight-line length when the line is clear (the walk goes direct); otherwise the path length
function pathWalkFromFeet(c) {
    const f = window.player ? playerFeet(window.player) : null;
    if (!f || !c) return Infinity;
    if (lineClearFromFeet(c)) return Math.hypot(c.x - f.x, c.y - f.y);
    const path = worldPathFromFeet(c);
    if (!path) return Infinity;
    let d = 0;
    let prev = f;
    for (const w of path) { d += Math.hypot(w.x - prev.x, w.y - prev.y); prev = w; }
    return d;
}

// The player's body at feet point p would overlap an NPC's body (the walk could not end there)
function standsInsideNpc(p) {
    const player = window.player;
    // The player's search avoids a berth round a movable NPC: a stand point in it has no path (live c10).
    // Only when the walk needs that search: player.js tries the straight line first (and the search
    // never avoids the player's own cell), so a cell beside her with a clear line is still reachable.
    if (p && !lineClearFromFeet(p)) {
        const f = player ? playerFeet(player) : null;
        if (window.pathfindingManager?.isPlayerAvoidedCell?.(p.x, p.y, f?.x, f?.y)) return true;
    }
    const rects = window.pathfindingManager?.getNpcBodyRects?.();
    const b = player?.body;
    if (!rects?.length || !b || !p) return false;
    const hw = (b.halfWidth ?? b.width / 2) - 1;
    const hh = (b.halfHeight ?? b.height / 2) - 1;
    return rects.some(r => p.x + hw > r.left && p.x - hw < r.right && p.y + hh > r.top && p.y - hh < r.bottom);
}

// A person tapped on her own figure or walked to for a talk is the player's choice of her: the free half of a sofa
// she shares, which E sits on, does not put her out of reach (seatedNpcReachDistSq, BL1)
const TAPPED = { chosen: true };
function tappedInRange(hit) {
    return isObjectInInteractionRange(hit, undefined, undefined, TAPPED);
}

// In reach from where the player stands: the gather's own measures
function inReachNow(hit) {
    const p = window.player;
    if (!p || !hit) return false;
    if (hit.doorProperties) return Math.hypot(hit.x - p.x, hit.y - p.y) <= DOOR_INTERACTION_RANGE;
    return tappedInRange(hit);
}

// The feet are within d of p, by the walk's own (strict) arrival test (R4 n5)
function feetWithin(p, d) {
    const f = window.player ? playerFeet(window.player) : null;
    return !!(f && p) && Math.hypot(f.x - p.x, f.y - p.y) < d;
}

// A hit of the overlap walk is still there to reach
function stillThere(h) {
    if (!h || isGone(h) || h.active === false || h.visible === false) return false;
    if (h.doorProperties) return !h.doorProperties.open;
    if (h._isNPC) return !(h.npcId && window.npcHostileSystem?.isNPCKO?.(h.npcId));
    return !!h.interactable;
}

// A hostile NPC, not knocked out, standing in the player's room now (D12). NPC sprites stay in
// their spawn room's list, so every loaded room is checked and her current room read.
function roomHasActiveHostile() {
    const p = window.player;
    const hs = window.npcHostileSystem;
    if (!p || !hs?.isNPCHostile) return false;
    const feet = playerFeet(p);
    return allNpcSprites().some(s => s.npcId && s.visible !== false && hs.isNPCHostile(s.npcId)
        && !hs.isNPCKO?.(s.npcId) && sameRoomFrom(feet, s));
}

// A door tapped from out of reach: opened once the walk there ends in reach (the same door interaction a tap
// in reach gives: doors.js measures the sprite centres against DOOR_INTERACTION_RANGE). It used to walk to the
// stand point and stop, a second tap opening the door. A person walking through it first (open) ends it.
const pendingDoorUse = createPendingTapUse({
    inReach: (door) => !!window.player && Math.hypot(door.x - window.player.x, door.y - window.player.y) <= DOOR_INTERACTION_RANGE,
    isMoving: () => playerIsMoving,
    // A tap in the next room (tapThroughShutDoor) set `onward` on the entry: he walks on to that spot
    use: (door, info) => useDoorThenOnward(door, info?.entry?.onward || null),
    // A walk that ends just out of reach of a shut door (the nearest-reachable fallback stopped it 65 px
    // out, live 16 Dec): walk to the stand point once more, as the overlap walk does. Once only; a new tap
    // clears the pending use first; a walk that ends more than a tile past the reach is not retried.
    onPartial: (door, now = Date.now()) => {
        const pend = pendingDoorUse.get();
        const p = window.player;
        if (!pend || pend.retried || !pend.stand || !p) return false;
        if (now - pend.progressAt < RETRY_GRACE_MS) return false;   // the path is found a frame or two after the click
        if (Math.hypot(door.x - p.x, door.y - p.y) > DOOR_INTERACTION_RANGE + TILE_SIZE) return false;
        movePlayerToPoint(pend.stand.x, pend.stand.y, { avoidNpcs: true });
        return true;
    },
    alive: (door) => !!door && !isGone(door) && door.active !== false && !!door.doorProperties && !door.doorProperties.open,
    feet: () => (window.player ? playerFeet(window.player) : null),
    onBlocked: () => tapWalkBlocked(),
    onStoppedShort: () => tapWalkStoppedShort(),
    busy: () => tapWalkBusy()
});

// The spot a tap in the next room asked for, set only while that tap's door interaction starts:
// handleDoorInteraction calls doorWalkBegin synchronously, before its first await
let doorTapOnward = null;
// The screen point of the last scene tap that was not a repeat (repeatsFarTap): the one that set a far target.
// `at` is that tap's time, moved on by each repeat tap after it, so a chain of quick taps stays a repeat
let lastTapScreen = null;

// Face the door and use it as a tap on it does; with `to`, walk on to that spot once through (door-walk-in.js)
function useDoorThenOnward(door, to = null) {
    // A ground tap only opens a door still known to be unlocked: locked since the tap (the walk there takes a
    // while), it is left alone and he walks toward the spot as any floor tap would
    if (to && door.doorProperties?.locked !== false) {
        movePlayerToPoint(to.x, to.y, { onPersonBlocks: () => window.gameAlert?.("Someone's in the way.", 'info', '', 2500, { low: true }), outsideProps: true });
        return;
    }
    facePlayerToward(door.x, door.y);
    if (window.getTutorialManager) window.getTutorialManager().notifyPlayerInteracted();
    if (!window.handleDoorInteraction) return;
    doorTapOnward = to ? { door, to } : null;
    try { window.handleDoorInteraction(door); } finally { doorTapOnward = null; }
}

// The onward leg of a tap on an object or person past a shut door, once he is through: the ordinary far tap
// (walked to, used or talked to on arrival by pendingTapUse or pendingNpcTalk, with their reach, re-pick and
// refusal rules). An object gone, put away or hidden since the tap, or a person gone, knocked out or turned
// hostile, is left: he stays through the door and nothing is used.
function useTargetPastDoor(target) {
    if (!target || isGone(target) || target.active === false || target.visible === false) return;
    if (target._isNPC) {
        const hs = window.npcHostileSystem;
        if (target.npcId && (hs?.isNPCKO?.(target.npcId) || hs?.isNPCHostile?.(target.npcId))) return;
        walkTowardNpc(target);
        return;
    }
    if (!target.interactable) return;
    walkToObjectThenUse(target);
}

// The walk through stopped against a person. When that is the tapped person, and nobody else is against him,
// they are used from here: talked to if the ordinary reach rule allows it, or else, once he is in their room,
// by the far tap. False: the caller says someone is in the way.
function useBlockingTarget(target) {
    const body = window.player?.body;
    if (!target?._isNPC || !body || isGone(target) || target.active === false || target.visible === false) return false;
    const hs = window.npcHostileSystem;
    if (target.npcId && (hs?.isNPCKO?.(target.npcId) || hs?.isNPCHostile?.(target.npcId))) return false;
    const down = (s) => !!(s?.npcId && window.npcHostileSystem?.isNPCKO?.(s.npcId));
    if (!personAgainst(body, [target], down) || personAgainst(body, allNpcSprites().filter((s) => s !== target), down)) return false;
    if (isObjectInInteractionRange(target)) {
        facePlayerToward(target.x, target.y);
        if (window.getTutorialManager) window.getTutorialManager().notifyPlayerInteracted();
        window.tryInteractWithNPC?.(target);
        return true;
    }
    if (!sameRoomFrom(playerFeet(window.player), target)) return false;
    walkTowardNpc(target);
    return true;
}

// Any room's world rect, loaded or not (the scenario layout), for door-tap-through.js
function roomRectAnyState(id) {
    const room = window.rooms?.[id];
    const pos = room?.position ?? window.roomPositions?.[id];
    const dim = window.roomDimensions?.[id];
    const w = dim?.widthPx ?? room?.map?.widthInPixels;
    const h = dim?.heightPx ?? room?.map?.heightInPixels;
    return pos && w > 0 && h > 0 ? { x: pos.x, y: pos.y, w, h } : null;
}

// Whether this tap is on the thing a tap through a shut door is still on its way to (walking to the door, the door
// opening, walking through), or a far tap past an open way is walking to. Not when something else under it is in
// reach, or has the tap on its own pixels while
// the thing does not (the empty part of a person's frame), or, away from the first tap, is drawn above it
function repeatsFarTap(pointer, scene) {
    const to = pendingDoorUse.get()?.onward || window.doorWalkHeading?.() || openWayTapNow();
    const t = to?.target;
    if (!t || window.MinigameFramework?.currentMinigame || pointer.rightButtonDown() || isInteractionMenuOpen()) return false;
    const cam = scene.cameras.main;
    let { x, y } = tapWorldPoint(pointer, cam);
    const thingsAt = (px, py) => [...findObjectsAtPosition(px, py).filter(o => o.interactable), ...findNPCsAtPosition(px, py)];
    let hits = thingsAt(x, y);
    // The camera follows him, so a double tap at one screen spot lands on another world point (about 45 px in
    // 300 ms). A tap with nothing under it now (no thing, no other door) is taken where it would have landed
    // in the first tap's view: the first tap's world point, moved by how far the finger moved on the screen.
    // Only a quick second tap (the repeat window, longer when the finger has not moved: a slow double tap,
    // 315 ms apart live): a floor tap there later means "go there instead"
    const here = findDoorAtPosition(x, y);
    const sameSpot = !!lastTapScreen && Math.hypot(pointer.x - lastTapScreen.x, pointer.y - lastTapScreen.y) <= 12;
    const quick = !!lastTapScreen && Date.now() - lastTapScreen.at < (sameSpot ? 500 : REPEAT_WINDOW_MS);
    if (!hits.length && quick && (!here || sameDoorway(here, pendingDoorUse.get()?.obj || window.doorWalkDoor?.()))) {
        const z = cam.zoom || 1;
        x = to.x + (pointer.x - lastTapScreen.x) / z;
        y = to.y + (pointer.y - lastTapScreen.y) / z;
        hits = thingsAt(x, y);
    }
    if (!hits.includes(t)) return false;
    const samePlace = Math.hypot(x - to.x, y - to.y) <= TILE_SIZE / 2;
    const alphaAt = tapAlphaAt(scene);
    const onFigure = (s) => opaqueNear(s, x, y, alphaAt);
    const offThing = !onFigure(t);
    // Any door but the one the thing waits behind: a tap on that one would use it again without the thing
    const door = offThing && findDoorAtPosition(x, y);
    if (door && !sameDoorway(door, pendingDoorUse.get()?.obj || window.doorWalkDoor?.())) return false;
    if (hits.some(h => h !== t && (isObjectInInteractionRange(h)
        || (offThing && onFigure(h)) || (!samePlace && drawnAbove(h, t) < 0)))) return false;
    // A repeat restarts the window, so a third quick tap is a repeat too (R1 minor 2)
    if (lastTapScreen) lastTapScreen.at = Date.now();
    return true;
}

// A tap on a spot in the next room, past a shut door that is not locked and not a gate (door-tap-through.js):
// a tap on that door (in reach: used now; far: walked to, then used), and on through it to the spot.
// With `target` (an object or person of the next room tapped from out of reach), the onward leg walks to it and
// uses it as a far tap does (useTargetPastDoor). The tap point decides the door; failing that (a tall object's top
// over the shared wall rows), the middle of the target.
// A target past a locked door: a tap on that door alone (in reach: its lock message or screen now; far: walked
// to, then that). Nothing is walked on to or used afterwards, even once it is unlocked.
function tapThroughShutDoor(x, y, target = null) {
    const player = window.player;
    const roomId = window.currentPlayerRoom;
    if (!player || !roomId) return false;
    const doorFor = (tap) => shutDoorForTap({
        tap,
        playerRoom: roomId,
        doors: window.rooms?.[roomId]?.doorSprites,
        roomRect: roomRectAnyState,
        isGate: (d) => !!window.doorGates?.isGate?.(d) || !!window.doorGates?.groupAtPosition?.(
            d.doorProperties.worldX ?? d.x, d.doorProperties.worldY ?? d.y, d.doorProperties.direction),
        ways: () => openWaysNow(),
        allowLocked: !!target,
        fits: target ? (d) => doorFitsTarget(d, target) : null
    });
    let door = doorFor({ x, y });
    if (!door && target) {
        const b = target.getBounds?.();
        const mid = b ? { x: (b.left + b.right) / 2, y: (b.top + b.bottom) / 2 } : { x: target.x, y: target.y };
        door = doorFor(mid);
        // A person just inside the next room: her middle is over the wall rows the rooms share, her feet are not
        if (!door && target._isNPC) door = doorFor(playerFeet(target));
    }
    if (!door) return false;
    const locked = door.doorProperties.locked !== false;
    const to = locked ? null : (target ? { x, y, target } : { x, y });
    if (Math.hypot(door.x - player.x, door.y - player.y) <= DOOR_INTERACTION_RANGE) {
        // A walk still under way would carry him out of reach before the door has opened. A path still being
        // worked out would start it again, so that goes too
        window.cancelClickToMove?.();
        stopClickToMove();
        // A quick second tap while the door is still opening only moves the spot. Asked after the stop, so the
        // walk-in takes its move count from this tap
        if (to && window.doorWalkRetarget?.(door, to)) return true;
        useDoorThenOnward(door, to);
    } else {
        walkToDoor(door);
        const pend = pendingDoorUse.get();
        if (pend && to) pend.onward = to;
    }
    return true;
}

// A door a tap on `target` (of another room) may go through: it leads to the target's room, and a locked one only
// when the target is just past it, in line with its opening (door-tap-through.js targetInLineWithDoor). A locked door
// far along a long shared wall is no way there: no lock screen, the tap walks toward the target as before
function doorFitsTarget(door, target) {
    const pr = door.doorProperties;
    const room = roomIdOfTarget(target);
    if (room && pr.connectedRoom !== room) return false;
    return pr.locked === false || targetInLineWithDoor(door, target);
}

// The open ways between loaded rooms now (door-tap-through.js openWays)
function openWaysNow() {
    const player = window.player;
    return openWays({
        rooms: window.rooms,
        isOpenGate: (d) => !!player && !!window.doorGates?.walkThroughTarget?.(d, playerFeet(player)),
        joinsOf: (id) => window.outdoorRooms?.joinsOf?.(id),
        isBuilt: (id) => !!window.rooms?.[id]?.buildComplete && !window.roomDormancy?.isDormant?.(id)
    });
}

// A thing of another room he can walk to through open doors, gates that let him by or outdoor joins
function pastOpenWay(target) {
    const from = window.currentPlayerRoom;
    const to = target ? roomIdOfTarget(target) : null;
    return !!from && !!to && to !== from && openlyReachable(from, to, openWaysNow());
}

// The tap point of a far tap on a thing past an open way that is still on its way (walkToObjectThenUse,
// walkTowardNpc), or null
function openWayTapNow() {
    for (const pend of [pendingTapUse.get(), pendingNpcTalk.get()]) if (pend?.openWayTap) return pend.openWayTap;
    return null;
}

// Where a far door click walks: one tile from the door on the player's side
function walkToDoor(door, { walkOnly = false } = {}) {
    const player = window.player;
    if (!player || !door) return;
    // For N/S doors the wall is horizontal, so we offset vertically; for E/W doors the wall is
    // vertical, so we offset horizontally.
    const dir = door.doorProperties.direction;
    let targetX, targetY;
    if (dir === 'north' || dir === 'south') {
        // Stop one tile from the bottom edge of the door (the interaction face). The sprite uses
        // centre origin, so bottom edge = y + TILE_SIZE/2. From the south: one tile below the
        // bottom edge. From the north: one tile above the bottom edge (middle of sprite).
        targetX = door.x;
        targetY = player.y < door.y ? door.y - TILE_SIZE / 2 : door.y + TILE_SIZE;
    } else {
        // E/W door: stop one tile to the player's X-side
        targetX = player.x < door.x ? door.x - TILE_SIZE : door.x + TILE_SIZE;
        targetY = door.y;
    }
    // Route round anyone standing in the way, as the object and person walks do. A person who stands
    // in the doorway on purpose still stops the feet: this only picks the way round, it never pushes through.
    movePlayerToPoint(targetX, targetY, { avoidNpcs: true });
    if (!walkOnly) {
        pendingDoorUse.arm(door, Date.now());
        // The stand point, for the one retry (onPartial above) when the walk ends just out of reach
        const pend = pendingDoorUse.get();
        if (pend) pend.stand = { x: targetX, y: targetY };
    }
}

// Why a pick-one menu entry can no longer be chosen ("Gone.", "Out of reach."), or null (7.1)
function menuEntryState(target) {
    if (!stillThere(target)) return 'Gone.';
    if (target._isNPC && window.npcHostileSystem?.isNPCHostile?.(target.npcId)) return 'Gone.';
    if (!inReachNow(target)) return 'Out of reach.';
    return null;
}

// The tap's pick-one menu: topmost first (D14), opened at the finger on touch (6.3)
function showTapMenu(list, pointer, { fight = false, scene = null } = {}) {
    const sorted = list.map((c, i) => [c, i])
        .sort((a, b) => ((b[0].depth || 0) - (a[0].depth || 0)) || drawnAbove(a[0].sprite, b[0].sprite) || (a[1] - b[1]))
        .map(pair => pair[0]);
    const ev = pointer?.event || {};
    const finger = ev.changedTouches?.[0] || ev.touches?.[0] || null;
    let cx = finger ? finger.clientX : ev.clientX;
    let cy = finger ? finger.clientY : ev.clientY;
    if (!Number.isFinite(cx) || !Number.isFinite(cy)) {
        const canvas = pointer?.manager?.canvas;
        const rect = canvas?.getBoundingClientRect?.();
        if (rect && canvas.width && canvas.height) {
            cx = rect.left + (pointer.x * rect.width) / canvas.width;
            cy = rect.top + (pointer.y * rect.height) / canvas.height;
        }
    }
    // Each world thing shows its own sprite at 2x (NPCs their headshot), and each entry checks
    // its target while the menu is open (7.1)
    const icons = menuIconsFor(sorted);
    sorted.forEach((c, i) => {
        if (icons[i]) c.icon = icons[i];
        if (c.sprite && !c.check) c.check = () => menuEntryState(c.sprite);
    });
    const touch = !!pointer?.wasTouch;
    showInteractionMenu(sorted, cx, cy, undefined, {
        numberKeys: !fight, keyboard: !fight, touch, holdKeys: !fight, shorten: true,
        avoid: tappedScreenBox(sorted, pointer, scene)   // the menu goes clear of them (6.3); a desktop one only when its usual place would crowd them
    });
}

// The client-pixel box round the tapped things' sprites, or null when it cannot be worked out
function tappedScreenBox(list, pointer, scene) {
    try {
        const cam = scene?.cameras?.main;
        const canvas = pointer?.manager?.canvas;
        const rect = canvas?.getBoundingClientRect?.();
        if (!cam || !rect || !canvas.width || !canvas.height) return null;
        const view = cam.worldView;
        const zoom = cam.zoom || 1;
        const box = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
        for (const c of list) {
            const bounds = c.sprite?.getBounds?.();
            if (!bounds) continue;
            box.left = Math.min(box.left, bounds.left); box.top = Math.min(box.top, bounds.top);
            box.right = Math.max(box.right, bounds.right); box.bottom = Math.max(box.bottom, bounds.bottom);
        }
        if (!Number.isFinite(box.left)) return null;
        const scaleX = rect.width / canvas.width;
        const scaleY = rect.height / canvas.height;
        const toX = (wx) => rect.left + (wx - view.x) * zoom * scaleX;
        const toY = (wy) => rect.top + (wy - view.y) * zoom * scaleY;
        return { left: toX(box.left), top: toY(box.top), right: toX(box.right), bottom: toY(box.bottom) };
    } catch (e) { return null; }
}

/**
 * Every NPC sprite whose frame holds the clicked position, nearest centre first. Knocked-out
 * NPCs lie on the ground and do not intercept clicks meant for movement past them.
 * @param {number} worldX - World X coordinate
 * @param {number} worldY - World Y coordinate
 * @returns {Array<Object>}
 */
function findNPCsAtPosition(worldX, worldY) {
    const found = [];
    const koSystem = window.npcHostileSystem;
    Object.values(window.rooms || {}).forEach(room => {
        if (!room.npcSprites || !Array.isArray(room.npcSprites)) return;
        room.npcSprites.forEach(npcSprite => {
            if (!npcSprite || isGone(npcSprite) || !npcSprite.visible) return;
            if (koSystem && npcSprite.npcId && koSystem.isNPCKO(npcSprite.npcId)) return;
            const bounds = npcSprite.getBounds();
            if (worldX >= bounds.left && worldX <= bounds.right && worldY >= bounds.top && worldY <= bounds.bottom) {
                found.push([npcSprite, Math.hypot(worldX - npcSprite.x, worldY - npcSprite.y)]);
            }
        });
    });
    return found.sort((a, b) => a[1] - b[1]).map(pair => pair[0]);
}

/** The NPC sprite at the clicked position with the nearest centre, or null. */
function findNPCAtPosition(worldX, worldY) {
    return findNPCsAtPosition(worldX, worldY)[0] ?? null;
}

/**
 * Find a door sprite at the clicked position.
 * Door sprites live in room.doorSprites, not room.objects, so they are invisible
 * to findObjectsAtPosition.  We use sprite bounds for accurate hit-testing and
 * return the closest door whose bounding box contains the click point.
 *
 * @param {number} worldX - World X coordinate
 * @param {number} worldY - World Y coordinate
 * @returns {Object|null} Door sprite if found, null otherwise
 */
function findDoorAtPosition(worldX, worldY) {
    let closestDoor = null;
    let closestDistance = Infinity;

    Object.entries(window.rooms).forEach(([roomId, room]) => {
        if (!room.doorSprites || !Array.isArray(room.doorSprites)) return;

        room.doorSprites.forEach(doorSprite => {
            // Skip destroyed / inactive sprites
            if (!doorSprite || !doorSprite.active || doorSprite.scene === null) return;
            if (!doorSprite.doorProperties) return;
            // The two sprites of a shared doorway tie on distance: the one in the player's room wins (as the tap path does)
            if (sharedTwinYieldsToCurrentRoom(doorSprite, window.rooms, window.currentPlayerRoom)) return;

            try {
                const bounds = doorSprite.getBounds();
                if (worldX >= bounds.left && worldX <= bounds.right &&
                    worldY >= bounds.top  && worldY <= bounds.bottom) {
                    const dx = worldX - doorSprite.x;
                    const dy = worldY - doorSprite.y;
                    const distance = Math.sqrt(dx * dx + dy * dy);
                    if (distance < closestDistance) {
                        closestDistance = distance;
                        closestDoor = doorSprite;
                    }
                }
            } catch (e) {
                // getBounds() may fail for graphics fallback objects — skip them
            }
        });
    });

    return closestDoor;
}

// Hide a room
function hideRoom(roomId) {
    if (window.rooms[roomId]) {
        const room = window.rooms[roomId];
        
        // Hide all layers
        Object.values(room.layers).forEach(layer => {
            if (layer && layer.setVisible) {
                layer.setVisible(false);
                layer.setAlpha(0);
            }
        });

        // Hide all objects (both active and inactive)
        if (room.objects) {
            Object.values(room.objects).forEach(obj => {
                if (obj && obj.setVisible) {
                    obj.setVisible(false);
                }
            });
        }
    }
}

 
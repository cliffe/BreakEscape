# Phase 10b: batched live re-runs (Haiku; stuck claims re-run on Sonnet)

Each 10b packet passed static proof only (unit tests, existing tests, validator). These are the live checks owed.

| Packet | Scenarios | What to check live |
|---|---|---|
| E3 concern-form picked globals | test_exercise_station (`scenario.json.erb:83`); driver candidates `tools/playtest/ca0_proofs/ca13-live-proof-station.mjs` | finish the concern form: `<prefix>picked_<chip>` globals set before `<prefix>done`; reopen writes nothing new |
| E6 esd activatedVar | m04_critical_failure (`attack_prevented`), sis02_energy (three ESD objects on `esd_activated`) | press, close, reopen: starts pressed; sis02 ending lines and Marcus radio lines unchanged (order: authored flags before `esd_activated`) |
| E10 mixer-match onMatched | m06_follow_the_money, test-blockchain-explorer | mixer step still sets `traced_fund_slot`; no new globals (nobody sets onMatched yet) |
| E11 coverage form submittedVar/headerOrg | sis03_cyber_insurance | unchanged behaviour (no submittedVar set); header still "Meridian Cyber Insurance" |
| E12 nsm writeGlobal | sis01_healthcare, test-network-segmentation-plan | SEVER path: `network_isolated`, `isolation_authorised` reach ink live; triggers on them fire once |
| E4 rfid cardId/cardOwner/targetId | m05_insider_trading, m07_architects_gambit | clone and emulate at a door reader: unchanged play; payloads carry `cardId`, `targetId` (door connectedRoom). `cardOwner` = clone source NPC, else `cardData.owner` (orchestrator accepted) |
| E5 unlock `method` | every lock; row names m01_first_contact, m02_ransomed_trust, lockpick_gauntlet | doors open as before; `door_unlocked`/`item_unlocked` carry `method` (`lockpick`, `key`, `pin`; others default to lockType; `npc` on NPC-approved retry) |
| E7 per-record writes | sis01_healthcare, sis02_energy (log-filter), sis03_cyber_insurance (forensic platform) | old paths unchanged (nobody sets onOpen/onView/negated showIf yet); forensic `showIf` bare names behave as before |

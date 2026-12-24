// Instructions shown to touch and mouse players alike use words that suit both, not "Click" alone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const js = (p) => readFileSync(new URL(`../../public/break_escape/js/${p}`, import.meta.url), 'utf8');
const files = {
    'music/ending-audio.js': ['TAP, CLICK OR PRESS ANY KEY TO PLAY THE ENDING'],
    'minigames/network-segmentation-map/network-segmentation-map-minigame.js': ['select an orange dashed line'],
    'minigames/shared-desk/shared-desk-model.js': ['Look round and choose.'],
    'minigames/sheet-marker/sheet-marker-defaults.js': ['Select a name.', 'Select cells on the sheet', 'Select {name} to go back.',
        'Select a jotted cell', 'Select a column heading'],
    'minigames/network-architecture/network-architecture-minigame.js': ['Select any system node'],
    'minigames/lockpicking/lockpicking-game-phaser.js': ['press and hold a pin', 'Select the key to insert it'],
    'minigames/vm-launcher/vm-launcher-minigame.js': ['select the console button below'],
    'minigames/biometrics/biometrics-minigame.js': ['Select a highlighted surface'],
    'minigames/bluetooth/bluetooth-scanner-minigame.js': ['Select devices to save'],
};

for (const [file, wanted] of Object.entries(files)) {
    test(`touch-neutral wording: ${file}`, () => {
        const src = js(file);
        for (const text of wanted) assert.ok(src.includes(text), text);
    });
}

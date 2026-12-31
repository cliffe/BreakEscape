// Sprite selection UI:
// - Grid of static headshot images (HTML)
// - 160x160 Phaser canvas showing breathing-idle of selected sprite

import { MORE_BELOW_TEXT } from '../utils/more-below.js';
import { scrollOnWhenTapped } from '../utils/scroll-cue.js';

const PREVIEW_SIZE = 160;
// The sprite frames are 80px, so the preview is drawn at a whole-number scale of them. The default
// is 2x in a 160px canvas; a host page can ask for a bigger one with the CSS custom property
// --pk-preview-scale on the container (a whole number), and sizes the container to match.
const FRAME_SIZE = 80;
let previewSize = PREVIEW_SIZE;

function previewSizeFor(containerId) {
  const el = document.getElementById(containerId);
  const scale = el ? parseInt(getComputedStyle(el).getPropertyValue('--pk-preview-scale'), 10) : NaN;
  return scale >= 1 && scale <= 8 ? scale * FRAME_SIZE : PREVIEW_SIZE;
}

function atlasFilename(spriteKey) {
  return spriteKey;
}

let phaserGame = null;
let currentPreviewSprite = null;
let initialSelectedSprite = null;

let stopMoreBelow = null;
// The radio listeners of the current preview: the menu's form stays in the page between opens
let radioListeners = null;

/**
 * The preferences modal's "More below" cue: .has-more-below on the scrolling body while it goes on
 * past its bottom edge. Safe to call on every open: it drops the last watcher first, and it drops
 * itself when the modal is hidden.
 * @returns {() => void} stop watching
 */
export function watchModalMoreBelow(doc = document) {
  if (stopMoreBelow) stopMoreBelow();
  const modal = doc.getElementById('player-preferences-modal');
  const body = modal?.querySelector('.player-preferences-modal-body');
  if (!body) return () => {};
  const win = doc.defaultView;

  let cue = body.querySelector('.pp-more-below');
  if (!cue) {
    cue = doc.createElement('div');
    cue.className = 'pp-more-below';
    cue.setAttribute('aria-hidden', 'true');
    const words = doc.createElement('span');
    words.textContent = MORE_BELOW_TEXT;
    cue.appendChild(words);
    body.appendChild(cue);
  }

  const update = () => {
    body.classList.toggle('has-more-below', body.scrollHeight - body.clientHeight - body.scrollTop > 2);
  };
  body.classList.remove('has-more-below');
  // A tap on the label scrolls the body on; a finger just above it counts too, as the label is
  // short (AFTER_RELEASE row 60). It sits sticky inside the body, so a swipe on it scrolls natively.
  const stopTaps = scrollOnWhenTapped(body, cue, { coverPx: () => cue.offsetHeight || 0, reach: true });
  body.addEventListener('scroll', update, { passive: true });
  // load doesn't bubble: capture it, so late headshots are counted
  body.addEventListener('load', update, true);
  win.addEventListener('resize', update);
  // the body resizes with the window; its groups resize when their own content changes
  const sizes = win.ResizeObserver ? new win.ResizeObserver(update) : null;
  if (sizes) [body, ...body.children].forEach(el => sizes.observe(el));
  let frame = null;
  const hidden = new win.MutationObserver(() => {
    if (modal.style.display === 'none') stop();
    else update();
  });
  hidden.observe(modal, { attributes: true, attributeFilter: ['style'] });

  const stop = () => {
    stopTaps();
    body.removeEventListener('scroll', update);
    body.removeEventListener('load', update, true);
    win.removeEventListener('resize', update);
    sizes?.disconnect();
    hidden.disconnect();
    if (frame !== null) win.cancelAnimationFrame?.(frame);
    body.classList.remove('has-more-below');
    if (stopMoreBelow === stop) stopMoreBelow = null;
  };
  stopMoreBelow = stop;
  // the modal is shown after this call returns, so measure on the next frame
  frame = win.requestAnimationFrame ? win.requestAnimationFrame(update) : null;
  return stop;
}

export function initializeSpritePreview(sprites, selectedSprite, containerIdOverride = null) {
  console.log('🎨 Initializing sprite preview...', { sprites: sprites.length, selectedSprite, containerIdOverride });
  initialSelectedSprite = selectedSprite || null;

  // The last preview's listeners would load into its destroyed game (a TypeError on 'json')
  radioListeners?.abort();
  radioListeners = new AbortController();
  const { signal } = radioListeners;

  // Destroy previous Phaser game instance to avoid stacking canvases
  if (phaserGame) {
    phaserGame.destroy(true);
    phaserGame = null;
    currentPreviewSprite = null;
  }

  // Use custom container ID if provided, otherwise use default
  const containerId = containerIdOverride || 'sprite-preview-canvas-container';
  previewSize = previewSizeFor(containerId);
  if (containerIdOverride === 'sprite-preview-canvas-container-modal') watchModalMoreBelow(document);
  const formId = containerIdOverride === 'sprite-preview-canvas-container-modal'
    ? 'preference-form-modal'
    : 'preference-form';

  class PreviewScene extends Phaser.Scene {
    constructor() {
      super({ key: 'Preview' });
    }

    create() {
      if (signal.aborted) return;
      if (initialSelectedSprite) {
        loadAndShowSprite(this, initialSelectedSprite);
      }
      // Listen for radio changes
      const form = document.getElementById(formId);
      if (form) {
        const radios = form.querySelectorAll('input[type="radio"][name*="selected_sprite"]');
        radios.forEach(radio => {
          radio.addEventListener('change', (e) => {
            const sprite = e.target.value;
            loadAndShowSprite(this, sprite);
          }, { signal });
        });
      }
    }
  }

  const config = {
    type: Phaser.AUTO,
    parent: containerId,
    width: previewSize,
    height: previewSize,
    transparent: true,
    pixelArt: true,
    antialias: false,
    roundPixels: true,
    scale: {
      mode: Phaser.Scale.NONE
    },
    // Only a picture: left on, Phaser swallows a swipe that starts on it and the sheet does not scroll.
    input: { touch: false },
    scene: [PreviewScene]
  };

  phaserGame = new Phaser.Game(config);
}

function loadAndShowSprite(scene, spriteKey) {
  const filename = atlasFilename(spriteKey);
  const atlasPath = `/break_escape/assets/characters/${filename}.png`;
  const jsonPath = `/break_escape/assets/characters/${filename}.json`;

  // Remove previous preview sprite
  if (currentPreviewSprite) {
    currentPreviewSprite.destroy();
    currentPreviewSprite = null;
  }

  if (scene.textures.exists(spriteKey)) {
    showSpriteInPreview(scene, spriteKey);
    return;
  }

  scene.load.atlas(spriteKey, atlasPath, jsonPath);
  scene.load.once('complete', () => {
    showSpriteInPreview(scene, spriteKey);
  });
  scene.load.start();
}

function showSpriteInPreview(scene, spriteKey) {
  if (currentPreviewSprite) {
    currentPreviewSprite.destroy();
  }

  const x = previewSize / 2;
  const y = previewSize / 2;

  currentPreviewSprite = scene.add.sprite(x, y, spriteKey);
  currentPreviewSprite.setScale(previewSize / FRAME_SIZE);

  const animKey = `${spriteKey}-preview-south`;
  if (!scene.anims.exists(animKey)) {
    const texture = scene.textures.get(spriteKey);
    const frameNames = texture.getFrameNames();

    // Prefer breathing-idle_south; fallback to walk_south (e.g. male_office_worker has no breathing-idle)
    const prefixes = ['breathing-idle_south_frame_', 'walk_south_frame_'];
    let frames = [];
    for (const prefix of prefixes) {
      frames = frameNames.filter(f => f.startsWith(prefix));
      if (frames.length > 0) break;
    }

    if (frames.length > 0) {
      frames.sort((a, b) => {
        const aNum = parseInt(a.match(/frame_(\d+)/)?.[1] || '0');
        const bNum = parseInt(b.match(/frame_(\d+)/)?.[1] || '0');
        return aNum - bNum;
      });

      scene.anims.create({
        key: animKey,
        frames: frames.map(frameName => ({ key: spriteKey, frame: frameName })),
        frameRate: 8,
        repeat: -1
      });

      currentPreviewSprite.play(animKey);
    } else {
      // No south animation (e.g. some atlases use different naming) – show first frame
      const firstFrame = frameNames[0];
      if (firstFrame) currentPreviewSprite.setFrame(firstFrame);
    }
  } else {
    currentPreviewSprite.play(animKey);
  }

  console.log('✓ Preview updated:', spriteKey);
}

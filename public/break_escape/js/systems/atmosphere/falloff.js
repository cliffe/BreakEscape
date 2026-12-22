/**
 * ditherFalloff (slice A6). Registered here with no build function, so Settings shows no row. lighting.js reads
 * the key through window.atmosphere.effectConfig('ditherFalloff', ...) and builds the dithered light textures itself.
 */
import { registerEffect } from './registry.js';

registerEffect('ditherFalloff', {});

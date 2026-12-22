// Applies a wall-top pattern to raw RGBA read from stdin; raw RGBA to stdout, band and palette JSON to stderr.
// Run through scripts/room_gen/wall_top_sample.py. Usage: node wall_top_sample.mjs <w> <h> <material> [seed]
import { detectBand, paletteFor, paintBand } from '../../public/break_escape/js/systems/wall-top-patterns.js';

const [w, h, material, seed] = [Number(process.argv[2]), Number(process.argv[3]), process.argv[4] || 'stone', Number(process.argv[5] || 1)];
const chunks = [];
for await (const c of process.stdin) chunks.push(c);
const data = new Uint8ClampedArray(Buffer.concat(chunks));
if (data.length !== w * h * 4) throw new Error(`expected ${w * h * 4} bytes, got ${data.length}`);
const band = detectBand(data, w, h);
const palette = paletteFor(material, data, w, h, band);
const out = paintBand(data, w, h, material, { band, palette, seed }); // null: nothing painted, sheet kept
process.stderr.write(JSON.stringify({ band, palette, painted: !!out }));
process.stdout.write(Buffer.from((out ?? data).buffer));

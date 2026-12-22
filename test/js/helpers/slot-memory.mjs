// Fixture /proc files for tools/heavy-slot.sh, so that a test never depends on this machine's memory.
import { writeFileSync, renameSync } from 'node:fs';
import { join } from 'node:path';

// Write meminfo and pressure files into dir; .set() replaces them whole, .env points heavy-slot.sh at them.
export function memoryFixture(dir, first = {}, name = '') {
    const meminfo = join(dir, `${name}meminfo`);
    const pressure = join(dir, `${name}pressure`);
    const put = (file, text) => { writeFileSync(`${file}.new`, text); renameSync(`${file}.new`, file); };
    const set = ({ gb = 1000, full = 0 } = {}) => {
        put(meminfo, `MemTotal:       2000000000 kB\nMemFree:          100000 kB\nMemAvailable:   ${Math.round(gb * 1048576)} kB\n`);
        put(pressure, `some avg10=0.00 avg60=0.00 avg300=0.00 total=0\nfull avg10=${full.toFixed(2)} avg60=0.00 avg300=0.00 total=0\n`);
    };
    set(first);
    return { set, env: { HEAVY_SLOT_MEMINFO: meminfo, HEAVY_SLOT_PRESSURE: pressure } };
}

// The env for a test that only needs memory to be no obstacle (its own files, apart from a test's fixture).
export const plentyOfMemory = (dir) => memoryFixture(dir, {}, 'plenty-').env;

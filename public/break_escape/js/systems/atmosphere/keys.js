/**
 * The scenario keys under `atmosphere` (top level, or a room's lighting.atmosphere) and what each one
 * is called in Settings. One line per key: scripts/validate_atmosphere.rb reads the quoted ids below
 * from this file (so the validator cannot drift), and the schema lists the same keys.
 *
 * `cheap` marks the effects that still run at the "reduced" level (a handful of sprites or one matrix).
 */
export const ATMOSPHERE_KEYS = [
    { id: 'dropShadows',   cheap: true,  label: 'Drop shadows' },
    { id: 'vignette',      cheap: true,  label: 'Screen vignette' },
    { id: 'ditherFalloff', cheap: false, label: 'Dithered light falloff' },
    { id: 'fogParallax',   cheap: false, label: 'Fog depth' },
    { id: 'dust',          cheap: false, label: 'Dust motes' },
    { id: 'waterLap',      cheap: false, label: 'Water foam' },
    { id: 'rain',          cheap: false, label: 'Rain and spray' },
    { id: 'lightning',     cheap: false, label: 'Lightning' },
    { id: 'windowRain',    cheap: false, label: 'Rain on windows' },
    { id: 'windowLight',   cheap: true,  label: 'Window daylight' },
    { id: 'screenLight',   cheap: true,  label: 'Screen light on faces' },
    { id: 'steam',         cheap: false, label: 'Steam' },
    { id: 'coldBreath',    cheap: false, label: 'Cold breath' },
    { id: 'roomGrade',     cheap: true,  label: 'Room colour grade' },
    { id: 'probe',         cheap: false, label: 'Test marker' },
];

export const ATMOSPHERE_KEY_IDS = ATMOSPHERE_KEYS.map(k => k.id);

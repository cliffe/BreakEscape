/**
 * RFID Protocol Definitions
 *
 * Defines the four supported RFID protocols with their security characteristics
 * and capabilities. Used throughout the RFID minigame system for protocol-specific
 * behavior and UI rendering.
 */

export const RFID_PROTOCOLS = {
  'EM4100': {
    name: 'EM-Micro EM4100',
    frequency: '125kHz',
    security: 'low',
    capabilities: {
      read: true,
      clone: true,
      emulate: true
    },
    hexLength: 10,
    color: '#FF6B6B',
    icon: 'warning',  // a pixel icon name (rfid-ui.js pixelIcon)
    description: 'Legacy read-only card with no encryption'
  },

  'MIFARE_Classic_Weak_Defaults': {
    name: 'MIFARE Classic 1K (Default Keys)',
    frequency: '13.56MHz',
    security: 'low',
    capabilities: {
      read: true,      // Dictionary attack works instantly
      clone: true,
      emulate: true
    },
    attackTime: 'instant',
    sectors: 16,
    hexLength: 8,
    color: '#FF6B6B',  // Red like EM4100 - equally weak
    icon: 'warning',  // a pixel icon name (rfid-ui.js pixelIcon)
    description: 'Encrypted card using factory default keys (FFFFFFFFFFFF)'
  },

  'MIFARE_Classic_Custom_Keys': {
    name: 'MIFARE Classic 1K (Custom Keys)',
    frequency: '13.56MHz',
    security: 'medium',
    capabilities: {
      read: 'with-keys',
      clone: 'with-keys',
      emulate: true
    },
    attackTime: '30sec',
    sectors: 16,
    hexLength: 8,
    color: '#4ECDC4',  // Teal for medium security
    icon: 'lock',  // a pixel icon name (rfid-ui.js pixelIcon)
    description: 'Encrypted card with custom keys - requires attack to crack'
  },

  'MIFARE_DESFire': {
    name: 'MIFARE DESFire EV2',
    frequency: '13.56MHz',
    security: 'high',
    capabilities: {
      read: false,
      clone: false,
      emulate: 'uid-only'
    },
    hexLength: 14,
    color: '#95E1D3',
    icon: 'lock',  // a pixel icon name (rfid-ui.js pixelIcon)
    description: 'High security with 3DES/AES encryption - UID only'
  }
};

/**
 * Common MIFARE keys used in dictionary attacks
 * Ordered by likelihood (factory default first)
 */
export const MIFARE_COMMON_KEYS = [
  'FFFFFFFFFFFF', // Factory default (most common)
  '000000000000',
  'A0A1A2A3A4A5',
  'D3F7D3F7D3F7',
  '123456789ABC',
  'AABBCCDDEEFF',
  'B0B1B2B3B4B5',
  '4D3A99C351DD',
  '1A982C7E459A',
  'AA1234567890',
  'A0478CC39091',
  '533CB6C723F6',
  '8FD0A4F256E9'
];

/**
 * Attack duration constants (milliseconds)
 */
export const ATTACK_DURATIONS = {
  darkside: 30000,    // 30 seconds - crack from scratch
  darksideWeak: 10000, // 10 seconds - crack weak crypto faster
  nested: 10000,      // 10 seconds - crack with known key
  dictionary: 0       // Instant
};

/** Bounds for a per-card Darkside duration override (ms). */
export const DARKSIDE_MS_MIN = 3000;
export const DARKSIDE_MS_MAX = 120000;

/**
 * Resolve the Darkside duration for a card.
 * A card may carry an optional `darksideMs` (number of milliseconds) that replaces the
 * protocol default. Absent or invalid values (non-number, NaN, Infinity, <= 0) keep the
 * default; valid values clamp to DARKSIDE_MS_MIN..DARKSIDE_MS_MAX.
 * @param {Object} cardData - Card data (may be undefined)
 * @param {number} defaultMs - Protocol default duration
 * @returns {number} Duration in milliseconds
 */
export function resolveDarksideDuration(cardData, defaultMs) {
  const v = cardData ? cardData.darksideMs : undefined;
  if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0) return defaultMs;
  return Math.min(DARKSIDE_MS_MAX, Math.max(DARKSIDE_MS_MIN, v));
}

/**
 * Get protocol information by protocol name
 * @param {string} protocol - Protocol name
 * @returns {Object} Protocol info object
 */
export function getProtocolInfo(protocol) {
  return RFID_PROTOCOLS[protocol] || RFID_PROTOCOLS['EM4100'];
}

/**
 * Detect protocol from card data
 * Supports both new (rfid_protocol) and legacy formats
 * @param {Object} cardData - Card scenario data
 * @returns {string} Protocol name
 */
export function detectProtocol(cardData) {
  // New format - explicit protocol
  if (cardData.rfid_protocol) {
    return cardData.rfid_protocol;
  }

  // Legacy format - detect from structure
  if (cardData.rfid_hex) {
    return 'EM4100';
  }

  // Default
  return 'EM4100';
}

/**
 * Check if protocol supports instant cloning
 * @param {string} protocol - Protocol name
 * @returns {boolean} True if can clone instantly
 */
export function supportsInstantClone(protocol) {
  return protocol === 'EM4100' || protocol === 'MIFARE_Classic_Weak_Defaults';
}

/**
 * Check if protocol requires key attacks
 * @param {string} protocol - Protocol name
 * @returns {boolean} True if needs attack
 */
export function requiresKeyAttack(protocol) {
  return protocol === 'MIFARE_Classic_Custom_Keys';
}

/**
 * Check if protocol is UID-only
 * @param {string} protocol - Protocol name
 * @returns {boolean} True if only UID can be saved
 */
export function isUIDOnly(protocol) {
  return protocol === 'MIFARE_DESFire';
}

/**
 * Check if card is MIFARE variant
 * @param {string} protocol - Protocol name
 * @returns {boolean} True if MIFARE protocol
 */
export function isMIFARE(protocol) {
  return protocol.startsWith('MIFARE_');
}

/**
 * What the cloner says while it reads a card, and how long the read takes. The point
 * is the contrast: an EM4100 card has no crypto, so its ID comes off in under a
 * second; a MIFARE Classic card gives up its UID just as fast, but its sectors are
 * encrypted and need their keys recovered before they can be read.
 * @param {string} protocol - Protocol name
 * @returns {{readMs: number, band: string, cryptoLine: string, cryptoClass: string}}
 */
export function getReadProfile(protocol) {
  switch (protocol) {
    case 'MIFARE_Classic_Weak_Defaults':
    case 'MIFARE_Classic_Custom_Keys':
      return { readMs: 1200, band: '13.56 MHz  MIFARE Classic',
        cryptoLine: 'UID read in clear. Sectors encrypted', cryptoClass: 'locked' };
    case 'MIFARE_DESFire':
      return { readMs: 1200, band: '13.56 MHz  DESFire',
        cryptoLine: 'AES encrypted: UID only', cryptoClass: 'locked' };
    default:
      return { readMs: 800, band: '125 kHz  EM4100',
        cryptoLine: 'No encryption: ID read in clear', cryptoClass: 'open' };
  }
}

/**
 * Get security level display text
 * @param {string} security - Security level ('low', 'medium', 'high')
 * @returns {string} Display text
 */
export function getSecurityDisplay(security) {
  const displays = {
    'low': 'LOW',
    'medium': 'MEDIUM',
    'high': 'HIGH'
  };
  return displays[security] || security.toUpperCase();
}

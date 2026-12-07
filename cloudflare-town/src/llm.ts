/**
 * BYO-key envelope encryption (Web Crypto AES-256-GCM, native in Cloudflare Workers & Node 22+)
 * plus a strict-JSON async LLM brain adapter that fails silently to the routine brain.
 */

const enc = new TextEncoder();
const dec = new TextDecoder();

async function deriveAesKey(secret: string): Promise<CryptoKey> {
  const hash = await crypto.subtle.digest('SHA-256', enc.encode(secret));
  return crypto.subtle.importKey('raw', hash, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

export async function encryptApiKey(plaintextKey: string, masterSecret: string): Promise<string> {
  const key = await deriveAesKey(masterSecret);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(plaintextKey));
  const combined = new Uint8Array(iv.length + cipher.byteLength);
  combined.set(iv, 0);
  combined.set(new Uint8Array(cipher), iv.length);
  let bin = '';
  for (let i = 0; i < combined.length; i++) bin += String.fromCharCode(combined[i]);
  return btoa(bin);
}

export async function decryptApiKey(tokenB64: string, masterSecret: string): Promise<string> {
  const key = await deriveAesKey(masterSecret);
  const bin = atob(tokenB64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const iv = bytes.slice(0, 12);
  const body = bytes.slice(12);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, body);
  return dec.decode(plain);
}

export interface LlmDecision {
  action: 'go' | 'stay' | 'say';
  zoneId?: string;
  say?: string;
}

/**
 * Validate a strict JSON LLM brain output against allowed zone IDs.
 * Any malformed or out-of-menu answer returns null -> silent fallback to routine brain.
 */
export function validateLlmDecision(raw: string, validZoneIds: Set<string>): LlmDecision | null {
  try {
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) return null;
    const obj = JSON.parse(match[0]);
    if (!obj || typeof obj !== 'object') return null;
    if (obj.action === 'stay') return { action: 'stay' };
    if (obj.action === 'go' && typeof obj.zoneId === 'string' && validZoneIds.has(obj.zoneId)) {
      return { action: 'go', zoneId: obj.zoneId };
    }
    if (obj.action === 'say' && typeof obj.say === 'string' && obj.say.trim().length > 0) {
      return { action: 'say', say: obj.say.trim().slice(0, 120) };
    }
    return null;
  } catch {
    return null;
  }
}

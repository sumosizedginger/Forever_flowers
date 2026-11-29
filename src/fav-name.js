// Her name travels in the link's hash (never sent to any server), encoded so
// the link looks clean. A plain #to=Name works too.
import { WORDS } from './fav-config.js';

const OK = /^[\p{L}\p{M}][\p{L}\p{M}\s.'’\-]*$/u;

function clean(s) {
  if (typeof s !== 'string') return null;
  const t = s.normalize('NFC').replace(/\s+/g, ' ').trim().slice(0, WORDS.maxName);
  return t && OK.test(t) ? t : null;
}

export function encodeName(name) {
  const bytes = new TextEncoder().encode(name);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeB64(h) {
  try {
    const b = h.replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(b + '==='.slice((b.length + 3) % 4));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch (e) { return null; }
}

export function readName(hash) {
  const h = (hash || '').replace(/^#/, '');
  if (!h) return null;
  if (/^to=/i.test(h)) {
    try { return clean(decodeURIComponent(h.slice(3).replace(/\+/g, ' '))); } catch (e) { return null; }
  }
  return clean(decodeB64(h));
}

export function linkFor(name, base) {
  return `${base}#${encodeName(name)}`;
}

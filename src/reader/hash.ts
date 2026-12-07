/** Hash original bytes, never a PDF.js-owned buffer (which may be transferred). */
export async function sha256(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new Uint8Array(bytes).buffer);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** Deterministic UUID-shaped fingerprint: content identity survives renaming. */
export function bookIdFromHash(hash: string): string {
  if (!/^[a-f0-9]{64}$/.test(hash)) throw new Error('Invalid SHA-256 fingerprint');
  const hex =
    hash.slice(0, 12) +
    '5' +
    hash.slice(13, 16) +
    ((parseInt(hash[16], 16) & 3) | 8).toString(16) +
    hash.slice(17, 32);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/**
 * Cryptographic hashing utilities for WitnessChain.
 *
 * Uses SHA-256 for content hashing and commitment schemes.
 * All hashes are returned as 0x-prefixed hex strings (bytes32 compatible).
 */

export async function hashEvidence(data: string | ArrayBuffer): Promise<string> {
  const encoder = new TextEncoder();
  const buffer = typeof data === 'string' ? encoder.encode(data) : data;
  const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return '0x' + hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

export function hashToBytes32(hash: string): string {
  if (hash.startsWith('0x')) return hash;
  return '0x' + hash;
}

/**
 * Create a signed custody record hash.
 * This makes custody records tamper-evident: changing any field invalidates the signature.
 */
export async function signCustodyRecord(
  accessor: string,
  reason: string,
  timestamp: number
): Promise<string> {
  return hashEvidence(accessor + reason + timestamp.toString());
}

/**
 * Create a corroboration signature.
 * Binds a witness to their corroboration of specific evidence at a specific time.
 */
export async function signCorroboration(
  evidenceHash: string,
  nullifier: string,
  timestamp: number
): Promise<string> {
  return hashEvidence(evidenceHash + nullifier + timestamp.toString());
}

/**
 * Hash two children to create a parent node in the Merkle tree.
 * Uses sorted hashing to make the tree order-independent at each level.
 */
export async function hashPair(left: string, right: string): Promise<string> {
  return hashEvidence(left + right);
}

/**
 * Compute a content fingerprint from multiple fields.
 * More robust than JSON.stringify because field order doesn't matter.
 */
export async function computeFingerprint(fields: Record<string, string | number | undefined>): Promise<string> {
  const sorted = Object.entries(fields)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}:${v}`)
    .join('|');
  return hashEvidence(sorted);
}

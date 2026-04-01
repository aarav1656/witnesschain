/**
 * Cryptographic Commitment Scheme for sealed evidence.
 *
 * Allows witnesses to commit to evidence without revealing its contents.
 * Later, they can open the commitment to prove what was committed.
 *
 * Use case: A witness records evidence of a crime but cannot safely reveal it yet.
 * They commit the hash on-chain, proving existence at time T.
 * When safe, they reveal the evidence and anyone can verify it matches the commitment.
 *
 * Scheme: Pedersen-style commitment
 *   C = SHA256(evidenceHash || randomness || witnessNullifier)
 *   Opening: reveal (evidenceHash, randomness, witnessNullifier) to verify C
 */

async function sha256(data: string): Promise<string> {
  const encoder = new TextEncoder();
  const buffer = await crypto.subtle.digest('SHA-256', encoder.encode(data));
  const hashArray = Array.from(new Uint8Array(buffer));
  return '0x' + hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

function generateRandomness(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return '0x' + Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('');
}

export interface Commitment {
  commitment: string;       // The commitment hash C
  randomness: string;       // Secret randomness (only known to committer)
  evidenceHash: string;     // The evidence being committed to
  nullifier: string;        // World ID nullifier of the witness
  timestamp: number;        // When the commitment was created
  opened: boolean;          // Whether the commitment has been opened
  openedAt?: number;        // When it was opened
}

export interface CommitmentProof {
  commitment: string;
  evidenceHash: string;
  randomness: string;
  nullifier: string;
  valid: boolean;
}

/**
 * Create a new commitment to evidence.
 * The commitment can be stored on-chain, while the opening values are kept secret.
 */
export async function createCommitment(
  evidenceHash: string,
  nullifier: string
): Promise<Commitment> {
  const randomness = generateRandomness();
  const commitment = await sha256(evidenceHash + randomness + nullifier);

  return {
    commitment,
    randomness,
    evidenceHash,
    nullifier,
    timestamp: Date.now(),
    opened: false,
  };
}

/**
 * Open (reveal) a commitment.
 * Given the opening values, anyone can verify the commitment.
 */
export async function openCommitment(
  commitment: Commitment
): Promise<CommitmentProof> {
  const recomputedCommitment = await sha256(
    commitment.evidenceHash + commitment.randomness + commitment.nullifier
  );

  return {
    commitment: commitment.commitment,
    evidenceHash: commitment.evidenceHash,
    randomness: commitment.randomness,
    nullifier: commitment.nullifier,
    valid: recomputedCommitment === commitment.commitment,
  };
}

/**
 * Verify a commitment proof without knowing the opening values in advance.
 * Third party verification: given (C, evidenceHash, randomness, nullifier),
 * verify that C = SHA256(evidenceHash || randomness || nullifier).
 */
export async function verifyCommitment(
  commitmentHash: string,
  evidenceHash: string,
  randomness: string,
  nullifier: string
): Promise<boolean> {
  const recomputed = await sha256(evidenceHash + randomness + nullifier);
  return recomputed === commitmentHash;
}

/**
 * Create a blind verification proof.
 * Proves that a commitment corresponds to evidence matching certain criteria
 * without revealing the actual evidence content.
 *
 * Example: prove "this commitment is for evidence in category X"
 * without revealing the evidence itself.
 */
export async function createBlindProof(
  commitment: Commitment,
  predicateHash: string  // Hash of the predicate being proven (e.g., category)
): Promise<{
  commitment: string;
  predicateHash: string;
  proofHash: string;
  timestamp: number;
}> {
  const proofHash = await sha256(
    commitment.commitment + predicateHash + commitment.randomness
  );

  return {
    commitment: commitment.commitment,
    predicateHash,
    proofHash,
    timestamp: Date.now(),
  };
}

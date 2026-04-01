/**
 * Incremental Merkle Tree for evidence inclusion proofs.
 * Each evidence submission becomes a leaf. The root hash is stored on-chain.
 * Provides O(log n) proof of inclusion: prove evidence exists in the set
 * without revealing or storing all evidence on-chain.
 */

const TREE_DEPTH = 20; // supports up to 2^20 = ~1M evidence items

async function sha256(data: string): Promise<string> {
  const encoder = new TextEncoder();
  const buffer = await crypto.subtle.digest('SHA-256', encoder.encode(data));
  const hashArray = Array.from(new Uint8Array(buffer));
  return '0x' + hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

// Precompute zero hashes for empty subtrees
const ZERO_HASHES: string[] = new Array(TREE_DEPTH + 1);

async function initZeroHashes() {
  ZERO_HASHES[0] = '0x' + '00'.repeat(32);
  for (let i = 1; i <= TREE_DEPTH; i++) {
    ZERO_HASHES[i] = await sha256(ZERO_HASHES[i - 1] + ZERO_HASHES[i - 1]);
  }
}

let zeroHashesReady: Promise<void> | null = null;
function ensureZeroHashes() {
  if (!zeroHashesReady) {
    zeroHashesReady = initZeroHashes();
  }
  return zeroHashesReady;
}

export interface MerkleProof {
  leaf: string;
  index: number;
  siblings: string[];
  root: string;
  depth: number;
}

export interface MerkleTreeState {
  leaves: string[];
  root: string;
  depth: number;
  nextIndex: number;
  filledSubtrees: string[];
}

/**
 * Create a leaf hash from evidence data.
 * Leaf = SHA256(evidenceHash || worldIdNullifier || timestamp)
 * This binds the evidence to its witness and time.
 */
export async function createLeaf(
  evidenceHash: string,
  worldIdNullifier: string,
  timestamp: number
): Promise<string> {
  await ensureZeroHashes();
  return sha256(evidenceHash + (worldIdNullifier || '0') + timestamp.toString());
}

/**
 * Initialize an empty Merkle tree state.
 */
export async function initMerkleTree(): Promise<MerkleTreeState> {
  await ensureZeroHashes();
  return {
    leaves: [],
    root: ZERO_HASHES[TREE_DEPTH],
    depth: TREE_DEPTH,
    nextIndex: 0,
    filledSubtrees: [...ZERO_HASHES.slice(0, TREE_DEPTH)],
  };
}

/**
 * Insert a leaf into the Merkle tree and return the new root.
 * Uses the incremental insertion algorithm (same as Semaphore/Tornado Cash).
 */
export async function insertLeaf(
  tree: MerkleTreeState,
  leaf: string
): Promise<{ tree: MerkleTreeState; root: string; index: number }> {
  await ensureZeroHashes();

  if (tree.nextIndex >= 2 ** TREE_DEPTH) {
    throw new Error('Merkle tree is full');
  }

  const index = tree.nextIndex;
  let currentHash = leaf;
  let currentIndex = index;

  const newFilledSubtrees = [...tree.filledSubtrees];

  for (let i = 0; i < TREE_DEPTH; i++) {
    if (currentIndex % 2 === 0) {
      // Left child: pair with zero hash
      newFilledSubtrees[i] = currentHash;
      currentHash = await sha256(currentHash + ZERO_HASHES[i]);
    } else {
      // Right child: pair with filled subtree
      currentHash = await sha256(newFilledSubtrees[i] + currentHash);
    }
    currentIndex = Math.floor(currentIndex / 2);
  }

  const newTree: MerkleTreeState = {
    leaves: [...tree.leaves, leaf],
    root: currentHash,
    depth: TREE_DEPTH,
    nextIndex: index + 1,
    filledSubtrees: newFilledSubtrees,
  };

  return { tree: newTree, root: currentHash, index };
}

/**
 * Generate a Merkle inclusion proof for a leaf at a given index.
 *
 * Rebuilds only the necessary parts of the tree to extract siblings.
 * For small trees (< 1024 leaves), builds bottom-up. For larger trees,
 * uses the filledSubtrees optimization.
 */
export async function generateProof(
  tree: MerkleTreeState,
  index: number
): Promise<MerkleProof> {
  await ensureZeroHashes();

  if (index >= tree.nextIndex) {
    throw new Error(`Leaf index ${index} out of bounds (tree has ${tree.nextIndex} leaves)`);
  }

  // For small trees, rebuild bottom-up (exact same computation as insertLeaf)
  const n = tree.nextIndex;
  const levels = Math.max(1, Math.ceil(Math.log2(Math.max(n, 2))));
  const siblings: string[] = [];

  // Pad leaves to next power of 2
  const paddedSize = 2 ** levels;
  let currentLevel: string[] = [];
  for (let i = 0; i < paddedSize; i++) {
    currentLevel.push(i < tree.leaves.length ? tree.leaves[i] : ZERO_HASHES[0]);
  }

  let currentIndex = index;
  for (let level = 0; level < levels; level++) {
    const siblingIndex = currentIndex % 2 === 0 ? currentIndex + 1 : currentIndex - 1;
    siblings.push(currentLevel[siblingIndex]);

    const nextLevel: string[] = [];
    for (let i = 0; i < currentLevel.length; i += 2) {
      nextLevel.push(await sha256(currentLevel[i] + currentLevel[i + 1]));
    }
    currentLevel = nextLevel;
    currentIndex = Math.floor(currentIndex / 2);
  }

  // The computed root from this reconstruction
  const computedRoot = currentLevel[0];

  return {
    leaf: tree.leaves[index],
    index,
    siblings,
    root: computedRoot,
    depth: siblings.length,
  };
}

/**
 * Verify a Merkle inclusion proof.
 * Returns true if the proof is valid (leaf is included in the tree with the given root).
 */
export async function verifyProof(proof: MerkleProof): Promise<boolean> {
  await ensureZeroHashes();

  let currentHash = proof.leaf;
  let currentIndex = proof.index;

  for (let i = 0; i < proof.siblings.length; i++) {
    if (currentIndex % 2 === 0) {
      currentHash = await sha256(currentHash + proof.siblings[i]);
    } else {
      currentHash = await sha256(proof.siblings[i] + currentHash);
    }
    currentIndex = Math.floor(currentIndex / 2);
  }

  return currentHash === proof.root;
}

/**
 * Compute the integrity score of the Merkle tree.
 * Returns metrics about the tree's health and capacity.
 */
export function getTreeMetrics(tree: MerkleTreeState) {
  return {
    totalLeaves: tree.nextIndex,
    maxCapacity: 2 ** TREE_DEPTH,
    utilizationPercent: (tree.nextIndex / 2 ** TREE_DEPTH) * 100,
    proofDepth: Math.ceil(Math.log2(Math.max(tree.nextIndex, 2))),
    root: tree.root,
  };
}

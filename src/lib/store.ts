import { EvidenceSubmission, StoreState } from './types';
import { readFileSync, writeFileSync, existsSync } from 'fs';
import { join } from 'path';
import { initMerkleTree, insertLeaf, createLeaf, generateProof, verifyProof, getTreeMetrics } from './merkle';
import { buildAdjacencyList, getGraphStats, calculateCredibilityScore } from './evidence-graph';
import type { MerkleProof, MerkleTreeState } from './merkle';
import type { EvidenceLink, EvidenceGraph } from './evidence-graph';
import type { Commitment } from './commitment';

const STORE_PATH = join(process.cwd(), '.witnesschain-store.json');

let cachedState: StoreState | null = null;

async function getDefaultState(): Promise<StoreState> {
  return {
    evidence: [],
    merkleTree: await initMerkleTree(),
    graph: { links: [], adjacencyList: {} },
    commitments: {},
  };
}

function loadStore(): StoreState {
  if (cachedState) return cachedState;

  if (existsSync(STORE_PATH)) {
    try {
      const raw = JSON.parse(readFileSync(STORE_PATH, 'utf-8'));
      // Migration: handle old format (plain array)
      if (Array.isArray(raw)) {
        cachedState = {
          evidence: raw.map(e => ({
            ...e,
            corroborations: e.corroborations || [],
            corroborationThreshold: e.corroborationThreshold || 3,
            linkedEvidence: e.linkedEvidence || [],
            stateHistory: e.stateHistory || [],
            status: e.status === 'pending' ? 'submitted' : e.status === 'attested' ? 'submitted' : e.status,
          })),
          merkleTree: null as any, // Will be initialized on first write
          graph: { links: [], adjacencyList: {} },
          commitments: {},
        };
      } else {
        cachedState = raw;
      }
      return cachedState!;
    } catch {
      return { evidence: [], merkleTree: null as any, graph: { links: [], adjacencyList: {} }, commitments: {} };
    }
  }
  return { evidence: [], merkleTree: null as any, graph: { links: [], adjacencyList: {} }, commitments: {} };
}

function saveStore(state: StoreState) {
  cachedState = state;
  writeFileSync(STORE_PATH, JSON.stringify(state, null, 2));
}

/**
 * Add evidence to the store and insert into the Merkle tree.
 * Returns the Merkle leaf index and root.
 */
export async function addEvidence(evidence: EvidenceSubmission): Promise<{
  merkleIndex: number;
  merkleRoot: string;
  merkleLeaf: string;
}> {
  const state = loadStore();

  // Initialize Merkle tree if needed
  if (!state.merkleTree || !state.merkleTree.leaves) {
    state.merkleTree = await initMerkleTree();
  }

  // Create Merkle leaf and insert
  const leaf = await createLeaf(
    evidence.evidenceHash,
    evidence.worldIdNullifier || '0',
    evidence.timestamp
  );

  const { tree: newTree, root, index } = await insertLeaf(state.merkleTree, leaf);
  state.merkleTree = newTree;

  // Set Merkle metadata on evidence
  evidence.merkleIndex = index;
  evidence.merkleLeaf = leaf;
  evidence.merkleRoot = root;

  // Ensure new fields exist
  if (!evidence.corroborations) evidence.corroborations = [];
  if (!evidence.corroborationThreshold) evidence.corroborationThreshold = 3;
  if (!evidence.linkedEvidence) evidence.linkedEvidence = [];
  if (!evidence.stateHistory) evidence.stateHistory = [];

  // Record initial state transition
  evidence.stateHistory.push({
    from: 'submitted' as any,
    to: 'submitted',
    triggeredBy: evidence.worldIdNullifier || 'anonymous',
    timestamp: evidence.timestamp,
    reason: 'Initial submission',
    txHash: evidence.txHash,
  });

  state.evidence.push(evidence);
  saveStore(state);

  return { merkleIndex: index, merkleRoot: root, merkleLeaf: leaf };
}

export function getEvidence(id: string): EvidenceSubmission | undefined {
  return loadStore().evidence.find(e => e.id === id);
}

export function getEvidenceByHash(hash: string): EvidenceSubmission | undefined {
  return loadStore().evidence.find(e => e.evidenceHash === hash);
}

export function updateEvidence(id: string, updates: Partial<EvidenceSubmission>) {
  const state = loadStore();
  const idx = state.evidence.findIndex(e => e.id === id);
  if (idx !== -1) {
    state.evidence[idx] = { ...state.evidence[idx], ...updates };
    saveStore(state);
  }
}

export function listEvidence(): EvidenceSubmission[] {
  return loadStore().evidence;
}

/**
 * Generate a Merkle inclusion proof for evidence.
 */
export async function getMerkleProof(evidenceHash: string): Promise<MerkleProof | null> {
  const state = loadStore();
  const evidence = state.evidence.find(e => e.evidenceHash === evidenceHash);
  if (!evidence || evidence.merkleIndex === undefined || !state.merkleTree) return null;

  try {
    return await generateProof(state.merkleTree, evidence.merkleIndex);
  } catch {
    return null;
  }
}

/**
 * Verify a Merkle inclusion proof.
 */
export async function verifyMerkleProof(proof: MerkleProof): Promise<boolean> {
  return verifyProof(proof);
}

/**
 * Add a corroboration to evidence. Returns updated state.
 */
export async function addCorroboration(
  evidenceHash: string,
  nullifier: string,
  statement?: string
): Promise<{ success: boolean; corroborationCount: number; thresholdMet: boolean; newState?: string }> {
  const state = loadStore();
  const idx = state.evidence.findIndex(e => e.evidenceHash === evidenceHash);
  if (idx === -1) return { success: false, corroborationCount: 0, thresholdMet: false };

  const evidence = state.evidence[idx];

  // Check if this witness already corroborated
  if (evidence.corroborations.some(c => c.witnessNullifier === nullifier)) {
    return { success: false, corroborationCount: evidence.corroborations.length, thresholdMet: false };
  }

  // Check witness isn't the original submitter
  if (evidence.worldIdNullifier === nullifier) {
    return { success: false, corroborationCount: evidence.corroborations.length, thresholdMet: false };
  }

  const { signCorroboration } = await import('./hash');
  const timestamp = Date.now();
  const signature = await signCorroboration(evidenceHash, nullifier, timestamp);

  evidence.corroborations.push({
    witnessNullifier: nullifier,
    timestamp,
    statement,
    signature,
  });

  // Record custody
  evidence.chainOfCustody.push({
    accessor: nullifier,
    role: 'corroborator',
    timestamp,
    reason: `Corroboration #${evidence.corroborations.length}`,
    signature,
  });

  // Check if corroboration threshold is met -> transition state
  const thresholdMet = evidence.corroborations.length >= evidence.corroborationThreshold;
  let newState: string | undefined;

  if (thresholdMet && evidence.status === 'submitted') {
    evidence.status = 'corroborated';
    newState = 'corroborated';
    evidence.stateHistory.push({
      from: 'submitted',
      to: 'corroborated',
      triggeredBy: nullifier,
      timestamp,
      reason: `Corroboration threshold met (${evidence.corroborations.length}/${evidence.corroborationThreshold})`,
    });
  }

  state.evidence[idx] = evidence;
  saveStore(state);

  return {
    success: true,
    corroborationCount: evidence.corroborations.length,
    thresholdMet,
    newState,
  };
}

/**
 * Add a link between evidence items.
 */
export async function addEvidenceLink(link: EvidenceLink) {
  const state = loadStore();

  // Add link to graph
  state.graph.links.push(link);
  state.graph.adjacencyList = buildAdjacencyList(state.graph.links);

  // Update linked evidence lists
  const sourceIdx = state.evidence.findIndex(e => e.evidenceHash === link.sourceHash);
  const targetIdx = state.evidence.findIndex(e => e.evidenceHash === link.targetHash);

  if (sourceIdx !== -1) {
    if (!state.evidence[sourceIdx].linkedEvidence.includes(link.targetHash)) {
      state.evidence[sourceIdx].linkedEvidence.push(link.targetHash);
    }
    // Recompute credibility score
    const score = calculateCredibilityScore(link.sourceHash, state.graph);
    state.evidence[sourceIdx].credibilityScore = score.score;
  }

  if (targetIdx !== -1) {
    if (!state.evidence[targetIdx].linkedEvidence.includes(link.sourceHash)) {
      state.evidence[targetIdx].linkedEvidence.push(link.sourceHash);
    }
    const score = calculateCredibilityScore(link.targetHash, state.graph);
    state.evidence[targetIdx].credibilityScore = score.score;
  }

  saveStore(state);
}

/**
 * Store a commitment.
 */
export function storeCommitment(commitment: Commitment) {
  const state = loadStore();
  state.commitments[commitment.commitment] = commitment;
  saveStore(state);
}

/**
 * Get a commitment by hash.
 */
export function getCommitment(commitmentHash: string): Commitment | undefined {
  return loadStore().commitments[commitmentHash];
}

/**
 * Get Merkle tree metrics for the dashboard.
 */
export function getMerkleTreeMetrics() {
  const state = loadStore();
  if (!state.merkleTree || !state.merkleTree.leaves) {
    return { totalLeaves: 0, maxCapacity: 0, utilizationPercent: 0, proofDepth: 0, root: '0x' + '00'.repeat(32) };
  }
  return getTreeMetrics(state.merkleTree);
}

/**
 * Get evidence graph stats for the dashboard.
 */
export function getEvidenceGraphStats() {
  const state = loadStore();
  return getGraphStats(state.graph);
}

/**
 * Get the current Merkle root.
 */
export function getCurrentMerkleRoot(): string {
  const state = loadStore();
  return state.merkleTree?.root || '0x' + '00'.repeat(32);
}

/**
 * Transition evidence state with validation.
 */
export function transitionState(
  evidenceHash: string,
  newState: 'submitted' | 'corroborated' | 'verified' | 'sealed' | 'disputed',
  triggeredBy: string,
  reason: string,
  txHash?: string
): boolean {
  const state = loadStore();
  const idx = state.evidence.findIndex(e => e.evidenceHash === evidenceHash);
  if (idx === -1) return false;

  const evidence = state.evidence[idx];
  const validTransitions: Record<string, string[]> = {
    submitted: ['corroborated', 'disputed'],
    corroborated: ['verified', 'disputed'],
    verified: ['sealed', 'disputed'],
    sealed: ['disputed'],
    disputed: ['submitted'],  // Can restart from disputed
  };

  if (!validTransitions[evidence.status]?.includes(newState)) {
    return false;
  }

  evidence.stateHistory.push({
    from: evidence.status,
    to: newState,
    triggeredBy,
    timestamp: Date.now(),
    reason,
    txHash,
  });

  evidence.status = newState;
  state.evidence[idx] = evidence;
  saveStore(state);
  return true;
}

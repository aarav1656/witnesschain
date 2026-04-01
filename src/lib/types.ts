import type { MerkleProof, MerkleTreeState } from './merkle';
import type { Commitment } from './commitment';
import type { EvidenceLink, EvidenceGraph } from './evidence-graph';

// Evidence lifecycle state machine
// SUBMITTED → CORROBORATED → VERIFIED → SEALED
// Each transition requires specific conditions:
//   SUBMITTED: initial submission with World ID
//   CORROBORATED: N independent witnesses have corroborated
//   VERIFIED: Merkle proof + IPFS + on-chain all confirmed
//   SEALED: commitment opened, evidence permanently locked
//   DISPUTED: contradiction detected in graph
export type EvidenceState = 'submitted' | 'corroborated' | 'verified' | 'sealed' | 'disputed';

export interface StateTransition {
  from: EvidenceState;
  to: EvidenceState;
  triggeredBy: string;    // World ID nullifier of the actor
  timestamp: number;
  reason: string;
  txHash?: string;        // On-chain record of transition
}

export interface Corroboration {
  witnessNullifier: string;  // World ID nullifier (unique human)
  timestamp: number;
  statement?: string;         // Optional corroborating statement
  signature: string;          // SHA256(evidenceHash || nullifier || timestamp)
}

export interface EvidenceSubmission {
  id: string;
  title: string;
  description: string;
  category: 'human_rights_violation' | 'environmental' | 'corruption' | 'conflict' | 'other';
  location?: string;
  date?: string;
  evidenceHash: string;
  ipfsCid?: string;
  worldIdNullifier?: string;
  witnessAddress?: string;
  txHash?: string;
  timestamp: number;
  status: EvidenceState;
  chainOfCustody: CustodyRecord[];
  fileType?: string;
  fileName?: string;

  // Merkle tree integration
  merkleIndex?: number;       // Position in the Merkle tree
  merkleLeaf?: string;        // Leaf hash in the tree
  merkleRoot?: string;        // Root at time of insertion

  // Multi-witness corroboration
  corroborations: Corroboration[];
  corroborationThreshold: number;  // How many witnesses needed (default: 3)

  // Commitment scheme (for sealed evidence)
  commitment?: string;        // Commitment hash (if sealed)
  commitmentOpened?: boolean;

  // Evidence graph
  linkedEvidence: string[];   // Hashes of related evidence
  credibilityScore?: number;  // 0-100, computed from graph

  // State machine
  stateHistory: StateTransition[];
}

export interface CustodyRecord {
  accessor: string;
  role: 'witness' | 'verifier' | 'analyst' | 'corroborator' | 'system';
  timestamp: number;
  reason: string;
  signature?: string;  // SHA256(accessor || reason || timestamp)
}

export interface WorldIDProof {
  merkle_root: string;
  nullifier_hash: string;
  proof: string;
  verification_level: string;
}

export interface VerificationResult {
  valid: boolean;
  attestation?: {
    ipfsCid: string;
    worldIdNullifier: string;
    witness: string;
    timestamp: number;
  };
  chainOfCustody?: CustodyRecord[];
  ipfsVerified?: boolean;
  hashMatch?: boolean;

  // Enhanced verification
  merkleProof?: MerkleProof;
  merkleVerified?: boolean;
  corroborationCount?: number;
  corroborationMet?: boolean;
  credibilityScore?: number;
  state?: EvidenceState;
  stateHistory?: StateTransition[];
  linkedEvidence?: string[];
  graphClusterSize?: number;
}

// Store state includes Merkle tree and evidence graph
export interface StoreState {
  evidence: EvidenceSubmission[];
  merkleTree: MerkleTreeState;
  graph: EvidenceGraph;
  commitments: Record<string, Commitment>;  // commitment hash -> Commitment
}

// Structured AI analysis output
export interface AIAnalysis {
  summary: string;
  patterns: {
    type: string;
    description: string;
    evidenceHashes: string[];
    confidence: number;  // 0-1
  }[];
  credibilityAssessment: {
    overall: number;  // 0-100
    factors: string[];
  };
  crossReferences: {
    sourceHash: string;
    targetHash: string;
    relationship: string;
    confidence: number;
  }[];
  recommendations: string[];
  metadata: {
    model: string;
    timestamp: number;
    evidenceCount: number;
    queryHash: string;
  };
}

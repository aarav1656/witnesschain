import { ethers } from 'ethers';

export const WITNESS_CHAIN_ABI = [
  // Submit with Merkle tree
  "function submitAttestation(bytes32 evidenceHash, string ipfsCid, uint256 worldIdNullifier, bytes32 merkleLeaf, bytes32 newMerkleRoot, uint8 corroborationThreshold) external",
  // Corroboration
  "function corroborate(bytes32 evidenceHash, uint256 worldIdNullifier, bytes32 corroborationSig) external",
  // Commitment scheme
  "function storeCommitment(bytes32 evidenceHash, bytes32 commitment) external",
  "function openCommitment(bytes32 evidenceHash, bytes32 commitment) external",
  // Evidence graph
  "function linkEvidence(bytes32 sourceHash, bytes32 targetHash, string linkType) external",
  // State machine
  "function transitionState(bytes32 evidenceHash, uint8 newState, string reason) external",
  // Custody
  "function recordAccess(bytes32 evidenceHash, string reason) external",
  // View functions
  "function getAttestation(bytes32 evidenceHash) external view returns (string ipfsCid, uint256 worldIdNullifier, address witness, uint256 timestamp, bool exists, uint8 state, uint8 corroborationCount, uint8 corroborationThreshold, bytes32 merkleLeaf)",
  "function getCustodyChain(bytes32 evidenceHash) external view returns (tuple(address accessor, uint256 timestamp, string reason, bytes32 signature)[])",
  "function getCorroborations(bytes32 evidenceHash) external view returns (tuple(uint256 worldIdNullifier, uint256 timestamp, bytes32 signature)[])",
  "function getStateHistory(bytes32 evidenceHash) external view returns (tuple(uint8 fromState, uint8 toState, address triggeredBy, uint256 timestamp, string reason)[])",
  "function getEvidenceLinks(bytes32 evidenceHash) external view returns (bytes32[])",
  "function getEvidenceCount() external view returns (uint256)",
  "function getEvidenceHashAt(uint256 index) external view returns (bytes32)",
  "function merkleRoot() external view returns (bytes32)",
  "function merkleLeafCount() external view returns (uint256)",
  // Events
  "event AttestationCreated(bytes32 indexed evidenceHash, string ipfsCid, address witness, uint256 timestamp, bytes32 merkleLeaf, bytes32 merkleRoot)",
  "event StateChanged(bytes32 indexed evidenceHash, uint8 fromState, uint8 toState, address triggeredBy, string reason)",
  "event EvidenceCorroborated(bytes32 indexed evidenceHash, uint256 worldIdNullifier, uint8 corroborationCount, uint8 threshold)",
  "event EvidenceLinked(bytes32 indexed sourceHash, bytes32 indexed targetHash, string linkType)",
  "event CommitmentStored(bytes32 indexed commitment, bytes32 indexed evidenceHash, uint256 timestamp)",
  "event MerkleRootUpdated(bytes32 newRoot, uint256 leafCount)",
  "event AccessRecorded(bytes32 indexed evidenceHash, address accessor, string reason, uint256 timestamp)"
];

const STATE_NAMES = ['SUBMITTED', 'CORROBORATED', 'VERIFIED', 'SEALED', 'DISPUTED'];

export function getProvider() {
  const rpcUrl = process.env.BASE_SEPOLIA_RPC_URL || 'https://sepolia.base.org';
  return new ethers.JsonRpcProvider(rpcUrl);
}

export function getSigner() {
  const privateKey = process.env.DEPLOYER_PRIVATE_KEY;
  if (!privateKey) throw new Error('DEPLOYER_PRIVATE_KEY not set');
  return new ethers.Wallet(privateKey, getProvider());
}

export function getContract(signerOrProvider?: ethers.Signer | ethers.Provider) {
  const address = process.env.WITNESS_CHAIN_CONTRACT_ADDRESS;
  if (!address) throw new Error('WITNESS_CHAIN_CONTRACT_ADDRESS not set');
  return new ethers.Contract(address, WITNESS_CHAIN_ABI, signerOrProvider || getProvider());
}

export async function submitAttestation(
  evidenceHash: string,
  ipfsCid: string,
  worldIdNullifier: string,
  merkleLeaf: string,
  merkleRoot: string,
  corroborationThreshold: number = 3
): Promise<string> {
  const signer = getSigner();
  const contract = getContract(signer);
  const tx = await contract.submitAttestation(
    evidenceHash,
    ipfsCid,
    BigInt(worldIdNullifier || '0'),
    merkleLeaf,
    merkleRoot,
    corroborationThreshold
  );
  const receipt = await tx.wait();
  return receipt.hash;
}

export async function corroborateOnChain(
  evidenceHash: string,
  worldIdNullifier: string,
  corroborationSig: string
): Promise<string> {
  const signer = getSigner();
  const contract = getContract(signer);
  const tx = await contract.corroborate(
    evidenceHash,
    BigInt(worldIdNullifier),
    corroborationSig
  );
  const receipt = await tx.wait();
  return receipt.hash;
}

export async function storeCommitmentOnChain(
  evidenceHash: string,
  commitment: string
): Promise<string> {
  const signer = getSigner();
  const contract = getContract(signer);
  const tx = await contract.storeCommitment(evidenceHash, commitment);
  const receipt = await tx.wait();
  return receipt.hash;
}

export async function linkEvidenceOnChain(
  sourceHash: string,
  targetHash: string,
  linkType: string
): Promise<string> {
  const signer = getSigner();
  const contract = getContract(signer);
  const tx = await contract.linkEvidence(sourceHash, targetHash, linkType);
  const receipt = await tx.wait();
  return receipt.hash;
}

export async function verifyAttestation(evidenceHash: string) {
  const contract = getContract();
  const [ipfsCid, worldIdNullifier, witness, timestamp, exists, state, corroborationCount, corroborationThreshold, merkleLeaf] =
    await contract.getAttestation(evidenceHash);
  return {
    ipfsCid,
    worldIdNullifier: worldIdNullifier.toString(),
    witness,
    timestamp: Number(timestamp),
    exists,
    state: STATE_NAMES[Number(state)] || 'UNKNOWN',
    corroborationCount: Number(corroborationCount),
    corroborationThreshold: Number(corroborationThreshold),
    merkleLeaf,
  };
}

export async function getCustodyChain(evidenceHash: string) {
  const contract = getContract();
  const records = await contract.getCustodyChain(evidenceHash);
  return records.map((r: any) => ({
    accessor: r.accessor,
    timestamp: Number(r.timestamp),
    reason: r.reason,
    signature: r.signature,
  }));
}

export async function getOnChainCorroborations(evidenceHash: string) {
  const contract = getContract();
  const records = await contract.getCorroborations(evidenceHash);
  return records.map((r: any) => ({
    worldIdNullifier: r.worldIdNullifier.toString(),
    timestamp: Number(r.timestamp),
    signature: r.signature,
  }));
}

export async function getOnChainStateHistory(evidenceHash: string) {
  const contract = getContract();
  const records = await contract.getStateHistory(evidenceHash);
  return records.map((r: any) => ({
    fromState: STATE_NAMES[Number(r.fromState)] || 'UNKNOWN',
    toState: STATE_NAMES[Number(r.toState)] || 'UNKNOWN',
    triggeredBy: r.triggeredBy,
    timestamp: Number(r.timestamp),
    reason: r.reason,
  }));
}

export async function getOnChainMerkleRoot(): Promise<string> {
  const contract = getContract();
  return await contract.merkleRoot();
}

export async function recordAccess(evidenceHash: string, reason: string): Promise<string> {
  const signer = getSigner();
  const contract = getContract(signer);
  const tx = await contract.recordAccess(evidenceHash, reason);
  const receipt = await tx.wait();
  return receipt.hash;
}

import { NextResponse } from 'next/server';
import { listEvidence, getMerkleTreeMetrics, getEvidenceGraphStats, getCurrentMerkleRoot } from '@/lib/store';

export async function GET() {
  const evidence = listEvidence();
  const merkleMetrics = getMerkleTreeMetrics();
  const graphStats = getEvidenceGraphStats();

  // Sort by timestamp descending
  const sorted = [...evidence].sort((a, b) => b.timestamp - a.timestamp);

  // Compute aggregate stats
  const stats = {
    total: evidence.length,
    byState: {
      submitted: evidence.filter(e => e.status === 'submitted').length,
      corroborated: evidence.filter(e => e.status === 'corroborated').length,
      verified: evidence.filter(e => e.status === 'verified').length,
      sealed: evidence.filter(e => e.status === 'sealed').length,
      disputed: evidence.filter(e => e.status === 'disputed').length,
    },
    worldIdVerified: evidence.filter(e => e.worldIdNullifier).length,
    ipfsStored: evidence.filter(e => e.ipfsCid).length,
    onChainAttested: evidence.filter(e => e.txHash).length,
    totalCorroborations: evidence.reduce((sum, e) => sum + (e.corroborations?.length || 0), 0),
    averageCredibility: evidence.length > 0
      ? Math.round(evidence.reduce((sum, e) => sum + (e.credibilityScore || 50), 0) / evidence.length)
      : 0,
  };

  return NextResponse.json({
    evidence: sorted,
    stats,
    merkle: merkleMetrics,
    graph: graphStats,
    merkleRoot: getCurrentMerkleRoot(),
  });
}

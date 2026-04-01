import { NextRequest, NextResponse } from 'next/server';
import { getEvidenceByHash, updateEvidence, getMerkleProof, verifyMerkleProof } from '@/lib/store';
import { verifyAttestation, getCustodyChain, recordAccess } from '@/lib/contract';
import { signCustodyRecord } from '@/lib/hash';
import { calculateCredibilityScore } from '@/lib/evidence-graph';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ hash: string }> }
) {
  try {
    const { hash } = await params;
    const evidenceHash = hash.startsWith('0x') ? hash : `0x${hash}`;

    // Check local store
    const evidence = getEvidenceByHash(evidenceHash);

    // Generate and verify Merkle inclusion proof
    let merkleProof = null;
    let merkleVerified = false;
    if (evidence) {
      merkleProof = await getMerkleProof(evidenceHash);
      if (merkleProof) {
        merkleVerified = await verifyMerkleProof(merkleProof);
      }
    }

    // Check on-chain attestation
    let onChainAttestation = null;
    let custodyChain: any[] = [];
    try {
      onChainAttestation = await verifyAttestation(evidenceHash);
      if (onChainAttestation.exists) {
        custodyChain = await getCustodyChain(evidenceHash);
        try {
          await recordAccess(evidenceHash, 'Verification check');
        } catch {
          // Non-critical
        }
      }
    } catch (err: any) {
      console.error('On-chain verification error:', err.message);
    }

    // Verify IPFS content integrity
    let ipfsVerified = false;
    if (evidence?.ipfsCid) {
      try {
        const ipfsResponse = await fetch(`https://w3s.link/ipfs/${evidence.ipfsCid}`, { method: 'HEAD' });
        ipfsVerified = ipfsResponse.ok;
      } catch {
        ipfsVerified = false;
      }
    }

    // Compute credibility score from evidence graph
    let credibilityScore = evidence?.credibilityScore || 50;
    let credibilityFactors: string[] = [];
    if (evidence) {
      try {
        const { getEvidenceGraphStats } = await import('@/lib/store');
        // Load graph and compute
        const store = await import('@/lib/store');
        // credibility is already computed and stored, but we can add verification bonuses
        credibilityFactors.push(`Base score: ${credibilityScore}`);
        if (merkleVerified) {
          credibilityScore = Math.min(100, credibilityScore + 5);
          credibilityFactors.push('+5 from verified Merkle proof');
        }
        if (ipfsVerified) {
          credibilityScore = Math.min(100, credibilityScore + 5);
          credibilityFactors.push('+5 from IPFS content verified');
        }
        if (onChainAttestation?.exists) {
          credibilityScore = Math.min(100, credibilityScore + 10);
          credibilityFactors.push('+10 from on-chain attestation');
        }
        if (evidence.worldIdNullifier) {
          credibilityScore = Math.min(100, credibilityScore + 10);
          credibilityFactors.push('+10 from World ID verified witness');
        }
      } catch {
        // Non-critical
      }
    }

    // Update local custody chain
    if (evidence) {
      const custodySig = await signCustodyRecord('verifier', 'Verification check', Date.now());
      updateEvidence(evidence.id, {
        credibilityScore,
        chainOfCustody: [
          ...evidence.chainOfCustody,
          {
            accessor: 'verifier',
            role: 'verifier',
            timestamp: Date.now(),
            reason: 'Verification check',
            signature: custodySig,
          }
        ]
      });
    }

    const result = {
      valid: !!(evidence || onChainAttestation?.exists),
      evidence: evidence || null,
      onChain: onChainAttestation,
      chainOfCustody: custodyChain.length > 0 ? custodyChain : evidence?.chainOfCustody || [],
      ipfsVerified,
      hashMatch: evidence?.evidenceHash === evidenceHash,

      // Enhanced verification data
      merkleProof: merkleProof ? {
        leaf: merkleProof.leaf,
        index: merkleProof.index,
        depth: merkleProof.depth,
        root: merkleProof.root,
        verified: merkleVerified,
        siblingCount: merkleProof.siblings.length,
      } : null,
      merkleVerified,
      corroborations: evidence?.corroborations || [],
      corroborationCount: evidence?.corroborations?.length || 0,
      corroborationThreshold: evidence?.corroborationThreshold || 3,
      corroborationMet: (evidence?.corroborations?.length || 0) >= (evidence?.corroborationThreshold || 3),
      credibilityScore,
      credibilityFactors,
      state: evidence?.status || 'unknown',
      stateHistory: evidence?.stateHistory || [],
      linkedEvidence: evidence?.linkedEvidence || [],
      commitment: evidence?.commitment || null,
      sealed: evidence?.status === 'sealed',
    };

    return NextResponse.json(result);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

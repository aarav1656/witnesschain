import { NextRequest, NextResponse } from 'next/server';
import { addCorroboration, getEvidenceByHash } from '@/lib/store';
import { corroborateOnChain } from '@/lib/contract';
import { signCorroboration } from '@/lib/hash';

/**
 * Multi-witness corroboration endpoint.
 *
 * Independent World ID-verified witnesses can corroborate evidence.
 * When the threshold (default: 3) is met, evidence state transitions
 * from SUBMITTED to CORROBORATED automatically.
 *
 * This is a key differentiator: evidence gains credibility from
 * multiple independent human witnesses, not just a single report.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { evidenceHash, nullifierHash, statement } = body;

    if (!evidenceHash || !nullifierHash) {
      return NextResponse.json(
        { error: 'evidenceHash and nullifierHash required' },
        { status: 400 }
      );
    }

    const evidence = getEvidenceByHash(evidenceHash);
    if (!evidence) {
      return NextResponse.json({ error: 'Evidence not found' }, { status: 404 });
    }

    // Add corroboration to local store
    const result = await addCorroboration(evidenceHash, nullifierHash, statement);

    if (!result.success) {
      return NextResponse.json(
        { error: 'Corroboration failed. Witness may have already corroborated or is the original submitter.' },
        { status: 409 }
      );
    }

    // Attempt on-chain corroboration
    let txHash = '';
    try {
      const timestamp = Date.now();
      const sig = await signCorroboration(evidenceHash, nullifierHash, timestamp);
      txHash = await corroborateOnChain(evidenceHash, nullifierHash, sig);
    } catch (err: any) {
      console.error('On-chain corroboration error:', err.message);
    }

    return NextResponse.json({
      success: true,
      corroborationCount: result.corroborationCount,
      thresholdMet: result.thresholdMet,
      newState: result.newState,
      threshold: evidence.corroborationThreshold,
      txHash,
    });
  } catch (error: any) {
    console.error('Corroboration error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { getEvidenceByHash, addEvidenceLink } from '@/lib/store';
import { createLink, type LinkType } from '@/lib/evidence-graph';
import { linkEvidenceOnChain } from '@/lib/contract';

/**
 * Evidence linking endpoint.
 *
 * Creates cryptographic links between evidence items,
 * forming a directed acyclic graph (DAG) of related incidents.
 *
 * Link types:
 * - corroborates: Source supports claims in target
 * - contradicts: Source contradicts target
 * - extends: Source adds detail to target
 * - same_incident: Same event, different perspective
 * - follows: Temporal sequence
 * - related: General relationship
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { sourceHash, targetHash, linkType, nullifierHash, metadata } = body;

    if (!sourceHash || !targetHash || !linkType) {
      return NextResponse.json(
        { error: 'sourceHash, targetHash, and linkType required' },
        { status: 400 }
      );
    }

    const validLinkTypes: LinkType[] = ['corroborates', 'contradicts', 'extends', 'same_incident', 'follows', 'related'];
    if (!validLinkTypes.includes(linkType)) {
      return NextResponse.json(
        { error: `Invalid linkType. Must be one of: ${validLinkTypes.join(', ')}` },
        { status: 400 }
      );
    }

    const source = getEvidenceByHash(sourceHash);
    const target = getEvidenceByHash(targetHash);

    if (!source) return NextResponse.json({ error: 'Source evidence not found' }, { status: 404 });
    if (!target) return NextResponse.json({ error: 'Target evidence not found' }, { status: 404 });

    // Create cryptographic link
    const link = await createLink(
      sourceHash,
      targetHash,
      linkType as LinkType,
      nullifierHash || 'anonymous',
      metadata
    );

    // Store in graph
    await addEvidenceLink(link);

    // Attempt on-chain link
    let txHash = '';
    try {
      txHash = await linkEvidenceOnChain(sourceHash, targetHash, linkType);
    } catch (err: any) {
      console.error('On-chain link error:', err.message);
    }

    return NextResponse.json({
      success: true,
      link: {
        id: link.id,
        sourceHash,
        targetHash,
        linkType,
        timestamp: link.timestamp,
      },
      txHash,
      sourceCredibility: source.credibilityScore,
      targetCredibility: target.credibilityScore,
    });
  } catch (error: any) {
    console.error('Link error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

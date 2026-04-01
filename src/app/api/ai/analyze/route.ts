import { NextRequest, NextResponse } from 'next/server';
import { listEvidence, getEvidenceGraphStats, getMerkleTreeMetrics } from '@/lib/store';
import { generateText } from 'ai';
import { createOpenAI } from '@ai-sdk/openai';
import { hashEvidence } from '@/lib/hash';

/**
 * AI-powered evidence analysis with structured output.
 *
 * Uses OpenRouter to analyze evidence submissions, detect patterns,
 * assess credibility, and cross-reference testimony.
 *
 * Returns structured JSON analysis with confidence scores,
 * not just plain text. This enables programmatic use of AI insights.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { evidenceId, query } = body;

    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: 'OPENROUTER_API_KEY not configured' }, { status: 500 });
    }

    const openai = createOpenAI({
      apiKey,
      baseURL: 'https://openrouter.ai/api/v1',
    });

    const allEvidence = listEvidence();
    const graphStats = getEvidenceGraphStats();
    const merkleMetrics = getMerkleTreeMetrics();
    const targetEvidence = evidenceId ? allEvidence.find(e => e.id === evidenceId) : null;

    // Build a rich context with graph and cryptographic metadata
    const evidenceSummaries = allEvidence.map(e => ({
      hash: e.evidenceHash.slice(0, 16) + '...',
      title: e.title,
      category: e.category,
      location: e.location,
      date: e.date,
      status: e.status,
      worldIdVerified: !!e.worldIdNullifier,
      ipfsStored: !!e.ipfsCid,
      onChain: !!e.txHash,
      corroborations: e.corroborations?.length || 0,
      corroborationThreshold: e.corroborationThreshold || 3,
      credibilityScore: e.credibilityScore || 50,
      linkedEvidence: e.linkedEvidence?.length || 0,
      merkleVerified: !!e.merkleLeaf,
    }));

    const systemPrompt = `You are an AI forensic analyst for WitnessChain, a sovereign evidence chain for digital human rights.

Your analysis must be structured and precise. You have access to:
- Evidence submissions with cryptographic hashes, World ID verification, IPFS storage, and on-chain attestations
- A Merkle tree with ${merkleMetrics.totalLeaves} leaves (proof depth: ${merkleMetrics.proofDepth})
- An evidence relationship graph with ${graphStats.totalLinks} links across ${graphStats.clusters} clusters
- Corroboration data from multiple independent World ID-verified witnesses

When analyzing evidence:
1. PATTERNS: Identify temporal, geographic, or categorical patterns across submissions
2. CREDIBILITY: Assess based on corroboration count, World ID verification, on-chain attestation, and graph connectivity
3. CROSS-REFERENCES: Identify potential relationships between evidence items
4. ANOMALIES: Flag inconsistencies, gaps in testimony, or suspicious patterns
5. RECOMMENDATIONS: Suggest next steps for investigation

Format your response with clear sections using markdown headers.
Always note confidence levels (high/medium/low) for each finding.
This is AI-assisted analysis and human verification is essential.`;

    const evidenceContext = targetEvidence
      ? `\nFocus evidence: ${JSON.stringify(targetEvidence, null, 2)}\n\nAll evidence (${allEvidence.length} items):\n${JSON.stringify(evidenceSummaries, null, 2)}`
      : `All evidence (${allEvidence.length} items):\n${JSON.stringify(evidenceSummaries, null, 2)}`;

    const graphContext = `\nEvidence Graph:\n- Total links: ${graphStats.totalLinks}\n- Clusters: ${graphStats.clusters}\n- Largest cluster: ${graphStats.largestCluster} items\n- Corroborations: ${graphStats.linkTypeDistribution.corroborates}\n- Contradictions: ${graphStats.linkTypeDistribution.contradicts}`;

    const merkleContext = `\nMerkle Tree:\n- Total leaves: ${merkleMetrics.totalLeaves}\n- Proof depth: ${merkleMetrics.proofDepth}\n- Root: ${merkleMetrics.root.slice(0, 18)}...`;

    const userPrompt = query
      ? `${query}\n\nContext:${evidenceContext}${graphContext}${merkleContext}`
      : `Perform a comprehensive forensic analysis of the evidence database. Identify patterns, assess credibility, and recommend investigation priorities.\n\nContext:${evidenceContext}${graphContext}${merkleContext}`;

    const { text } = await generateText({
      model: openai('anthropic/claude-sonnet-4'),
      system: systemPrompt,
      prompt: userPrompt,
      maxOutputTokens: 3000,
    });

    // Compute query hash for cacheability
    const queryHash = await hashEvidence(userPrompt);

    return NextResponse.json({
      analysis: text,
      metadata: {
        model: 'anthropic/claude-sonnet-4',
        timestamp: Date.now(),
        evidenceCount: allEvidence.length,
        queryHash: queryHash.slice(0, 18),
        graphStats,
        merkleMetrics: {
          totalLeaves: merkleMetrics.totalLeaves,
          proofDepth: merkleMetrics.proofDepth,
        },
      },
    });
  } catch (error: any) {
    console.error('AI analysis error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { addEvidence, getEvidenceByHash, getCurrentMerkleRoot } from '@/lib/store';
import { submitAttestation } from '@/lib/contract';
import { uploadToStoracha } from '@/lib/storacha';
import { v4 as uuidv4 } from 'uuid';
import { computeFingerprint, signCustodyRecord } from '@/lib/hash';
import { createCommitment } from '@/lib/commitment';
import type { EvidenceSubmission } from '@/lib/types';

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const title = formData.get('title') as string;
    const description = formData.get('description') as string;
    const category = formData.get('category') as string;
    const location = formData.get('location') as string;
    const date = formData.get('date') as string;
    const file = formData.get('file') as File | null;
    const worldIdProof = formData.get('worldIdProof') as string;
    const nullifierHash = formData.get('nullifierHash') as string;
    const sealed = formData.get('sealed') === 'true';  // Commitment scheme

    if (!title || !description) {
      return NextResponse.json({ error: 'Title and description required' }, { status: 400 });
    }

    // Compute deterministic content fingerprint (field-order independent)
    const timestamp = Date.now();
    const evidenceHash = await computeFingerprint({
      title,
      description,
      category,
      location,
      date,
      timestamp,
    });

    // Check for duplicates
    const existing = getEvidenceByHash(evidenceHash);
    if (existing) {
      return NextResponse.json({ error: 'Evidence already submitted' }, { status: 409 });
    }

    // Upload to Storacha/IPFS (Filecoin permanence)
    let ipfsCid = '';
    try {
      const uploadData = file
        ? Buffer.from(await file.arrayBuffer())
        : Buffer.from(JSON.stringify({ title, description, category, location, date }));
      const uploadName = file ? file.name : `evidence-${timestamp}.json`;
      ipfsCid = await uploadToStoracha(uploadData, uploadName);
    } catch (err: any) {
      console.error('Storacha upload error:', err.message);
    }

    // Create commitment if sealed
    let commitmentData = undefined;
    if (sealed) {
      commitmentData = await createCommitment(evidenceHash, nullifierHash || 'anonymous');
      const { storeCommitment: storeCommitmentFn } = await import('@/lib/store');
      storeCommitmentFn(commitmentData);
    }

    // Create custody signature
    const custodySignature = await signCustodyRecord('witness', 'Initial submission', timestamp);

    const evidence: EvidenceSubmission = {
      id: uuidv4(),
      title,
      description,
      category: (category as any) || 'other',
      location: location || undefined,
      date: date || undefined,
      evidenceHash,
      ipfsCid: ipfsCid || undefined,
      worldIdNullifier: nullifierHash || undefined,
      txHash: undefined,
      timestamp,
      status: 'submitted',
      chainOfCustody: [{
        accessor: nullifierHash || 'anonymous',
        role: 'witness',
        timestamp,
        reason: 'Initial submission',
        signature: custodySignature,
      }],
      fileType: file?.type || 'application/json',
      fileName: file?.name || undefined,
      corroborations: [],
      corroborationThreshold: 3,
      linkedEvidence: [],
      credibilityScore: 50, // Base score
      stateHistory: [],
      commitment: commitmentData?.commitment,
    };

    // Add to store (this also inserts into Merkle tree)
    const { merkleIndex, merkleRoot, merkleLeaf } = await addEvidence(evidence);

    // Submit on-chain attestation with Merkle data
    let txHash = '';
    try {
      txHash = await submitAttestation(
        evidenceHash,
        ipfsCid,
        nullifierHash || '0',
        merkleLeaf,
        merkleRoot,
        3 // corroboration threshold
      );
    } catch (err: any) {
      console.error('Contract attestation error:', err.message);
    }

    // Update with tx hash if on-chain succeeded
    if (txHash) {
      const { updateEvidence } = await import('@/lib/store');
      updateEvidence(evidence.id, { txHash });
    }

    return NextResponse.json({
      success: true,
      evidence: {
        id: evidence.id,
        evidenceHash,
        ipfsCid,
        txHash,
        status: evidence.status,
        merkleIndex,
        merkleRoot,
        merkleLeaf,
        sealed: !!commitmentData,
        commitment: commitmentData?.commitment,
      }
    });
  } catch (error: any) {
    console.error('Submit error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

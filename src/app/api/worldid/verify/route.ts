import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { merkle_root, nullifier_hash, proof, verification_level } = body;

    if (!merkle_root || !nullifier_hash || !proof) {
      return NextResponse.json({ error: 'Missing World ID proof fields' }, { status: 400 });
    }

    const appId = process.env.NEXT_PUBLIC_WORLD_ID_APP_ID;
    const action = process.env.NEXT_PUBLIC_WORLD_ID_ACTION || 'witness-evidence';

    if (!appId) {
      return NextResponse.json({ error: 'World ID app not configured' }, { status: 500 });
    }

    // Verify with World ID API
    const verifyRes = await fetch(
      `https://developer.worldcoin.org/api/v2/verify/${appId}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          merkle_root,
          nullifier_hash,
          proof,
          action,
          verification_level: verification_level || 'orb',
        }),
      }
    );

    if (!verifyRes.ok) {
      const errorData = await verifyRes.json().catch(() => ({}));
      return NextResponse.json(
        { error: 'World ID verification failed', detail: errorData },
        { status: 400 }
      );
    }

    const verifyData = await verifyRes.json();
    return NextResponse.json({
      verified: true,
      nullifier_hash,
      verification_level: verifyData.verification_level || verification_level
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

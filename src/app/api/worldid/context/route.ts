import { NextResponse } from 'next/server';
import { randomBytes, createHash, sign, createPrivateKey } from 'crypto';

export async function POST() {
  try {
    const rpId = process.env.WORLD_ID_RP_ID;
    const rpKey = process.env.WORLD_ID_RP_KEY;

    if (!rpId || !rpKey) {
      return NextResponse.json(
        { error: 'World ID RP not configured (set WORLD_ID_RP_ID and WORLD_ID_RP_KEY)' },
        { status: 200 }
      );
    }

    const nonce = randomBytes(16).toString('hex');
    const createdAt = Math.floor(Date.now() / 1000);
    const expiresAt = createdAt + 3600; // 1 hour

    // Sign the nonce + created_at with the RP's ECDSA key
    const message = `${nonce}:${createdAt}`;
    const msgHash = createHash('sha256').update(message).digest();
    const privateKey = createPrivateKey({
      key: Buffer.from(rpKey, 'hex'),
      format: 'der',
      type: 'pkcs8',
    });
    const signature = sign(null, msgHash, privateKey).toString('hex');

    return NextResponse.json({
      rpContext: {
        rp_id: rpId,
        nonce,
        created_at: createdAt,
        expires_at: expiresAt,
        signature,
      },
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

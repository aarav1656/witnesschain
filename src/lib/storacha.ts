export async function uploadToStoracha(
  data: Buffer | Uint8Array,
  filename: string
): Promise<string> {
  const token = process.env.STORACHA_TOKEN;
  if (!token) throw new Error('STORACHA_TOKEN not set - get one from https://console.storacha.network');

  const arr = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  const blob = new Blob([arr.slice()] as BlobPart[]);
  const formData = new FormData();
  formData.append('file', blob, filename);

  const response = await fetch('https://up.storacha.network/bridge', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'X-Auth-Secret': process.env.STORACHA_SECRET || '',
    },
    body: formData,
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Storacha upload failed: ${response.status} ${text}`);
  }

  const result = await response.json();
  return result.cid || result.root?.toString() || '';
}

export function getIpfsUrl(cid: string): string {
  return `https://w3s.link/ipfs/${cid}`;
}

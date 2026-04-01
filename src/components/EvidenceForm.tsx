'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { WorldIDWidget } from './WorldIDWidget';
import type { IDKitResult } from '@worldcoin/idkit';

const CATEGORIES = [
  { value: 'human_rights_violation', label: 'Human Rights Violation' },
  { value: 'environmental', label: 'Environmental' },
  { value: 'corruption', label: 'Corruption' },
  { value: 'conflict', label: 'Conflict' },
  { value: 'other', label: 'Other' },
];

interface SuccessData {
  id: string;
  evidenceHash: string;
  ipfsCid?: string;
  txHash?: string;
  status: string;
  merkleIndex: number;
  merkleRoot: string;
  merkleLeaf: string;
  sealed?: boolean;
  commitment?: string;
}

export function EvidenceForm() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState<SuccessData | null>(null);
  const [worldIdProof, setWorldIdProof] = useState<IDKitResult | null>(null);
  const [category, setCategory] = useState('human_rights_violation');
  const [file, setFile] = useState<File | null>(null);
  const [sealed, setSealed] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    const formData = new FormData(e.currentTarget);
    formData.set('category', category);
    if (sealed) formData.set('sealed', 'true');

    if (file) {
      formData.set('file', file);
    }

    if (worldIdProof) {
      formData.set('worldIdProof', JSON.stringify(worldIdProof));
      const resp = worldIdProof.responses?.[0] as unknown as Record<string, unknown> | undefined;
      const nullifier = (resp?.nullifier as string) || (resp?.session_nullifier as string[])?.[0] || worldIdProof.nonce;
      formData.set('nullifierHash', nullifier);
    }

    try {
      const res = await fetch('/api/evidence/submit', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to submit evidence');
      setSuccess(data.evidence);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'An error occurred';
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setSuccess(null);
    setWorldIdProof(null);
    setFile(null);
    setCategory('human_rights_violation');
    setSealed(false);
  };

  if (success) {
    return (
      <Card className="border-emerald-500/30 bg-zinc-900/50">
        <CardHeader>
          <CardTitle className="text-emerald-400">Evidence Submitted</CardTitle>
          <CardDescription>Recorded with Merkle proof and cryptographic integrity</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-zinc-400">Evidence Hash</span>
              <code className="text-xs text-zinc-300 font-mono">{success.evidenceHash?.slice(0, 20)}...</code>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-400">Merkle Leaf</span>
              <code className="text-xs text-cyan-400 font-mono">#{success.merkleIndex}</code>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-400">Merkle Root</span>
              <code className="text-xs text-zinc-300 font-mono">{success.merkleRoot?.slice(0, 20)}...</code>
            </div>
            {success.ipfsCid && (
              <div className="flex justify-between">
                <span className="text-zinc-400">IPFS CID</span>
                <code className="text-xs text-zinc-300 font-mono">{success.ipfsCid?.slice(0, 20)}...</code>
              </div>
            )}
            {success.txHash && (
              <div className="flex justify-between">
                <span className="text-zinc-400">Transaction</span>
                <a
                  href={`https://sepolia.basescan.org/tx/${success.txHash}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-blue-400 hover:underline font-mono"
                >
                  {success.txHash?.slice(0, 20)}...
                </a>
              </div>
            )}
            {success.sealed && success.commitment && (
              <div className="flex justify-between">
                <span className="text-zinc-400">Commitment</span>
                <div className="flex items-center gap-1">
                  <Badge variant="outline" className="text-[10px] text-purple-400 border-purple-500/30">sealed</Badge>
                  <code className="text-xs text-purple-400 font-mono">{success.commitment?.slice(0, 14)}...</code>
                </div>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-zinc-400">Status</span>
              <Badge variant="outline" className="text-yellow-400 border-yellow-500/30">
                {success.status}
              </Badge>
            </div>
          </div>

          <div className="p-3 rounded-lg border border-zinc-800 bg-zinc-950">
            <p className="text-xs text-zinc-400">
              Next: This evidence needs <span className="text-blue-400 font-medium">3 independent witnesses</span> to corroborate it
              before it can be verified. Share the evidence hash with other witnesses.
            </p>
          </div>

          <div className="flex gap-2 pt-2">
            <Button onClick={() => router.push(`/verify/${success.evidenceHash}`)} variant="outline" className="flex-1 border-zinc-700">
              View Verification
            </Button>
            <Button onClick={handleReset} className="flex-1">
              Submit Another
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-zinc-800 bg-zinc-900/50">
      <CardHeader>
        <CardTitle>Submit Evidence</CardTitle>
        <CardDescription>Record witness testimony with Merkle proof, World ID verification, and optional commitment scheme</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="title">Title</Label>
            <Input id="title" name="title" required placeholder="Brief description of the incident" className="bg-zinc-950 border-zinc-800" />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Detailed Description</Label>
            <Textarea id="description" name="description" required rows={4} placeholder="Provide a detailed account of what you witnessed..." className="bg-zinc-950 border-zinc-800" />
          </div>

          <div className="space-y-2">
            <Label>Category</Label>
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map(cat => (
                <button
                  key={cat.value}
                  type="button"
                  onClick={() => setCategory(cat.value)}
                  className={`px-3 py-1.5 text-xs rounded-full border transition-colors ${
                    category === cat.value
                      ? 'bg-zinc-100 text-zinc-900 border-zinc-100'
                      : 'border-zinc-700 text-zinc-400 hover:border-zinc-500'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="location">Location</Label>
              <Input id="location" name="location" placeholder="City, Country" className="bg-zinc-950 border-zinc-800" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="date">Date of Incident</Label>
              <Input id="date" name="date" type="date" className="bg-zinc-950 border-zinc-800" />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="file">Evidence File (optional)</Label>
            <Input
              id="file"
              type="file"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              accept="image/*,video/*,audio/*,.pdf,.doc,.docx"
              className="bg-zinc-950 border-zinc-800"
            />
            {file && (
              <p className="text-xs text-zinc-500">{file.name} ({(file.size / 1024).toFixed(1)} KB)</p>
            )}
          </div>

          {/* Sealed evidence toggle */}
          <div className="p-3 rounded-lg border border-zinc-800 bg-zinc-950 space-y-2">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-zinc-300">Sealed Evidence (Commitment Scheme)</p>
                <p className="text-[10px] text-zinc-500">Commit to evidence without revealing contents. Can be opened later when safe.</p>
              </div>
              <button
                type="button"
                onClick={() => setSealed(!sealed)}
                className={`w-10 h-5 rounded-full transition-colors ${sealed ? 'bg-purple-500' : 'bg-zinc-700'}`}
              >
                <div className={`w-4 h-4 rounded-full bg-white transition-transform ${sealed ? 'translate-x-5' : 'translate-x-0.5'}`} />
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Witness Verification</Label>
            <WorldIDWidget onVerified={setWorldIdProof} />
          </div>

          {error && (
            <div className="p-3 rounded-lg border border-red-500/30 bg-red-500/5 text-sm text-red-400">
              {error}
            </div>
          )}

          <Button
            type="submit"
            className="w-full"
            disabled={loading}
          >
            {loading ? 'Submitting Evidence...' : sealed ? 'Submit Sealed Evidence' : 'Submit Evidence'}
          </Button>

          <p className="text-xs text-zinc-500 text-center">
            Evidence will be fingerprinted (SHA-256), inserted into the Merkle tree, stored on IPFS/Filecoin, and attested on Base Sepolia
          </p>
        </form>
      </CardContent>
    </Card>
  );
}

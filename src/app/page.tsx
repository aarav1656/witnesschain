'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EvidenceCard } from '@/components/EvidenceCard';
import Link from 'next/link';

interface Stats {
  total: number;
  byState: Record<string, number>;
  worldIdVerified: number;
  ipfsStored: number;
  onChainAttested: number;
  totalCorroborations: number;
  averageCredibility: number;
}

interface MerkleMetrics {
  totalLeaves: number;
  proofDepth: number;
  root: string;
}

interface GraphStats {
  totalLinks: number;
  clusters: number;
  largestCluster: number;
  totalLinkedEvidence: number;
}

export default function Dashboard() {
  const [evidence, setEvidence] = useState<any[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [merkle, setMerkle] = useState<MerkleMetrics | null>(null);
  const [graph, setGraph] = useState<GraphStats | null>(null);
  const [merkleRoot, setMerkleRoot] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/evidence/list')
      .then(r => r.json())
      .then(d => {
        setEvidence(d.evidence || []);
        setStats(d.stats || null);
        setMerkle(d.merkle || null);
        setGraph(d.graph || null);
        setMerkleRoot(d.merkleRoot || '');
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight">Evidence Dashboard</h1>
        <p className="text-sm text-zinc-400">
          Sovereign evidence chain with Merkle proofs, multi-witness corroboration, and cryptographic integrity
        </p>
      </div>

      {/* Primary stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="border-zinc-800 bg-zinc-900/50">
          <CardContent className="p-4">
            <p className="text-xs text-zinc-500 mb-1">Total Evidence</p>
            <p className="text-2xl font-bold font-mono">{stats?.total || 0}</p>
          </CardContent>
        </Card>
        <Card className="border-zinc-800 bg-zinc-900/50">
          <CardContent className="p-4">
            <p className="text-xs text-zinc-500 mb-1">Avg Credibility</p>
            <p className="text-2xl font-bold font-mono text-emerald-400">{stats?.averageCredibility || 0}<span className="text-sm text-zinc-500">/100</span></p>
          </CardContent>
        </Card>
        <Card className="border-zinc-800 bg-zinc-900/50">
          <CardContent className="p-4">
            <p className="text-xs text-zinc-500 mb-1">Corroborations</p>
            <p className="text-2xl font-bold font-mono text-blue-400">{stats?.totalCorroborations || 0}</p>
          </CardContent>
        </Card>
        <Card className="border-zinc-800 bg-zinc-900/50">
          <CardContent className="p-4">
            <p className="text-xs text-zinc-500 mb-1">World ID Verified</p>
            <p className="text-2xl font-bold font-mono text-purple-400">{stats?.worldIdVerified || 0}</p>
          </CardContent>
        </Card>
      </div>

      {/* Cryptographic infrastructure stats */}
      <div className="grid md:grid-cols-3 gap-4">
        <Card className="border-zinc-800 bg-zinc-900/30">
          <CardContent className="p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs text-zinc-500">Merkle Tree</span>
              <Badge variant="outline" className="text-xs text-emerald-400 border-emerald-500/30">Active</Badge>
            </div>
            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-zinc-400">Leaves</span>
                <span className="font-mono text-zinc-300">{merkle?.totalLeaves || 0}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-zinc-400">Proof depth</span>
                <span className="font-mono text-zinc-300">O(log {merkle?.totalLeaves || 0}) = {merkle?.proofDepth || 0}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-zinc-400">Root</span>
                <code className="font-mono text-zinc-500 text-[10px]">{(merkleRoot || '').slice(0, 18)}...</code>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-zinc-800 bg-zinc-900/30">
          <CardContent className="p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs text-zinc-500">Evidence Graph</span>
              <Badge variant="outline" className="text-xs text-blue-400 border-blue-500/30">DAG</Badge>
            </div>
            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-zinc-400">Links</span>
                <span className="font-mono text-zinc-300">{graph?.totalLinks || 0}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-zinc-400">Clusters</span>
                <span className="font-mono text-zinc-300">{graph?.clusters || 0}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-zinc-400">Largest cluster</span>
                <span className="font-mono text-zinc-300">{graph?.largestCluster || 0} items</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-zinc-800 bg-zinc-900/30">
          <CardContent className="p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs text-zinc-500">State Machine</span>
              <Badge variant="outline" className="text-xs text-yellow-400 border-yellow-500/30">Pipeline</Badge>
            </div>
            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-zinc-400">Submitted</span>
                <span className="font-mono text-yellow-400">{stats?.byState?.submitted || 0}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-zinc-400">Corroborated</span>
                <span className="font-mono text-blue-400">{stats?.byState?.corroborated || 0}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-zinc-400">Verified</span>
                <span className="font-mono text-emerald-400">{stats?.byState?.verified || 0}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-zinc-400">Sealed</span>
                <span className="font-mono text-purple-400">{stats?.byState?.sealed || 0}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Recent Evidence</h2>
        <Link href="/submit">
          <Button size="sm">Submit Evidence</Button>
        </Link>
      </div>

      {loading ? (
        <div className="grid gap-4">
          {[1, 2, 3].map(i => (
            <Card key={i} className="border-zinc-800 bg-zinc-900/50 animate-pulse">
              <CardContent className="p-4 h-28" />
            </Card>
          ))}
        </div>
      ) : evidence.length === 0 ? (
        <Card className="border-zinc-800 bg-zinc-900/50">
          <CardContent className="p-8 text-center">
            <p className="text-zinc-400 mb-4">No evidence submitted yet</p>
            <Link href="/submit">
              <Button>Submit Your First Evidence</Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {evidence.map(e => (
            <EvidenceCard key={e.id} evidence={e} />
          ))}
        </div>
      )}

      <Card className="border-zinc-800 bg-zinc-900/30">
        <CardHeader>
          <CardTitle className="text-sm">Architecture</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-5 gap-4 text-xs text-zinc-400">
            <div className="space-y-1">
              <div className="text-zinc-100 font-medium">1. Submit</div>
              <p>Witness captures evidence, content is fingerprinted with SHA-256</p>
            </div>
            <div className="space-y-1">
              <div className="text-zinc-100 font-medium">2. Verify Identity</div>
              <p>World ID proves witness is a unique human (Sybil-resistant)</p>
            </div>
            <div className="space-y-1">
              <div className="text-zinc-100 font-medium">3. Merkle Insert</div>
              <p>Evidence leaf inserted into incremental Merkle tree, root updated on-chain</p>
            </div>
            <div className="space-y-1">
              <div className="text-zinc-100 font-medium">4. Corroborate</div>
              <p>Independent witnesses corroborate (N-of-M threshold triggers state transition)</p>
            </div>
            <div className="space-y-1">
              <div className="text-zinc-100 font-medium">5. Seal</div>
              <p>Verified evidence sealed with commitment scheme on Filecoin</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';

const STATE_ORDER = ['submitted', 'corroborated', 'verified', 'sealed'];
const STATE_LABELS: Record<string, string> = {
  submitted: 'Submitted',
  corroborated: 'Corroborated',
  verified: 'Verified',
  sealed: 'Sealed',
  disputed: 'Disputed',
};

export default function VerifyPage() {
  const params = useParams();
  const hash = params.hash as string;
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState('');

  useEffect(() => {
    if (hash) {
      fetch(`/api/evidence/verify/${hash}`)
        .then(r => r.json())
        .then(setData)
        .catch(console.error)
        .finally(() => setLoading(false));
    }
  }, [hash]);

  const runAnalysis = async () => {
    setAnalyzing(true);
    try {
      const res = await fetch('/api/ai/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ evidenceId: data?.evidence?.id }),
      });
      const result = await res.json();
      setAnalysis(result.analysis || result.error);
    } catch (err: any) {
      setAnalysis('Analysis failed: ' + err.message);
    } finally {
      setAnalyzing(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto">
        <Card className="border-zinc-800 bg-zinc-900/50 animate-pulse">
          <CardContent className="p-8 h-64" />
        </Card>
      </div>
    );
  }

  if (!data?.valid) {
    return (
      <div className="max-w-3xl mx-auto">
        <Card className="border-red-500/30 bg-zinc-900/50">
          <CardContent className="p-8 text-center">
            <p className="text-red-400 font-medium">Evidence Not Found</p>
            <code className="text-xs text-zinc-500 mt-2 block font-mono">{hash}</code>
          </CardContent>
        </Card>
      </div>
    );
  }

  const evidence = data.evidence;
  const onChain = data.onChain;
  const custody = data.chainOfCustody || [];
  const currentStateIndex = STATE_ORDER.indexOf(data.state);
  const credibility = data.credibilityScore || 50;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold tracking-tight">Evidence Verification</h1>
          <Badge variant="outline" className={`${
            data.state === 'verified' || data.state === 'sealed' ? 'text-emerald-400 border-emerald-500/30' :
            data.state === 'disputed' ? 'text-red-400 border-red-500/30' :
            'text-yellow-400 border-yellow-500/30'
          }`}>
            {STATE_LABELS[data.state] || data.state}
          </Badge>
        </div>
        <p className="text-sm text-zinc-400">Multi-layer cryptographic verification and chain of custody</p>
      </div>

      {/* State machine visualization */}
      <Card className="border-zinc-800 bg-zinc-900/50">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">Evidence State Machine</CardTitle>
          <CardDescription className="text-xs">Each state transition is cryptographically recorded</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-2">
            {STATE_ORDER.map((state, i) => (
              <div key={state} className="flex items-center gap-2 flex-1">
                <div className={`flex-1 text-center py-2 px-3 rounded-md text-xs font-medium transition-colors ${
                  i <= currentStateIndex
                    ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                    : 'bg-zinc-800/50 text-zinc-500 border border-zinc-700/50'
                }`}>
                  {STATE_LABELS[state]}
                </div>
                {i < STATE_ORDER.length - 1 && (
                  <div className={`w-4 h-0.5 shrink-0 ${i < currentStateIndex ? 'bg-emerald-500/50' : 'bg-zinc-700'}`} />
                )}
              </div>
            ))}
          </div>
          {data.stateHistory?.length > 0 && (
            <div className="mt-3 space-y-1">
              {data.stateHistory.map((t: any, i: number) => (
                <div key={i} className="text-[10px] font-mono text-zinc-500">
                  {t.from} → {t.to}: {t.reason}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Evidence details */}
      <Card className="border-zinc-800 bg-zinc-900/50">
        <CardHeader>
          <CardTitle className="text-base">{evidence?.title || 'Evidence Record'}</CardTitle>
          <CardDescription>{evidence?.description}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-zinc-500 text-xs mb-1">Evidence Hash</p>
              <code className="text-xs font-mono text-zinc-300 break-all">{evidence?.evidenceHash || hash}</code>
            </div>
            <div>
              <p className="text-zinc-500 text-xs mb-1">Category</p>
              <p className="text-zinc-300">{evidence?.category || 'N/A'}</p>
            </div>
            {evidence?.location && (
              <div>
                <p className="text-zinc-500 text-xs mb-1">Location</p>
                <p className="text-zinc-300">{evidence.location}</p>
              </div>
            )}
            <div>
              <p className="text-zinc-500 text-xs mb-1">Credibility Score</p>
              <div className="flex items-center gap-2">
                <div className="flex-1 h-2 bg-zinc-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      credibility >= 70 ? 'bg-emerald-500' : credibility >= 40 ? 'bg-yellow-500' : 'bg-red-500'
                    }`}
                    style={{ width: `${credibility}%` }}
                  />
                </div>
                <span className="font-mono text-sm text-zinc-300">{credibility}/100</span>
              </div>
            </div>
          </div>
          {data.credibilityFactors?.length > 0 && (
            <div className="space-y-1">
              <p className="text-xs text-zinc-500">Score Breakdown</p>
              {data.credibilityFactors.map((f: string, i: number) => (
                <p key={i} className="text-[10px] font-mono text-zinc-400">{f}</p>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Verification layers */}
      <div className="grid md:grid-cols-2 gap-4">
        {/* Merkle proof */}
        <Card className={`border-zinc-800 bg-zinc-900/50 ${data.merkleVerified ? 'border-cyan-500/20' : 'border-zinc-700/50'}`}>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-3">
              <div className={`w-2 h-2 rounded-full ${data.merkleVerified ? 'bg-cyan-500' : 'bg-zinc-600'}`} />
              <span className="text-xs font-medium">Merkle Inclusion Proof</span>
            </div>
            {data.merkleProof ? (
              <div className="space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-zinc-400">Leaf index</span>
                  <span className="font-mono text-zinc-300">{data.merkleProof.index}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">Proof depth</span>
                  <span className="font-mono text-zinc-300">{data.merkleProof.depth} siblings</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">Verification</span>
                  <span className={`font-mono ${data.merkleVerified ? 'text-emerald-400' : 'text-red-400'}`}>
                    {data.merkleVerified ? 'O(log n) verified' : 'Failed'}
                  </span>
                </div>
                <div className="mt-2">
                  <p className="text-zinc-500">Root</p>
                  <code className="text-[10px] font-mono text-zinc-500 break-all">{data.merkleProof.root}</code>
                </div>
              </div>
            ) : (
              <p className="text-xs text-zinc-500">No Merkle proof available</p>
            )}
          </CardContent>
        </Card>

        {/* Corroboration */}
        <Card className={`border-zinc-800 bg-zinc-900/50 ${data.corroborationMet ? 'border-blue-500/20' : 'border-zinc-700/50'}`}>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-3">
              <div className={`w-2 h-2 rounded-full ${data.corroborationMet ? 'bg-blue-500' : 'bg-zinc-600'}`} />
              <span className="text-xs font-medium">Multi-Witness Corroboration</span>
            </div>
            <div className="space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="text-zinc-400">Witnesses</span>
                <span className={`font-mono ${data.corroborationMet ? 'text-emerald-400' : 'text-zinc-300'}`}>
                  {data.corroborationCount}/{data.corroborationThreshold}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">Threshold</span>
                <span className={`font-mono ${data.corroborationMet ? 'text-emerald-400' : 'text-yellow-400'}`}>
                  {data.corroborationMet ? 'Met' : 'Pending'}
                </span>
              </div>
              {/* Witness progress bar */}
              <div className="mt-2 flex gap-1">
                {Array.from({ length: data.corroborationThreshold }).map((_, i) => (
                  <div
                    key={i}
                    className={`h-1.5 flex-1 rounded-full ${
                      i < data.corroborationCount ? 'bg-blue-500' : 'bg-zinc-700'
                    }`}
                  />
                ))}
              </div>
              {data.corroborations?.length > 0 && (
                <div className="mt-2 space-y-1">
                  {data.corroborations.map((c: any, i: number) => (
                    <div key={i} className="text-[10px] font-mono text-zinc-500">
                      Witness {(c.witnessNullifier || '').slice(0, 8)}... at {new Date(c.timestamp).toLocaleString()}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid md:grid-cols-3 gap-4">
        <Card className={`border-zinc-800 bg-zinc-900/50 ${data.hashMatch ? 'border-emerald-500/20' : 'border-red-500/20'}`}>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <div className={`w-2 h-2 rounded-full ${data.hashMatch ? 'bg-emerald-500' : 'bg-red-500'}`} />
              <span className="text-xs font-medium">Hash Integrity</span>
            </div>
            <p className="text-xs text-zinc-400">{data.hashMatch ? 'SHA-256 fingerprint matches' : 'Hash mismatch'}</p>
          </CardContent>
        </Card>

        <Card className={`border-zinc-800 bg-zinc-900/50 ${data.ipfsVerified ? 'border-emerald-500/20' : 'border-yellow-500/20'}`}>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <div className={`w-2 h-2 rounded-full ${data.ipfsVerified ? 'bg-emerald-500' : 'bg-yellow-500'}`} />
              <span className="text-xs font-medium">IPFS/Filecoin</span>
            </div>
            <p className="text-xs text-zinc-400">{data.ipfsVerified ? 'Permanent storage verified' : 'Not yet on IPFS'}</p>
            {evidence?.ipfsCid && (
              <a href={`https://w3s.link/ipfs/${evidence.ipfsCid}`} target="_blank" className="text-xs text-blue-400 hover:underline mt-1 block">
                View on IPFS
              </a>
            )}
          </CardContent>
        </Card>

        <Card className={`border-zinc-800 bg-zinc-900/50 ${onChain?.exists ? 'border-emerald-500/20' : 'border-yellow-500/20'}`}>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <div className={`w-2 h-2 rounded-full ${onChain?.exists ? 'bg-emerald-500' : 'bg-yellow-500'}`} />
              <span className="text-xs font-medium">On-Chain (Base)</span>
            </div>
            <p className="text-xs text-zinc-400">{onChain?.exists ? 'Attested on Base Sepolia' : 'Not yet attested'}</p>
            {evidence?.txHash && (
              <a href={`https://sepolia.basescan.org/tx/${evidence.txHash}`} target="_blank" className="text-xs text-blue-400 hover:underline mt-1 block">
                View transaction
              </a>
            )}
          </CardContent>
        </Card>
      </div>

      {/* World ID */}
      {evidence?.worldIdNullifier && (
        <Card className="border-emerald-500/20 bg-zinc-900/50">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-2 h-2 rounded-full bg-emerald-500" />
              <span className="text-xs font-medium">World ID Verified Witness</span>
            </div>
            <code className="text-xs font-mono text-zinc-400">{evidence.worldIdNullifier}</code>
          </CardContent>
        </Card>
      )}

      {/* Linked evidence */}
      {data.linkedEvidence?.length > 0 && (
        <Card className="border-zinc-800 bg-zinc-900/50">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Linked Evidence (DAG)</CardTitle>
            <CardDescription className="text-xs">Cryptographic links to related evidence</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {data.linkedEvidence.map((h: string, i: number) => (
                <a key={i} href={`/verify/${h}`} className="flex items-center gap-2 text-xs hover:bg-zinc-800/50 p-2 rounded-md transition-colors">
                  <div className="w-1.5 h-1.5 rounded-full bg-orange-500" />
                  <code className="font-mono text-zinc-400">{h.slice(0, 24)}...</code>
                </a>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Commitment */}
      {data.commitment && (
        <Card className="border-purple-500/20 bg-zinc-900/50">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-2 h-2 rounded-full bg-purple-500" />
              <span className="text-xs font-medium">Cryptographic Commitment</span>
              <Badge variant="outline" className="text-xs text-purple-400 border-purple-500/30">
                {data.sealed ? 'Sealed' : 'Committed'}
              </Badge>
            </div>
            <code className="text-[10px] font-mono text-zinc-500 break-all">{data.commitment}</code>
            <p className="text-[10px] text-zinc-500 mt-1">
              Evidence content committed but not revealed. Opening requires the witness's secret randomness.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Chain of custody */}
      <Card className="border-zinc-800 bg-zinc-900/50">
        <CardHeader>
          <CardTitle className="text-sm">Chain of Custody</CardTitle>
          <CardDescription className="text-xs">Every access is signed and tamper-evident</CardDescription>
        </CardHeader>
        <CardContent>
          {custody.length === 0 ? (
            <p className="text-xs text-zinc-500">No custody records</p>
          ) : (
            <div className="space-y-3">
              {custody.map((record: any, i: number) => (
                <div key={i} className="flex items-start gap-3">
                  <div className="flex flex-col items-center">
                    <div className="w-2 h-2 rounded-full bg-zinc-500 shrink-0" />
                    {i < custody.length - 1 && <div className="w-px h-6 bg-zinc-700" />}
                  </div>
                  <div className="text-xs space-y-0.5 -mt-0.5">
                    <div className="flex items-center gap-2">
                      <p className="text-zinc-300">{record.reason}</p>
                      {record.role && (
                        <Badge variant="outline" className="text-[10px] text-zinc-500 border-zinc-700 py-0 h-4">
                          {record.role}
                        </Badge>
                      )}
                    </div>
                    <p className="text-zinc-500 font-mono text-[10px]">
                      {(record.accessor || '').slice(0, 12)}... | {new Date(record.timestamp * 1000 || record.timestamp).toLocaleString()}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* AI analysis */}
      <Card className="border-zinc-800 bg-zinc-900/50">
        <CardHeader>
          <CardTitle className="text-sm">AI Forensic Analysis</CardTitle>
          <CardDescription className="text-xs">Cross-reference analysis via OpenRouter</CardDescription>
        </CardHeader>
        <CardContent>
          {analysis ? (
            <div className="text-sm text-zinc-300 whitespace-pre-wrap leading-relaxed">{analysis}</div>
          ) : (
            <Button onClick={runAnalysis} disabled={analyzing} variant="outline" size="sm" className="border-zinc-700">
              {analyzing ? 'Analyzing...' : 'Run Forensic Analysis'}
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

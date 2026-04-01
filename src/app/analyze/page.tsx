'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';

const QUERY_TEMPLATES = [
  { label: 'Pattern Detection', query: 'Identify temporal and geographic patterns across all evidence submissions. Flag clusters of reports from the same region or time period.' },
  { label: 'Credibility Audit', query: 'Assess the credibility of each evidence item based on corroboration count, World ID verification, IPFS storage, and graph connectivity. Rank by reliability.' },
  { label: 'Cross-Reference', query: 'Cross-reference all evidence items and identify potential relationships. Which submissions corroborate each other? Are there contradictions?' },
  { label: 'Anomaly Detection', query: 'Flag anomalies in the evidence database. Look for inconsistent testimony, suspicious timing, or evidence that contradicts the overall pattern.' },
];

export default function AnalyzePage() {
  const [query, setQuery] = useState('');
  const [analysis, setAnalysis] = useState('');
  const [metadata, setMetadata] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const runAnalysis = async (overrideQuery?: string) => {
    setLoading(true);
    setAnalysis('');
    setMetadata(null);
    try {
      const res = await fetch('/api/ai/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: overrideQuery || query || 'Perform a comprehensive forensic analysis of all evidence.' }),
      });
      const data = await res.json();
      setAnalysis(data.analysis || data.error);
      setMetadata(data.metadata || null);
    } catch (err: any) {
      setAnalysis('Error: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight">AI Forensic Analysis</h1>
        <p className="text-sm text-zinc-400">
          Cross-reference evidence, detect patterns, and assess credibility using AI
        </p>
      </div>

      {/* Quick analysis templates */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        {QUERY_TEMPLATES.map(t => (
          <button
            key={t.label}
            onClick={() => runAnalysis(t.query)}
            disabled={loading}
            className="p-3 text-xs text-left rounded-lg border border-zinc-800 bg-zinc-900/50 hover:border-zinc-600 transition-colors disabled:opacity-50"
          >
            <span className="text-zinc-200 font-medium">{t.label}</span>
          </button>
        ))}
      </div>

      <Card className="border-zinc-800 bg-zinc-900/50">
        <CardHeader>
          <CardTitle className="text-sm">Custom Query</CardTitle>
          <CardDescription className="text-xs">Ask specific questions about the evidence database</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Textarea
            placeholder="e.g., Are there corroborating reports from the same region? What patterns emerge across submissions?"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            rows={3}
            className="bg-zinc-950 border-zinc-800"
          />
          <Button onClick={() => runAnalysis()} disabled={loading} className="w-full">
            {loading ? 'Analyzing...' : 'Run Analysis'}
          </Button>
        </CardContent>
      </Card>

      {analysis && (
        <Card className="border-zinc-800 bg-zinc-900/50">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm">Analysis Results</CardTitle>
              {metadata && (
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="text-[10px] text-zinc-500 border-zinc-700">
                    {metadata.evidenceCount} evidence items
                  </Badge>
                  <Badge variant="outline" className="text-[10px] text-zinc-500 border-zinc-700">
                    {metadata.model}
                  </Badge>
                </div>
              )}
            </div>
            {metadata && (
              <CardDescription className="text-xs font-mono">
                Merkle tree: {metadata.merkleMetrics?.totalLeaves || 0} leaves, depth {metadata.merkleMetrics?.proofDepth || 0} | Graph: {metadata.graphStats?.totalLinks || 0} links, {metadata.graphStats?.clusters || 0} clusters
              </CardDescription>
            )}
          </CardHeader>
          <CardContent>
            <div className="text-sm text-zinc-300 whitespace-pre-wrap leading-relaxed">{analysis}</div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

'use client';

import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import Link from 'next/link';

interface EvidenceData {
  id: string;
  title: string;
  description: string;
  category: string;
  evidenceHash: string;
  ipfsCid?: string;
  txHash?: string;
  worldIdNullifier?: string;
  timestamp: number;
  status: string;
  location?: string;
  chainOfCustody: any[];
  corroborations?: any[];
  corroborationThreshold?: number;
  credibilityScore?: number;
  linkedEvidence?: string[];
  merkleLeaf?: string;
  commitment?: string;
}

const STATE_COLORS: Record<string, string> = {
  submitted: 'text-yellow-400 border-yellow-500/30',
  corroborated: 'text-blue-400 border-blue-500/30',
  verified: 'text-emerald-400 border-emerald-500/30',
  sealed: 'text-purple-400 border-purple-500/30',
  disputed: 'text-red-400 border-red-500/30',
};

const CATEGORY_LABELS: Record<string, string> = {
  human_rights_violation: 'Human Rights',
  environmental: 'Environmental',
  corruption: 'Corruption',
  conflict: 'Conflict',
  other: 'Other',
};

export function EvidenceCard({ evidence }: { evidence: EvidenceData }) {
  const stateColor = STATE_COLORS[evidence.status] || 'text-zinc-400 border-zinc-500/30';
  const corrobCount = evidence.corroborations?.length || 0;
  const threshold = evidence.corroborationThreshold || 3;
  const credibility = evidence.credibilityScore || 50;
  const links = evidence.linkedEvidence?.length || 0;

  return (
    <Link href={`/verify/${evidence.evidenceHash}`}>
      <Card className="border-zinc-800 bg-zinc-900/50 hover:border-zinc-600 transition-colors cursor-pointer">
        <CardContent className="p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-medium text-sm text-zinc-100 line-clamp-1">{evidence.title}</h3>
            <div className="flex items-center gap-1.5 shrink-0">
              <Badge variant="outline" className={`text-xs ${stateColor}`}>
                {evidence.status}
              </Badge>
              {evidence.commitment && (
                <Badge variant="outline" className="text-xs text-purple-400 border-purple-500/30">
                  sealed
                </Badge>
              )}
            </div>
          </div>

          <p className="text-xs text-zinc-400 line-clamp-2">{evidence.description}</p>

          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant="outline" className="text-xs text-zinc-500 border-zinc-700">
              {CATEGORY_LABELS[evidence.category] || evidence.category}
            </Badge>
            {evidence.location && (
              <span className="text-xs text-zinc-500">{evidence.location}</span>
            )}
          </div>

          {/* Cryptographic indicators */}
          <div className="flex items-center gap-3 text-xs">
            {/* Credibility score bar */}
            <div className="flex items-center gap-1.5 flex-1">
              <span className="text-zinc-500">Credibility</span>
              <div className="flex-1 h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    credibility >= 70 ? 'bg-emerald-500' : credibility >= 40 ? 'bg-yellow-500' : 'bg-red-500'
                  }`}
                  style={{ width: `${credibility}%` }}
                />
              </div>
              <span className="font-mono text-zinc-400">{credibility}</span>
            </div>

            {/* Corroboration progress */}
            <div className="flex items-center gap-1">
              <span className="text-zinc-500">Corr.</span>
              <span className={`font-mono ${corrobCount >= threshold ? 'text-emerald-400' : 'text-zinc-400'}`}>
                {corrobCount}/{threshold}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-zinc-500">
            <div className="flex items-center gap-3">
              {evidence.worldIdNullifier && (
                <span className="flex items-center gap-1">
                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  World ID
                </span>
              )}
              {evidence.merkleLeaf && (
                <span className="flex items-center gap-1">
                  <div className="w-1.5 h-1.5 rounded-full bg-cyan-500" />
                  Merkle
                </span>
              )}
              {evidence.ipfsCid && (
                <span className="flex items-center gap-1">
                  <div className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                  IPFS
                </span>
              )}
              {evidence.txHash && (
                <span className="flex items-center gap-1">
                  <div className="w-1.5 h-1.5 rounded-full bg-purple-500" />
                  On-chain
                </span>
              )}
              {links > 0 && (
                <span className="flex items-center gap-1">
                  <div className="w-1.5 h-1.5 rounded-full bg-orange-500" />
                  {links} linked
                </span>
              )}
            </div>
            <code className="font-mono text-[10px]">{evidence.evidenceHash.slice(0, 14)}...</code>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}

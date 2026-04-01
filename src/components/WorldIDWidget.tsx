'use client';

import { IDKitRequestWidget, orbLegacy, type IDKitResult, type RpContext } from '@worldcoin/idkit';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useState, useEffect, useCallback } from 'react';

interface WorldIDWidgetProps {
  onVerified: (result: IDKitResult) => void;
}

export function WorldIDWidget({ onVerified }: WorldIDWidgetProps) {
  const [verified, setVerified] = useState(false);
  const [nullifierHash, setNullifierHash] = useState('');
  const [open, setOpen] = useState(false);
  const [rpContext, setRpContext] = useState<RpContext | null>(null);
  const [configError, setConfigError] = useState('');

  const appId = process.env.NEXT_PUBLIC_WORLD_ID_APP_ID;
  const action = process.env.NEXT_PUBLIC_WORLD_ID_ACTION || 'witness-evidence';

  useEffect(() => {
    if (!appId) {
      setConfigError('World ID app not configured');
      return;
    }
    fetch('/api/worldid/context', { method: 'POST' })
      .then(r => r.json())
      .then(data => {
        if (data.error) {
          setConfigError(data.error);
        } else {
          setRpContext(data.rpContext);
        }
      })
      .catch(() => setConfigError('Failed to load World ID context'));
  }, [appId]);

  const handleVerify = useCallback(async (result: IDKitResult) => {
    const res = await fetch('/api/worldid/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(result),
    });
    if (!res.ok) throw new Error('World ID verification failed');
  }, []);

  const handleSuccess = useCallback((result: IDKitResult) => {
    setVerified(true);
    const resp = result.responses?.[0] as unknown as Record<string, unknown> | undefined;
    const nullifier = (resp?.nullifier as string) || (resp?.session_nullifier as string[])?.[0] || result.nonce;
    setNullifierHash(nullifier);
    onVerified(result);
  }, [onVerified]);

  if (verified) {
    return (
      <div className="flex items-center gap-2 p-3 rounded-lg border border-emerald-500/30 bg-emerald-500/5">
        <div className="w-2 h-2 rounded-full bg-emerald-500" />
        <span className="text-sm text-emerald-400 font-medium">World ID Verified</span>
        <Badge variant="outline" className="text-xs text-zinc-400 border-zinc-700">
          {nullifierHash.slice(0, 10)}...
        </Badge>
      </div>
    );
  }

  if (configError || !appId) {
    return (
      <div className="flex items-center gap-2 p-3 rounded-lg border border-yellow-500/30 bg-yellow-500/5">
        <div className="w-2 h-2 rounded-full bg-yellow-500" />
        <span className="text-sm text-yellow-400">World ID: {configError || 'Not configured'}</span>
        <span className="text-xs text-zinc-500">(Evidence can still be submitted without verification)</span>
      </div>
    );
  }

  if (!rpContext) {
    return (
      <Button type="button" variant="outline" disabled className="w-full border-zinc-700">
        Loading World ID...
      </Button>
    );
  }

  return (
    <>
      <Button
        type="button"
        onClick={() => setOpen(true)}
        variant="outline"
        className="w-full border-zinc-700 hover:border-zinc-500 hover:bg-zinc-800/50"
      >
        <svg className="w-4 h-4 mr-2" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="10" />
          <path d="M12 6v6l4 2" />
        </svg>
        Verify with World ID
      </Button>
      <IDKitRequestWidget
        app_id={appId as `app_${string}`}
        action={action}
        rp_context={rpContext}
        allow_legacy_proofs={true}
        preset={orbLegacy()}
        open={open}
        onOpenChange={setOpen}
        handleVerify={handleVerify}
        onSuccess={handleSuccess}
      />
    </>
  );
}

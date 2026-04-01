import { EvidenceForm } from '@/components/EvidenceForm';

export default function SubmitPage() {
  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight">Submit Evidence</h1>
        <p className="text-sm text-zinc-400">
          Your evidence will be cryptographically hashed, stored on Filecoin, and attested on-chain
        </p>
      </div>
      <EvidenceForm />
    </div>
  );
}

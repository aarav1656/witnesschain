import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Link from "next/link";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "WitnessChain | Sovereign Evidence Chain",
  description: "Tamper-proof evidence chain with Merkle proofs, multi-witness corroboration, World ID verification, and Filecoin permanence",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased bg-zinc-950 text-zinc-100 min-h-screen`}>
        <nav className="border-b border-zinc-800 bg-zinc-950/80 backdrop-blur-sm sticky top-0 z-50">
          <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
            <Link href="/" className="flex items-center gap-2">
              <div className="w-6 h-6 rounded bg-zinc-100 flex items-center justify-center">
                <svg viewBox="0 0 24 24" className="w-4 h-4 text-zinc-900" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
              </div>
              <span className="font-semibold text-sm">WitnessChain</span>
              <Badge className="text-[9px] bg-zinc-800 text-zinc-400 border-zinc-700 px-1.5 py-0">v2</Badge>
            </Link>
            <div className="flex items-center gap-1">
              <Link href="/" className="px-3 py-1.5 text-sm text-zinc-400 hover:text-zinc-100 transition-colors rounded-md hover:bg-zinc-800/50">
                Dashboard
              </Link>
              <Link href="/submit" className="px-3 py-1.5 text-sm text-zinc-400 hover:text-zinc-100 transition-colors rounded-md hover:bg-zinc-800/50">
                Submit
              </Link>
              <Link href="/analyze" className="px-3 py-1.5 text-sm text-zinc-400 hover:text-zinc-100 transition-colors rounded-md hover:bg-zinc-800/50">
                Analyze
              </Link>
            </div>
          </div>
        </nav>
        <main className="max-w-5xl mx-auto px-4 py-8">
          {children}
        </main>
        <footer className="border-t border-zinc-800 mt-16">
          <div className="max-w-5xl mx-auto px-4 py-6 flex items-center justify-between text-xs text-zinc-500">
            <span>WitnessChain v2.0 | PL Genesis Hackathon</span>
            <div className="flex items-center gap-4">
              <span>Merkle Tree</span>
              <span>Base Sepolia</span>
              <span>Filecoin/IPFS</span>
              <span>World ID</span>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}

function Badge({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={`inline-flex items-center rounded-full border font-medium ${className}`}>{children}</span>;
}

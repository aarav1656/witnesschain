# WitnessChain

Sovereign evidence chain for digital human rights. Cryptographically verifiable, tamper-proof evidence storage with World ID witness verification, Merkle tree inclusion proofs, multi-witness corroboration, and on-chain attestations.

## The Problem

Human rights documentation faces three critical challenges:
1. **Evidence tampering**: Digital evidence is trivially altered, undermining legal proceedings
2. **Witness credibility**: Anonymous submissions enable Sybil attacks and fabrication
3. **Chain of custody**: No auditable trail of who accessed evidence and when

WitnessChain solves all three with cryptographic primitives, decentralized storage, and Sybil-resistant identity.

## Architecture

```
                         +------------------+
                         |  Witness (Human) |
                         +--------+---------+
                                  |
                          Submit evidence
                                  |
                     +------------v-----------+
                     |  SHA-256 Content Hash  |
                     |  + Merkle Tree Insert  |
                     +------------+-----------+
                                  |
              +-------------------+-------------------+
              |                   |                   |
     +--------v-------+  +-------v--------+  +-------v--------+
     | World ID v4    |  | Storacha/IPFS  |  | Base Sepolia   |
     | Sybil-Resistant|  | Filecoin       |  | Smart Contract |
     | Verification   |  | Permanent      |  | Attestation    |
     +--------+-------+  | Storage        |  | + Merkle Root  |
              |           +-------+--------+  | + State Machine|
              |                   |           +-------+--------+
              +-------------------+-------------------+
                                  |
                     +------------v-----------+
                     |   Evidence DAG         |
                     |   Multi-Witness        |
                     |   Corroboration        |
                     |   Credibility Scoring  |
                     +------------+-----------+
                                  |
                     +------------v-----------+
                     |  AI Cross-Reference    |
                     |  Pattern Detection     |
                     |  via OpenRouter        |
                     +------------------------+
```

## Cryptographic Primitives

### Incremental Merkle Tree
- Depth-20 SHA-256 tree supporting ~1M evidence items
- Each submission becomes a leaf; root hash stored on-chain
- O(log n) inclusion proofs: verify evidence exists without revealing the full set
- Same algorithm used by Tornado Cash and Semaphore for privacy-preserving set membership

### Evidence State Machine
```
SUBMITTED --> CORROBORATED --> VERIFIED --> SEALED
    |              |              |           |
    +--------------+--------------+-----------+---> DISPUTED
```
- **SUBMITTED**: Initial submission with World ID verification
- **CORROBORATED**: N independent witnesses confirm (configurable threshold, default 3)
- **VERIFIED**: Merkle proof + IPFS + on-chain all confirmed
- **SEALED**: Commitment opened, evidence permanently locked
- **DISPUTED**: Contradiction detected in evidence graph

Each transition is recorded on-chain as an auditable event.

### Multi-Witness Corroboration
- Independent witnesses corroborate evidence using World ID nullifiers
- Each corroboration includes a cryptographic signature: `SHA256(evidenceHash || nullifier || timestamp)`
- Duplicate World ID nullifiers are rejected (one corroboration per human per evidence)
- Auto-transitions to CORROBORATED state when threshold is reached

### Commitment Scheme
- Witnesses can submit "sealed" evidence using Pedersen-style commitments
- `commit(evidence, randomness)` produces a binding commitment without revealing content
- Evidence can be verified (commitment matches) without opening
- Open later when safe to reveal, with on-chain proof of original timestamp

### Evidence DAG
- Evidence items link to each other with typed relationships: corroborates, contradicts, extends, supplements, supersedes
- Directed acyclic graph with connected component detection (BFS)
- Credibility scoring (0-100) computed from: corroboration count, verification layers, graph connectivity, World ID verification

## Tech Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| Frontend | Next.js 16 + shadcn/ui | Evidence submission + verification dashboard |
| Identity | World ID v4 (IDKit) | Sybil-resistant witness verification |
| Storage | Storacha (IPFS + Filecoin) | Permanent tamper-proof evidence storage |
| Chain | Base Sepolia | On-chain attestation with state machine |
| AI | OpenRouter + AI SDK v6 | Evidence cross-referencing and pattern detection |
| Crypto | SHA-256, Merkle Tree, Commitments | Inclusion proofs, sealed evidence, integrity |

## Smart Contract

Deployed on **Base Sepolia**: [`0x362a50f9BA7db95B9d6915Ee5a8c95A09D886Bd3`](https://sepolia.basescan.org/address/0x362a50f9BA7db95B9d6915Ee5a8c95A09D886Bd3)

Features:
- Evidence attestation with Merkle leaf tracking
- On-chain state machine (SUBMITTED, CORROBORATED, VERIFIED, SEALED, DISPUTED)
- Multi-witness corroboration with threshold
- Evidence linking (DAG relationships on-chain)
- Commitment storage for sealed evidence
- Merkle root tracking for global tree state
- Full event log for chain of custody audit

## Pages

| Route | Description |
|-------|-------------|
| `/` | Dashboard with Merkle metrics, state distribution, evidence graph stats |
| `/submit` | Submit evidence with World ID, optional sealing, evidence linking |
| `/verify/[hash]` | Verify integrity: on-chain attestation, Merkle proof, corroboration, credibility score |
| `/analyze` | AI cross-reference analysis with pattern detection |

## API Routes

| Method | Route | Description |
|--------|-------|-------------|
| `POST` | `/api/evidence/submit` | Submit evidence (FormData with file/text, World ID proof) |
| `GET` | `/api/evidence/list` | List evidence with Merkle metrics and graph stats |
| `GET` | `/api/evidence/verify/[hash]` | Verify with on-chain check, Merkle proof, credibility score |
| `POST` | `/api/evidence/corroborate` | Multi-witness corroboration with World ID |
| `POST` | `/api/evidence/link` | Create typed evidence link in DAG |
| `POST` | `/api/worldid/verify` | Verify World ID proof server-side |
| `POST` | `/api/worldid/context` | Generate RP context for World ID v4 |
| `POST` | `/api/ai/analyze` | AI analysis via OpenRouter (patterns, credibility, cross-reference) |

## Setup

```bash
git clone <repo>
cd witnesschain
npm install
cp .env.example .env.local
# Fill in API keys (see below)
npm run dev
```

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `DEPLOYER_PRIVATE_KEY` | For on-chain | Private key for Base Sepolia transactions |
| `WITNESS_CHAIN_CONTRACT_ADDRESS` | For on-chain | Deployed contract address |
| `BASE_SEPOLIA_RPC_URL` | No | Defaults to `https://sepolia.base.org` |
| `NEXT_PUBLIC_WORLD_ID_APP_ID` | For World ID | World ID app_id from Developer Portal |
| `WORLD_ID_RP_ID` | For World ID | RP ID for v4 context signing |
| `WORLD_ID_RP_KEY` | For World ID | RP ECDSA key for context signing |
| `STORACHA_TOKEN` | For IPFS | Storacha API token for Filecoin uploads |
| `OPENROUTER_API_KEY` | For AI | OpenRouter API key for evidence analysis |

The app gracefully degrades when optional services aren't configured. Evidence submission works locally with hash + Merkle tree even without external services.

## Deploy Contract

```bash
# Requires DEPLOYER_PRIVATE_KEY in .env.local with Base Sepolia ETH
npx tsx scripts/deploy.ts
# Outputs contract address to deployment.json
```

## Demo Flow

1. **Witness submits evidence** with text/photo and World ID verification
2. Evidence is SHA-256 hashed, inserted into Merkle tree, uploaded to IPFS/Filecoin
3. On-chain attestation records hash, World ID nullifier, Merkle leaf, and timestamp
4. **Second witness corroborates**: independent World ID verification, threshold tracking
5. **Verifier checks integrity**: on-chain attestation confirmed, Merkle inclusion proof verified, credibility score computed from graph structure
6. **AI analysis**: cross-references evidence patterns, detects clusters, assesses credibility
7. **Dashboard** shows Merkle tree metrics, evidence state distribution, graph connectivity

## Prize Track Alignment

### PL Infrastructure and Digital Rights ($6K)
Tamper-proof evidence chain built on Filecoin/IPFS via Storacha. Merkle tree inclusion proofs provide O(log n) verification of evidence existence. Evidence state machine ensures proper chain of custody. Commitment scheme enables privacy-preserving documentation for at-risk witnesses.

### World Human-Centric / World Build 3 ($5K)
World ID used beyond basic "prove human": multi-witness corroboration requires independent World ID verifications, creating a Sybil-resistant attestation network. Nullifier-based deduplication ensures one corroboration per unique human per evidence item.

### Storacha ($500)
IPFS/Filecoin storage via Storacha for permanent, content-addressed evidence. Each upload is linked to its on-chain attestation via CID, creating a dual-layer integrity guarantee (content hash on-chain + CID on Filecoin).

## License

MIT

/**
 * Evidence Relationship DAG (Directed Acyclic Graph).
 *
 * Evidence items can reference other evidence cryptographically,
 * forming a graph of related incidents. This enables:
 * - Corroboration chains: "Video #1 supports Photo #3 which supports Testimony #5"
 * - Pattern detection: connected components reveal coordinated incidents
 * - Credibility scoring: more connected evidence = more credible
 *
 * Each edge is a cryptographic link: SHA256(sourceHash || targetHash || linkType)
 * This means the relationship itself is tamper-evident.
 */

async function sha256(data: string): Promise<string> {
  const encoder = new TextEncoder();
  const buffer = await crypto.subtle.digest('SHA-256', encoder.encode(data));
  const hashArray = Array.from(new Uint8Array(buffer));
  return '0x' + hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

export type LinkType =
  | 'corroborates'    // Source supports the claims in target
  | 'contradicts'     // Source contradicts target
  | 'extends'         // Source adds detail to target
  | 'same_incident'   // Same event, different perspective
  | 'follows'         // Temporal sequence: source happened after target
  | 'related';        // General relationship

export interface EvidenceLink {
  id: string;              // SHA256(sourceHash || targetHash || linkType)
  sourceHash: string;      // Evidence hash of the source
  targetHash: string;      // Evidence hash of the target
  linkType: LinkType;
  createdBy: string;       // World ID nullifier of the person creating the link
  timestamp: number;
  metadata?: string;       // Optional description of the relationship
}

export interface EvidenceGraph {
  links: EvidenceLink[];
  adjacencyList: Record<string, string[]>;  // hash -> [connected hashes]
}

/**
 * Create a cryptographic link between two evidence items.
 */
export async function createLink(
  sourceHash: string,
  targetHash: string,
  linkType: LinkType,
  createdBy: string,
  metadata?: string
): Promise<EvidenceLink> {
  const id = await sha256(sourceHash + targetHash + linkType);

  return {
    id,
    sourceHash,
    targetHash,
    linkType,
    createdBy,
    timestamp: Date.now(),
    metadata,
  };
}

/**
 * Build adjacency list from links for graph traversal.
 */
export function buildAdjacencyList(links: EvidenceLink[]): Record<string, string[]> {
  const adj: Record<string, string[]> = {};

  for (const link of links) {
    if (!adj[link.sourceHash]) adj[link.sourceHash] = [];
    if (!adj[link.targetHash]) adj[link.targetHash] = [];
    adj[link.sourceHash].push(link.targetHash);
    adj[link.targetHash].push(link.sourceHash);
  }

  return adj;
}

/**
 * Find connected components in the evidence graph.
 * Each component represents a cluster of related evidence.
 */
export function findConnectedComponents(graph: EvidenceGraph): string[][] {
  const visited = new Set<string>();
  const components: string[][] = [];

  function bfs(start: string): string[] {
    const component: string[] = [];
    const queue = [start];
    visited.add(start);

    while (queue.length > 0) {
      const current = queue.shift()!;
      component.push(current);

      for (const neighbor of (graph.adjacencyList[current] || [])) {
        if (!visited.has(neighbor)) {
          visited.add(neighbor);
          queue.push(neighbor);
        }
      }
    }

    return component;
  }

  for (const hash of Object.keys(graph.adjacencyList)) {
    if (!visited.has(hash)) {
      components.push(bfs(hash));
    }
  }

  return components;
}

/**
 * Calculate the credibility score for a piece of evidence based on graph structure.
 *
 * Factors:
 * - Number of corroborating links (positive)
 * - Number of contradicting links (negative)
 * - Size of connected component (larger = more investigated)
 * - Number of unique witnesses linking to this evidence
 */
export function calculateCredibilityScore(
  evidenceHash: string,
  graph: EvidenceGraph
): {
  score: number;          // 0-100
  corroborations: number;
  contradictions: number;
  connections: number;
  uniqueWitnesses: number;
  factors: string[];
} {
  const incomingLinks = graph.links.filter(l => l.targetHash === evidenceHash);
  const outgoingLinks = graph.links.filter(l => l.sourceHash === evidenceHash);
  const allLinks = [...incomingLinks, ...outgoingLinks];

  const corroborations = allLinks.filter(l => l.linkType === 'corroborates').length;
  const contradictions = allLinks.filter(l => l.linkType === 'contradicts').length;
  const connections = allLinks.length;
  const uniqueWitnesses = new Set(allLinks.map(l => l.createdBy)).size;

  const factors: string[] = [];
  let score = 50; // Base score

  // Corroborations boost score
  if (corroborations > 0) {
    score += Math.min(corroborations * 10, 30);
    factors.push(`+${Math.min(corroborations * 10, 30)} from ${corroborations} corroborations`);
  }

  // Contradictions reduce score
  if (contradictions > 0) {
    score -= Math.min(contradictions * 15, 30);
    factors.push(`-${Math.min(contradictions * 15, 30)} from ${contradictions} contradictions`);
  }

  // Multiple unique witnesses boost credibility
  if (uniqueWitnesses > 1) {
    score += Math.min(uniqueWitnesses * 5, 15);
    factors.push(`+${Math.min(uniqueWitnesses * 5, 15)} from ${uniqueWitnesses} independent witnesses`);
  }

  // Being part of a larger investigation is positive
  if (connections > 3) {
    score += 5;
    factors.push('+5 from extensive cross-referencing');
  }

  score = Math.max(0, Math.min(100, score));

  return { score, corroborations, contradictions, connections, uniqueWitnesses, factors };
}

/**
 * Get graph statistics for the dashboard.
 */
export function getGraphStats(graph: EvidenceGraph) {
  const components = findConnectedComponents(graph);
  const uniqueEvidence = new Set([
    ...graph.links.map(l => l.sourceHash),
    ...graph.links.map(l => l.targetHash),
  ]);

  return {
    totalLinks: graph.links.length,
    totalLinkedEvidence: uniqueEvidence.size,
    clusters: components.length,
    largestCluster: components.reduce((max, c) => Math.max(max, c.length), 0),
    linkTypeDistribution: {
      corroborates: graph.links.filter(l => l.linkType === 'corroborates').length,
      contradicts: graph.links.filter(l => l.linkType === 'contradicts').length,
      extends: graph.links.filter(l => l.linkType === 'extends').length,
      same_incident: graph.links.filter(l => l.linkType === 'same_incident').length,
      follows: graph.links.filter(l => l.linkType === 'follows').length,
      related: graph.links.filter(l => l.linkType === 'related').length,
    },
  };
}

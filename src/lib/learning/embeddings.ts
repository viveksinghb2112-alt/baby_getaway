import { tokenize } from "@/lib/learning/normalize";

const DIM = 128;

function hashToken(token: string): number {
  let h = 2166136261;
  for (let i = 0; i < token.length; i++) {
    h ^= token.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function embed(text: string): number[] {
  const vec = new Array(DIM).fill(0);
  const tokens = tokenize(text);
  if (tokens.length === 0) return vec;
  for (const token of tokens) {
    vec[hashToken(token) % DIM] += 1;
  }
  return l2normalize(vec);
}

export function l2normalize(vec: number[]): number[] {
  const mag = Math.sqrt(vec.reduce((s, v) => s + v * v, 0)) || 1;
  return vec.map((v) => v / mag);
}

export function cosine(a: number[], b: number[]): number {
  const n = Math.min(a.length, b.length);
  let dot = 0;
  for (let i = 0; i < n; i++) dot += a[i] * b[i];
  return dot;
}

export type Retrievable = {
  id: string;
  text: string;
  embedding: number[];
};

/**
 * Local hashed-token retrieval. Swap embed() for OpenAI embeddings
 * later without changing callers — vector DB can replace this scan.
 */
export function similar(query: string, items: Retrievable[], k = 5, minScore = 0.12) {
  const q = embed(query);
  return items
    .map((item) => ({ item, score: cosine(q, item.embedding) }))
    .filter((x) => x.score >= minScore)
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
}

export function parseEmbedding(json: string): number[] {
  try {
    const parsed = JSON.parse(json) as number[];
    return Array.isArray(parsed) ? parsed : embed("");
  } catch {
    return embed("");
  }
}

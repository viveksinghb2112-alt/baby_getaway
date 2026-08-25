const STOP = new Set([
  "the",
  "and",
  "for",
  "with",
  "from",
  "that",
  "this",
  "near",
  "into",
  "onto",
  "at",
  "of",
  "a",
  "an",
  "to",
  "in",
  "on",
  "or",
]);

export function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function tokenize(text: string): string[] {
  return normalizeText(text)
    .split(" ")
    .filter((w) => w.length > 2 && !STOP.has(w));
}

export function patternKey(input: {
  category: string;
  originalSeverity: string;
  correctedSeverity: string;
  correctedObservation: string;
}): string {
  const tokens = tokenize(input.correctedObservation).sort().slice(0, 8).join("_");
  return `${normalizeText(input.category)}|${input.originalSeverity}->${input.correctedSeverity}|${tokens}`;
}

export function describePattern(input: {
  category: string;
  originalObservation: string;
  correctedObservation: string;
  originalSeverity: string;
  correctedSeverity: string;
}): string {
  if (input.originalSeverity !== input.correctedSeverity) {
    return `AI frequently classifies this ${input.category.toLowerCase()} observation as ${input.originalSeverity}, but auditors classify it as ${input.correctedSeverity}.`;
  }
  return `AI repeatedly describes this ${input.category.toLowerCase()} condition incorrectly and auditors correct the observation wording.`;
}

export function suggestedLearning(input: {
  correctedObservation: string;
  correctedSeverity: string;
  correctedRecommendation: string;
}): string {
  return `Prefer observation "${input.correctedObservation}" at severity ${input.correctedSeverity}. Recommendation: ${input.correctedRecommendation}`;
}

/**
 * Confidence requires repeated confirmation.
 * One unverified correction cannot dominate the knowledge layer.
 */
export function computeConfidence(occurrences: number, confirmedCorrections: number): number {
  if (occurrences <= 0) return 0;
  const agreement = confirmedCorrections / occurrences;
  const sampleFactor = Math.min(1, confirmedCorrections / 5);
  return Math.round(agreement * sampleFactor * 100) / 100;
}

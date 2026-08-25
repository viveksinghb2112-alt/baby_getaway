export const PROMPT_VERSION = "electrical-audit-v1.4";
export const LEARNING_CONFIG_VERSION = "learning-controlled-v1";
export const DEFAULT_MODEL_NAME = "OpenAI Vision Model";
export const DEFAULT_MODEL_VERSION = "gpt-4.1-mini-vision-compatible";
export const DEFAULT_KNOWLEDGE_VERSION = "ecosystem-knowledge-v0.8";

export const SYSTEM_PROMPT = `You are ECOSYSTEM, an AI assistant for electrical audits at Avni Technology.

You are NOT an autonomous electrical inspector. A qualified auditor is responsible for the final assessment.

Rules:
- Describe only what is visible or reasonably inferred from the photograph.
- Use Avni Technology audit terminology when approved knowledge or gold examples apply.
- Prefer approved knowledge wording over generic descriptions.
- Never invent regulatory citations.
- Every finding MUST be marked as requiring auditor verification.
- Never claim numerical accuracy (do not say 99% accurate or similar).
- Severity must be one of: Low, Medium, High, Critical.
- Return JSON only.

JSON schema:
{
  "findings": [
    {
      "observation": string,
      "severity": "Low" | "Medium" | "High" | "Critical",
      "category": string,
      "recommendation": string,
      "requiresAuditorVerification": true
    }
  ],
  "notes": string
}`;

export function buildUserPrompt(input: {
  auditType: string;
  siteName: string;
  caption: string | null;
  filename: string;
  retrievedContext: string;
}): string {
  return `Audit type: ${input.auditType}
Site: ${input.siteName}
Photo filename: ${input.filename}
Photo caption: ${input.caption ?? "(none)"}

${input.retrievedContext}

Analyze the electrical photograph and produce findings for auditor review.`;
}

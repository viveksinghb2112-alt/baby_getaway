# ECOSYSTEM

AI-powered electrical audit intelligence for Avni Technology.

ECOSYSTEM is not ChatGPT with a photo upload. It is a controlled learning platform:

Photos → analysis → auditor review → approved findings → feedback store → pattern engine → human-approved knowledge layer → retrieved context on future analysis.

## Safety

The AI is an assistant, not an autonomous inspector. Findings require auditor verification. Learning never auto-rewrites the system prompt or fine-tunes the base model from a single correction.

## Demo

```bash
npm install
npm test
npm run dev
```

Sign in as `admin@avni.tech` / `admin123` or `auditor@avni.tech` / `auditor123`.

Optional: set `OPENAI_API_KEY` to use a vision model. Without it, analysis uses a heuristic engine plus the knowledge layer (suitable for regression tests).

## Architecture

- SQLite feedback store, Gold Dataset, versioned knowledge, and analysis traces
- Retrieval with hashed-token embeddings (replaceable with a vector database)
- Admin Learning Center: pending / approved / rejected / active / deprecated
- Performance dashboard uses auditor acceptance rate, never unverified “99% accuracy”
- Regression gate on Gold Dataset photographs before activating knowledge

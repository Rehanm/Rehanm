# Aegis | Operations and governance

[Open the interactive case](https://rehanm.github.io/Rehanm/aegis/)

A fictional checkout incident connects service reliability to change review. Investigate why requests failed, estimate the impact, identify missing evidence and plan recovery. Select a source ID to inspect the supporting record. Export a Markdown case brief for handover.

## Try a five-minute investigation

1. Ask “Why did checkout fail?” Compare the deployment time with connection pool saturation.
2. Select **Business impact**. Calculate the largest number of failures allowed in 1,200 attempts. Select **Compare M3 and P6** to check your answer. What information would you need to estimate lost sales?
3. Select **Audit evidence**. Decide whether a missing record proves a reviewer was absent.
4. Select **Recovery plan** and export the brief. The brief contains the fixed case analysis and records. It omits chat messages and AI drafts.

## How it works

The Pages demo runs in the browser. Enter one record ID such as **M3**, **Explain C4** or **What does P6 mean?** to see the original record and a short interpretation. These lookups always use fixed text in the browser, even with local AI enabled. The fixed comparison **M3 vs P6** checks the observed rate against the availability rule in either order. This is the only supported pair and stays in the browser. Longer questions use keyword matching.

A keyword router selects one of five analyses and a subset of six fictional records. Ask one topic at a time. The router uses the first matching topic and can misinterpret questions. Each question stands alone. Refreshing clears the conversation.

The optional Node server adds a local model. With the checkbox enabled, supported topic questions go to the local API. It sends the current question, selected evidence and analyst guidance to Ollama. If inference fails, the browser falls back to the fixed analysis. Source buttons identify the supplied context. They cannot validate generated claims.

## Local setup

Use Node.js 22 or newer. There are no npm dependencies.

```sh
git clone https://github.com/Rehanm/Rehanm.git
cd Rehanm
npm test
npm run aegis
```

Open [localhost on port 8787](http://localhost:8787/). For optional AI drafts, start Ollama locally and run `ollama pull qwen2.5:1.5b` in another terminal. This downloads model weights. Enable **Use local Ollama** and ask a supported question. A generated reply is marked **AI draft**. Set the MODEL environment variable before starting Node to select another installed local model.

### Docker Desktop alternative

From the repository root, run `docker compose -f compose.aegis.yaml up` instead of starting Node directly. The app binds to localhost on port 8787. Model access requires a host Ollama service reachable from the container via host.docker.internal. If unavailable, use native Node or the built-in answers. Stop with `docker compose -f compose.aegis.yaml down`.

## Scope and tests

- [Case engine](case.js) defines evidence, topic matching and report generation.
- [Local server](../../aegis.cjs) serves the interface and handles model requests.
- [Tests](../../tests/aegis.test.cjs) exercise routing, references, rejected input, origin checks and simulated model responses.
- This is a single-user learning prototype. It has no authentication, persistent audit log, document ingestion or production integrations. Keep it local and use fictional questions only. The training rules are illustrative and carry no compliance certification.

## Browser acceptance checklist

| Action | Expected result |
| --- | --- |
| Open the public page | The synthetic case starts with an incident brief and six records. The local model option is absent. |
| Select Audit evidence, then C4 | The change record receives focus. The answer leaves approval status unverified. |
| Ask about the weather | The assistant explains its scope without inventing a source. |
| Export the case brief | INC-042.md includes the six records and excludes the chat. |
| Reset chat | Only the **Fixed demo** brief remains. The status reflects the current model setting. |
| Enable local AI without a running model and ask about risk | The page reports the fallback and labels the answer **Fixed demo**. |

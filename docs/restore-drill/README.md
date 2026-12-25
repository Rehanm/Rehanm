# Restore Drill

**A five-minute disaster recovery exercise for on-call engineers.** A checkout service goes down at 09:00 UTC. Three isolated restores finish successfully. Your job is to decide which copy can serve customers and explain why.

[Launch the live drill](https://rehanm.github.io/Rehanm/restore-drill/) · [Download the standalone lab](https://raw.githubusercontent.com/Rehanm/Rehanm/main/docs/restore-drill/index.html) · [Review the tests](../../tests/restore.test.cjs)

## Quick start

For offline use, save the standalone file as `index.html` and open it in a browser. If the link displays source, use **Ctrl+S**. Alternatively, clone the portfolio and serve the lab locally with Python 3.

```sh
git clone https://github.com/Rehanm/Rehanm.git
cd Rehanm
python -m http.server 8000 --bind 127.0.0.1 --directory docs
```

Open [Restore Drill on localhost](http://127.0.0.1:8000/restore-drill/). No packages, cloud account or credentials are required.

1. Compare each observed value with its target.
2. Choose **Hold traffic** or **Reopen traffic**. Your first call counts.
3. Select the next candidate. Review all three and export the Markdown report.
4. Restart to try again. Refreshing clears your answers.

## Decision rules

| Evidence | Acceptance condition | What it tells you |
| --- | --- | --- |
| Accounts and roles | 24 accounts and 6 roles | Whether the inventory matches the baseline |
| Test sign-in | Pass | Whether a sample user can authenticate |
| Recovery point objective (RPO) | Data gap at most 5 minutes | How much recent activity could be lost |
| Recovery time objective (RTO) | Ready within 15 minutes | How long the service can remain unavailable |

The exercise requires all five checks to pass. Missing measurements block approval. Each restore starts at 09:00 and runs independently. Simulated readiness includes validation time.

**Where the model stops.** Matching counts cannot prove that permissions or records are correct. A real team should reconcile transactions, verify role assignments, test critical workflows and plan rollback. A missed RTO calls for escalation and a recovery decision based on current risk. It does not automatically justify extending an outage.

## Engineering notes

The HTML file bundles the fixtures, decision rules and interface for offline use. The scorecard and report use the same decision function. The lab never connects to a database or changes traffic.

Run from the repository root with Node.js 22 or newer.

```sh
node --test tests/restore.test.cjs
```

The tests execute the embedded decision engine directly. They cover the three outcomes, exact limits, individual failures, missing values and partial reports.

**Practice extension:** Change the replay recovery time to 16 minutes. Predict the outcome, run the tests and explain why the scenario expectation changes even though the data is fresh.

## Publish with GitHub Pages

In repository **Settings → Pages**, select **Deploy from a branch**, choose **main** and **/docs**, then save. The site entry page links to the lab. Keep future public exercises in separate directories under `docs` and add them to the index.

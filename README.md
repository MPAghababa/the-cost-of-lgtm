# The Cost of LGTM

**Six AI-generated Python pull requests. All checks pass. Which ones would you ship?**

[Play the review challenge](https://mpaghababa.github.io/the-cost-of-lgtm/)

[![The Cost of LGTM — a pricing model claims an 18% lift. Would you approve it?](preview.png)](https://mpaghababa.github.io/the-cost-of-lgtm/)

A pricing team wants to send a new model to a million visitors. Its report shows an 18% increase in revenue per visitor. The pull request is seven lines long. You have the data contract, three passing checks, and the final say.

This project explores how a small statistical mistake can survive a code review and change a business decision. **LGTM** means *looks good to me*.

## Take the reviewer’s seat

1. Read the business goal and the data notes. Expand **3 checks passed** to see what was tested.
2. Approve the calculation or request changes. Select a line to identify the issue. Select it again or choose **Clear** to remove the flag.
3. Inspect the original and corrected code. Change a business assumption and see how the outcome moves.
4. Review your scorecard. Click any decision to revisit the reasoning.

Topics include pricing, time-series forecasting, causal inference, unit economics, recommendation systems and experimentation. Some code is safe to approve. Decisions and exact-line findings are scored separately.

## Run locally

Download the repository, extract it and open **index.html** in a browser. Keep the source files together. No build, server, account, API key or external dataset is needed to play.

The app makes no outbound API calls. It holds decisions in memory until you refresh. The copy button copies a score summary and, on HTTPS, the page address without the query string.

## What the numbers mean

All inputs are synthetic. Each Python function runs against a deterministic fixture and has three deliberately limited checks. A separate test suite verifies the underlying estimates and the corrections. The browser displays those saved computations and uses JavaScript for live sensitivity analysis.

- **Correct decisions** count approvals of valid estimates and rejections of flawed ones.
- **Exact lines** count correctly flagged defects. Rejecting a case without a flag can earn the decision point.
- **Total cost** adds simulated downside from approving a faulty change and opportunity cost from blocking a valid one.
- **Losses avoided** and **gains unlocked** are separate. Moving a slider changes the scenario, never the original decision.

The dollar score combines different business measures for teaching purposes. Revenue, margin, error penalties and proxy values are not interchangeable accounting measures. The examples isolate a single review issue per flawed case. Data quality, uncertainty and external validity would require additional work before a real launch. The answers ship with the static app, so this is an open learning exercise.

## Reproduce the analysis

Optional developer steps, tested on Python 3.12 and Node.js 24. In a fresh virtual environment run

```sh
python -m pip install -r requirements.txt
python -m unittest -v
node --test engine.test.js
```

Edit the Python functions, fixtures and reference patches in [cases.py](cases.py). Run `python cases.py` to regenerate [cases.js](cases.js). Update the wording and economic assumptions in [engine.js](engine.js) if the estimates change. Then run both test suites. The Python tests detect stale generated data. The JavaScript suite checks all 64 verdict paths and the slider endpoints.

| Component | Responsibility |
| --- | --- |
| [cases.py](cases.py) | Generates deterministic datasets, executes the original and corrected functions, and exports verified results. |
| [engine.js](engine.js) | Describes each review, models costs and computes scores. |
| [app.js](app.js) | Handles line selection, review decisions, comparisons, sensitivity charts, replay and result copying. |
| [index.html](index.html) and [styles.css](styles.css) | Provide the page structure and responsive styling. |

<details>
<summary>Reviewer notes and business assumptions (spoilers)</summary>

| Case | Decision test | Illustrative economics |
| --- | --- | --- |
| Pricing | Include all assigned visitors in the denominator. | 1M visitors at $10 vs. $8.85 per visitor. |
| Forecasting | Shift input before smoothing. Score equals 1 minus weighted absolute percentage error. | 2M units at $4 per unit of absolute error versus an incumbent with 10% error. The sensitivity curve uses steady-state error on an alternating 89/111 series. |
| Email | Estimate the total randomized effect without conditioning on engagement recorded after assignment. | 1M recipients at $30 contribution per purchase. The slider varies the assumed mix while holding conditional rates fixed. |
| Express delivery | Deduct subsidies, aggregate repeated orders by user and keep zero-order visitors. | 1M assignments and $0.16 incremental contribution per visitor. |
| Recommendations | Cut off all future events before fitting the popularity ranking for each user. | 500K predictions with $5 of assigned value per hit. This is a proxy for teaching. |
| Experimentation | Control the familywise error rate across 20 independent, one-sided tests on separate daily batches. | The scenario stipulates zero underlying lift and $250K unrecovered spend if approved. The curve shows expected cost under the null using 1 − 0.95ⁿ. Repeated looks at cumulative samples require a different calculation. |

</details>

## Hosting

Publish the repository root from the `main` branch on GitHub Pages. If you fork or rename the repository, change the live demo links here and the social preview URL in `index.html`.

**MP Aghababa, PhD** · [GitHub](https://github.com/MPAghababa)

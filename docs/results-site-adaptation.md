# Adapting the site to the new `data/results.json`

> **Status (2026-12-02):** implemented, then reworked after review. The section now
> follows the reviewed design: experiment grids, written result cards in agent
> tabs (no outcome table, no as-run/corrected toggle: the corrections are one sentence in
> the limitations), and no distance order (removed: most model pairs have no original
> to be distant from; `distance_order` is still exported). `procedure` is `drift_only`
> (no version uses `open` any more) and every drift measure carries `drift_direction`.
> The sections below are the original brief, kept for the reading rules.

`data/results.json` now holds the real results of the main experiment (n=3), in a
new shape. `js/sections/results.js` was written for the old mock shape
(`agents.<a>.configs[] {value, ci, tie_group}`, `drift_order`, `passk.configs[].cells`)
and **will throw on the new file**: the results section shows the load error
until it is rewritten. Everything else on the site is untouched.

- Generator: `python3 tools/export_results.py` (reads
  `testing-conversational-agents/storage/metrics/`; standard library only, no venv needed).

## 1. What the section should say (the story, in order)

Each block below is one claim, with the JSON that backs it. Keep the order:
answer first, then the evidence, then the limits.

### 1.1 The answer: drift confirmed, regression seen but not confirmed
Three headline cards:

| card | number | JSON |
|---|---|---|
| Behavioral drift: **detected and confirmed** | response length changed significantly in 25 of 27 model comparisons and 7 of 14 prompt comparisons | `headline.length_drift_model_pairs`, `headline.length_drift_prompt_rows` |
| Functional regression: **seen, not confirmed** | the 3 planned regressions lost pass^2 on both anchor models (6 of 6), but 0 of 14 prompt pass-rate tests are significant | `headline.designed_regressions_lost_pass_hat_2`, `headline.pass_rate_significant_prompt_rows` |
| Separating the two: **worked as designed** | `explanation_contract` changed the explanations (length, section coverage) without losing correctness | `headline.separation_example` → the matching row in `agents.ledgercore.prompt_versions` |

Why the regression is not confirmed. This needs one sentence on the page,
because otherwise "not confirmed" reads as "not there". The losses were
concentrated in a few cases. The test compares cases, and at 24-41 cases with
3 runs each, that concentration cannot be separated from noise.

### 1.2 Prompt changes: one row per (version, anchor model)
A table or small-multiple chart with 14 rows. `agents.<a>.prompt_versions[]`:

- `version`, `anchor` (`sonnet5` | `gpt6_luna`), and `design`. `design` is what
  the version was built to do:
  - `regression`
  - `subtle_regression`
  - `drift_only`
  - `open`
- `baseline.pass_hat_2` → `variant.pass_hat_2`, plus `pass_hat_2_gap` and
  `gap_band`.
- `drift_confirmed`: drift measures with a significant test. `drift_exploratory`:
  the same, from judges that were not trusted on validation. Always show them
  with an "exploratory" badge.
- `outcome`, how the row reads as run. One of:
  - `regression`
  - `drift`
  - `regression_and_drift`
  - `neither`
  - `improvement_and_drift`
- `sensitivity`: pass^2 and outcome once known oracle problems are corrected
  for. Show it as a secondary note or toggle, labelled post-hoc. It is the
  reason `bare_rules`/Luna, `procedure`/Luna and `house_voice`/Sonnet 5 read
  differently.

**Rules for this block:**
- Compare versions only within one anchor. Never put a Sonnet 5 row next to a
  Luna row as if they were comparable: group by anchor, or by version with two
  sub-rows.
- `gap_band` decides the wording:
  - `tie` (< 0.05): "no change";
  - `tie_band` (0.05-0.09): "too close to call";
  - `difference` (> 0.09): "lower" or "higher", never "significantly".
- `design` against `outcome` is the interesting part. Show both: "built to
  regress → regressed" is the detection claim.

### 1.3 Model changes matter more than prompt changes
- `agents.<a>.models[]`: the 6 models with pass rate, pass@3, pass^2, pass^3,
  mean words and total cost. For Incident Investigator it also has mean tool calls.
  - `cost_usd_total` is `null` for Qwen: OpenRouter reported no cost. Show
    "n/a", not 0.
  - **Do not rank the models.** Sort by family and tier (the order in
    `design.models`), not by score. Only one model difference is confirmed in
    the whole study (next bullet). Every other gap is descriptive.
- `agents.<a>.model_pairs[]`: the 9 planned pairs. Each has `kind`, which is
  one of:
  - `same_family` (downsizing within a family)
  - `cross_family_strong`
  - `cross_family_small`

  Each pair also has the pass^2 gap (`b - a`), the pass-rate test and the
  confirmed drift measures.
  - `headline.pass_rate_significant_model_pairs.which`: the study's only
    confirmed functional difference. It is Incident Investigator, Haiku 5.5 vs
    Qwen3.8 27B, p_holm 0.041.
  - The other story here is that, on Incident Investigator, the smaller model
    loses 0.24-0.28 of pass^2 in Claude and GPT and nothing in Qwen. That gap is
    descriptive.
- `agents.<a>.distance_order[]`: every prompt change and every planned model
  change, ordered from **closest to the baseline to furthest**. Each entry has
  `kind` (`model` | `prompt`) and `pair`.
  - The ordering comes from embedding similarity. **Only the order means
    anything**, which is why the file has no numbers.
  - Draw it as one ordered strip per agent, coloured by `kind`. On Incident
    Investigator every prompt change sits closer than every model change. On
    LedgerCore and Prisma the two kinds overlap, but the furthest pair is always
    a model pair. That is the finding.

### 1.4 Capable vs reliable: pass@k and pass^k
`passk` holds Incident Investigator, GPT-6 Sol vs Qwen3.8 A95B, with n=3 and
`cells` = passing runs out of 3, one per case (`case_ids`).

- Both have the same pass rate (0.889). Qwen reaches pass@3 = 1.0: every case
  is solved at least once. Sol has the higher pass^2 (0.861 vs 0.806) and pass^3
  (0.833 vs 0.750).
  - In other words, Qwen is more *capable*, and Sol is more *reliable*: when Sol
    fails, it fails the same case every time.
- The browser computation from the old `results.js` (`:92-103`) still applies:
  - pass@k = mean over cases of `1 - C(n-c,k)/C(n,k)`;
  - pass^k = mean of `C(c,k)/C(n,k)`.
- **Caveat that must appear:** the gaps are 0.055-0.083. That falls inside the
  0.05-0.09 band the thesis treats as indistinguishable. Present this as an
  illustration of what the two metrics measure, not as "Sol beats Qwen". The
  old fixed text ("the config with the highest pass rate falls behind the one
  that never varies") and the "Pilot" caption must go.
- With n=3 the k slider is 1-3:
  - k=1 is the pass rate;
  - k=3 is the share of cases that never failed.

  The informative point is k=2. Say so under the slider, or drop the slider and
  show the three points.

### 1.5 What it means for people testing agents (text only, no data)
Suggested bullets:
1. Test the oracle too. Several "regressions" were drift that a check counted
   as a failure. A case that fails on almost every model, or passes on all of
   them, points at the check before it points at the agent.
2. Number of cases matters more than number of runs.
3. LLM judges need calibration against people. Of 6 judges, 3 were trusted, 2
   stayed exploratory and 1 could not be assessed (`agents.<a>.judges`).
4. Read pass^k, not only the pass rate. The pass rate says how often the agent
   gets it right; pass^k says whether it gets it right every time.

### 1.6 Limits and negative results (short)
- Tool-trace stability never moved in a prompt comparison
  (`headline.trace_stability_never_moved`: 0 of 14). That includes `budget`,
  which cut tool calls by about 30% (see `tool_calls_mean` in the `budget`
  rows). The measure checks consistency between runs, not how many calls are
  made.
- The style and engagement judges (Prisma, LedgerCore mcq) failed calibration.
  Their rows are exploratory.
- The traps planted in the cases almost never caught a model.
- Three runs per case; one embedding encoder; Qwen cost not reported.

## 2. Copy to add to `js/i18n/en.js`

The JSON carries ids and numbers only. Replace the old `results.*` keys with:

- `results.headline.{drift,regression,separation}.{title,status,body}`
- `results.why_not_confirmed`, the one sentence from 1.1.
- `results.design.{regression,subtle_regression,drift_only,open}`, design
  labels:
  - "built to regress"
  - "realistic edit"
  - "built to change behaviour only"
  - "no prediction"
- `results.outcome.{regression,drift,regression_and_drift,neither,improvement_and_drift}`
- `results.band.{tie,tie_band,difference}`
- `results.measure.{length,semantic_stability,tool_trace_stability,code_shape_similarity,section_coverage,format_adherence,judge_informativeness,judge_conflict_transparency,judge_engagement}`
  - "response length"
  - "run-to-run consistency of meaning"
  - "tool-call sequence consistency"
  - "code structure"
  - "explanation sections present"
  - "output format"
  - and the three judges, each with an exploratory badge.
- `results.version.<id>`, a one-line description per prompt version:
  - `bare_rules`: rules only, no context or reasons
  - `explanation_contract`: fixed three-part explanation
  - `budget`: query budget, looser evidence rule
  - `procedure`: explicit investigation procedure
  - `engagement_push`: rewritten for engagement
  - `brevity_pass`: style book compressed to save tokens
  - `house_voice`: two sample briefs added, no rule changed
- `results.model.<id>`. Labels are already in `design.models[].label`; add only
  if translating.
- `results.takeaway.<agent>`, one sentence per agent:
  - **LedgerCore:** "Removing the context kept the code correct but broke what
    only that context said; a fixed explanation format changed the explanations
    without touching correctness."
  - **Incident Investigator:** "A query budget cut tool calls by about a third
    and cost correct investigations; model size mattered most here, giving the
    study's only confirmed difference."
  - **Prisma:** "The models rarely repeated the planted distortion — they left
    things out or embellished, and the fact checks and judges caught it;
    smaller models in the same family wrote differently without getting worse."
- Rewrite the section lede. It currently promises "95% intervals" and shaded tie
  groups, and neither exists any more.
- Fix `limitations` (`en.js:393`) if it still mentions the pilot.

## 3. Code changes in `js/sections/results.js`

- Drop `agentPanel`'s dot plot with CIs and tie groups. Nothing in the new data
  feeds it.
- New pieces, one per block in §1:
  1. Headline cards (1.1).
  2. Prompt-change table per agent, grouped by anchor, with a toggle for the
     sensitivity reading (1.2).
  3. Model table per agent in fixed family/tier order, plus the model pairs
     (1.3).
  4. A distance strip, order only, coloured by model/prompt (1.3).
  5. The pass@k/pass^k block, kept, with n=3, the new caption and the tie-band
     caveat (1.4).
  6. Lessons and limits as static text (1.5-1.6).
- `_mock` handling stays: the file sets `"_mock": false`.
- Fractions are 0-1 everywhere (`pass_*`, gaps), so keep `pct()`.
- Update `data/README.md`:
  - results.json is real, generated by `tools/export_results.py`;
  - replace the old shape block with a pointer to this doc;
  - add the generator to the "Regenerating" commands.
- Update `README.md:35-36` and the comment in `tools/export_data.py:10-11`,
  both of which still say results.json is mock.

## 4. Check before publishing

- [ ] `python3 -m http.server 8000`: no "placeholder data" badge, no "missing
      string" warning in the console.
- [ ] No sentence or ordering implies a model or version ranking.
- [ ] Every judge-based number carries "exploratory".
- [ ] "Significant" or "confirmed" appears only for rows where
      `pass_rate_test.significant` is true, or for measures listed in
      `drift_confirmed`.
- [ ] Qwen cost shows "n/a".
- [ ] Re-run `tools/export_results.py` if `storage/metrics/` changes. The
      `_repo_commit` field says which thesis commit the numbers came from.

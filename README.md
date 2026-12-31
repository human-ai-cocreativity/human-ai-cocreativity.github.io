# AI and creativity

[Open the living network meta-analysis](https://human-ai-cocreativity.github.io/)

The 31 December 2026 update covers 181 papers, 178 clusters of related evidence and 222 comparison sets. The three conditions are human alone, AI alone and human–AI collaboration. This research update has not been peer reviewed.

## Reading the results

The network uses all 849 observed comparisons. Each of the 27 complete three-arm outcomes contributes three contrasts with a common pooled SD and Hedges correction. Two of those contrasts are nonredundant. The fit uses 822 nonredundant contrasts, with the covariance of shared arms and related outcomes retained. Estimation uses REML and cluster-robust CR2 inference. The full covariance representation was checked against the fitted model. Direct results use pairwise standardization. Counts next to estimates describe direct evidence. Some papers contribute to multiple comparisons.

On average, human–AI collaboration outperformed humans alone. Both the direct and network intervals comparing collaboration with AI alone include zero. Effect sizes vary substantially across tasks. The separate sensitivity view adds 15 borderline outcomes for a total of 183 papers, 864 comparisons and 837 nonredundant contrasts.

The main dashboard focuses on two models (full network and multilevel direct comparisons) and 12 theory-guided, exploratory moderators of human–AI versus human performance. It displays unadjusted p values. The moderator tests use multilevel CR2 inference regardless of the pooled model selection. Level-specific p values compare each estimate with zero.

Eleven of the displayed moderators come from the original set of 49 tests. The [supplementary dashboard](https://human-ai-cocreativity.github.io/supplement.html#moderator) provides all 49 nominal and Benjamini–Hochberg adjusted test probabilities. None met the 5% false discovery rate threshold. The [task context contrast](https://human-ai-cocreativity.github.io/?factor=task_context#moderator) was tested separately and does not belong to that correction family. Its [source statistics](task_context.json) are the three primary rows of the locked task context analysis. Applied tasks include coursework, design briefs and workplace tasks. Some papers contribute to both levels.

The supplement retains the [183-paper sensitivity analysis](https://human-ai-cocreativity.github.io/supplement.html?snapshot=boundary), all five models, historical snapshots and downloads. All historical snapshots retain their original data and analysis conventions.

## Data and scope

[Snapshot data](data.json) uses version `nhb181-strict-20261231-audit43-rc1`. Select `variants.main` or `variants.boundary` before joining tables. Within each view, `pool` links to references by paper ID and annotations by effect ID. Network and direct sampling variances are distinct. The rows of `sampling_covariance` contain two effect IDs and the value of a nonzero upper-triangle entry, including diagonal variances. Mirror off-diagonal entries and fill omitted entries with zero.

## 31 December 2026 correction

The two corrected papers contribute 43 AI–human comparisons. Counts of papers and comparisons are unchanged. The updated data cover both the main and sensitivity views, including the full covariance, network estimates, ranking and alternative direct models.

* [Liu et al., v3](https://arxiv.org/abs/2603.19087v3) contributed 42 contrasts. We replaced questionnaire column indices with the [actual ratings](https://osf.io/xp4ed/) in `response_str`. We average ratings for each idea and account for the number of human creators and distinct AI prompts when calculating precision. Both sets of ideas were rephrased by the same model after generation.
* [Stevenson et al., v1](https://arxiv.org/abs/2206.08932v1) contributed one tin-can flexibility contrast. The [authors’ analysis](https://github.com/cstevenson-uva/creAI-gpt3/blob/67dd48660051d33c5abc2c7257717804367b3c42/aut_pilot_ICCC22/compare_human_gpt3_flexibility.R) identifies 39 people and 48 GPT-3 lists for this outcome.

Arm means, pooled standard deviations and correction factors reproduce 765 standardized differences. The remaining 84 have documented extraction or conversion methods. The [earlier analysis](https://github.com/human-ai-cocreativity/human-ai-cocreativity.github.io/tree/93a9548b84563f0a1aaf1d9da818f11414b44436) remains available.

## Estimated human creators

Approximately 35,200 human creators, including reference samples and work-based estimates, are represented in the main analysis. This estimate covers all 181 papers. We counted people who created work alone or with AI, removed known overlaps and used study designs or authorship credits to estimate missing counts. The total includes 10,033 human reference records from the Divergent Association Task, about 1,000 historical applicants and 1,661 distinct platform accounts. For 775 works in three papers with no linked authors, we assumed one creator per distinct work. Some people may have contributed more than once, and some works may have multiple authors. The estimate does not affect effect sizes or statistical weights.

The count is a descriptive estimate. Both the unique human count and the independent experiment count remain unknown. The estimate applies only to the 181-paper analysis.

Publication years and AI generators describe the selected papers. Unverified model identities are shown separately. The forest and funnel comparison selectors work independently. The funnel uses the direct estimate as its centre.

The [v36 archive](v36/), [v35 archive](previous/) and [earlier snapshots](archive/) retain their own data and analysis conventions.

## Verify a clean checkout

```sh
python3 -B tools/build.py --out _site
node --check _site/app.js
node --check _site/v36/app.js
node --check _site/previous/app.js
node --check _site/archive/app.js
python3 -m http.server --directory _site 8080 --bind 127.0.0.1
```

Open http://127.0.0.1:8080/ in a browser. The build checks the allowed files, asset hashes, report and contrast counts, network estimates, rankings, direct models and moderator coverage. Only the eighteen static assets under `_site` are served.

Pushes and monthly checks validate the frozen data. They do not run literature searches or publish changes. To publish a reviewed commit, run the Pages workflow manually on main with its full commit SHA in `approved_sha`.

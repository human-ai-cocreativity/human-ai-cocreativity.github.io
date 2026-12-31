# AI and creativity

[Open the living network meta-analysis](https://human-ai-cocreativity.github.io/)

The 31 December 2026 update covers 181 papers, 178 clusters of related evidence and 222 comparison sets. The three conditions are human alone, AI alone and human–AI collaboration. This research update has not been peer reviewed.

## Reading the results

The network uses all 849 observed comparisons. Each of the 27 complete three-arm outcomes contributes three contrasts with a common pooled SD and Hedges correction. Two of those contrasts are nonredundant. The fit uses 822 nonredundant contrasts, with the covariance of shared arms and related outcomes retained. Estimation uses REML and cluster-robust CR2 inference. The full covariance representation was checked against the fitted model. Direct results use pairwise standardization. Counts next to estimates describe direct evidence. Some papers contribute to multiple comparisons.

On average, human–AI collaboration outperformed humans alone. Both the direct and network intervals comparing collaboration with AI alone include zero. Effect sizes vary substantially across tasks. The separate sensitivity view adds 15 borderline outcomes for a total of 183 papers, 864 comparisons and 837 nonredundant contrasts.

The main dashboard focuses on two models (full network and multilevel direct comparisons) and 12 theory-guided, exploratory moderators of human–AI versus human performance. It displays unadjusted p values. The moderator tests use multilevel CR2 inference regardless of the pooled model selection. Level-specific p values compare each estimate with zero.

Eleven of the displayed moderators come from the original set of 49 tests. The [supplementary dashboard](https://human-ai-cocreativity.github.io/supplement.html#moderator) provides all 49 nominal and Benjamini–Hochberg adjusted test probabilities. None met the 5% false discovery rate threshold. The [task context contrast](https://human-ai-cocreativity.github.io/?factor=task_context#moderator) was tested separately and does not belong to that correction family. Its [source statistics](task_context.json) are the three primary rows of the locked task context analysis. Applied tasks include coursework, design briefs and workplace tasks. Some papers contribute to both levels.

The supplement retains the [183-paper sensitivity analysis](https://human-ai-cocreativity.github.io/supplement.html?snapshot=boundary), all five models, historical snapshots and downloads. The complete analysis data and all archived data files are unchanged.

## Data and scope

[Snapshot data](data.json) uses version `nhb181-strict-20261231-v1`. Select `variants.main` or `variants.boundary` before joining tables. Within each view, `pool` links to references by paper ID and annotations by effect ID. Network and direct sampling variances are distinct. The rows of `sampling_covariance` contain two effect IDs and the value of a nonzero upper-triangle entry, including diagonal variances. Mirror off-diagonal entries and fill omitted entries with zero.

The creator sample sizes and task units differ across studies. An unduplicated participant count and an independent experiment count are unavailable. For 764 comparisons the reported arm statistics allow reconstruction of the standardized difference. The other 85 comparisons use documented extractions or conversions. Publication years and AI generators describe the selected papers. Unverified model identities are shown separately. The forest and funnel comparison selectors work independently. The funnel uses the direct estimate as its centre.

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

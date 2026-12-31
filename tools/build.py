"""Validate a frozen research snapshot and create a new, current and archive Pages artifact."""
from pathlib import Path
import argparse
import hashlib
import json
import os
import tempfile

ROOT = Path(__file__).resolve().parent.parent
ASSETS = {
    "index.html": "6184d1b3ea5a0d50b65f7a38c35fd2edf6a10ee09410c7fd4f729f24d1307140",
    "app.js": "96fc8eb65de4f6ad84b23a835602cff6f5e4f1578dbed91fbfad33fa1fce5b75",
    "styles.css": "6e279fa7b618ac31d6ac4b824ee523b13624b2578f987abfec2e44338b65f63c",
    "data.json": "f8728f8b80b4433b1c41e0e7a81968503d51971718ef82722e6104229b339d77",
    "archive/index.html": "64772d58f0f29788365d8fbabada372ad7f7e10070e0b9f1f614896f9dc3ecca",
    "archive/app.js": "a7553054234482c39c21cecd430f6285cdd2f21d1c6aa5e23ebc566c8852705a",
    "archive/styles.css": "a5ba3b3996104a163ea226c2e69fe89e0a09cfebc48e243440fc27ff9ce7e5c9",
    "archive/data.json": "43dd9511540289440b1b8a51be112875aa79358c6da51f5d26aeec96a2f50dd7",
    "previous/index.html": "483d7d12b78494d896f7774c22e3b9a725e6a6b97914a5720120edf28c0c9260",
    "previous/app.js": "6009aebce637dd1e9af8ba85005ceda98a32997864b9900dec6f526f15d10da8",
    "previous/styles.css": "6670bbe9b485acdc8703848031ba80c1082dd02a25084a6d593b1bb323d3686b",
    "previous/data.json": "933ea9b06f6e2c82fe7d3eb76a8c0325957d9740b415dc351080fde37d090dd3",
    "v36/index.html": "f4814da5e971d3cd06f2401766f8085c83eb5d6ce6b72622d9c38dbffdee279f",
    "v36/app.js": "321741735fdf1774cde75240f36c20cbb108f6e197bc80476269fe341f5d0ec6",
    "v36/styles.css": "1ea54171a2ecc25b5278c34233ea99e2c97bcf7c0f7910dd1549a0db528c031f",
    "v36/data.json": "adbbec3fc4b0f29a275490136f7d511cf056864dc8fd0715f67d9d9d609902d9",
    "task_context.json": "a41c3259c33de70aaf5519a3bb3dbcea84dd1bd323c543a98586cbf4762af76a"
}
INVENTORY = set(ASSETS) | {
    ".gitignore", ".gitattributes", "tools/build.py", "README.md",
    ".github/workflows/pages.yml", ".github/workflows/monthly.yml",
}

def require(test, message):
    if not test:
        raise SystemExit(message)

def inspect_tree():
    files = set()
    for base, dirs, names in os.walk(ROOT):
        place = Path(base)
        if place == ROOT and ".git" in dirs:
            dirs.remove(".git")
        for name in dirs + names:
            item = place / name
            require(not item.is_symlink() and not getattr(item, "is_junction", lambda: False)(),
                    "Linked paths are not allowed.")
            rel = item.relative_to(ROOT).as_posix()
            if name in dirs:
                require(rel in {".github", ".github/workflows", "tools", "archive", "previous", "v36"}, "Unexpected folder.")
            else:
                require(item.is_file() and rel in INVENTORY, "Unexpected file.")
                files.add(rel)
    require(files == INVENTORY, "Snapshot inventory mismatch.")

def validate_archive(d):
    require(set(d) == {"versions","scenarios","cases","edges","refs","pool","packages","risk"},
            "Unrecognized snapshot schema.")
    require(len(d["versions"]) == 7 and len(d["scenarios"]) == 10 and
            set(d["versions"]) | set(d["scenarios"]) == set(d["cases"]) and
            len(d["cases"]) == 16 and len(d["edges"]) == 3, "Unexpected analysis set.")
    refs = {r["report_id"] for r in d["refs"]}
    require(len(refs) == len(d["refs"]) == 127 and sum(bool(r["doi"]) for r in d["refs"]) == 109,
            "Bibliography changed.")
    require(d["edges"] == ["Human-AI vs Human", "AI-only vs Human", "Human-AI vs AI-only"]
            and all(row["edge"] in d["edges"] for row in d["pool"]), "Unexpected comparison.")
    for case in d["cases"].values():
        require(set(case) == {"raw", "all", "three", "fits"} and len(case["fits"]) == 24,
                "Unexpected analysis structure.")
        for scope in ("all","three"):
            z = case[scope]
            rows = [d["pool"][i] for i in case["raw"] if scope == "all" or d["pool"][i]["three"]]
            ids = {x["id"] for x in rows}
            require(ids <= refs and len(ids) == z["reports"] and len(rows) == z["direct_effects"]
                    and sum(x["network"] for x in rows) == z["network_effects"], "Effect counts changed.")
            require({x["comparison"] for x in z["network"]} == set(d["edges"]) and
                    {x["node"] for x in z["nodes"]} == {"Human-AI","Human","AI-only"} and
                    abs(sum(x["rank_score"] for x in z["nodes"])-1.5) < 1e-8, "Network mismatch.")
            for index,edge in enumerate(d["edges"]):
                selected = [x for x in rows if x["edge"] == edge]
                for model in ("three_level","two_level","fixed","unweighted"):
                    fit = case["fits"][f"{scope}|{index}|{model}"]
                    result = d["packages"]["models"][fit["models"]][0]
                    require(result["n"] == len(selected) and result["k"] == len({x["id"] for x in selected})
                            and len(d["packages"]["coverage"][fit["coverage"]]) == 7, "Direct fit mismatch.")
    core = d["cases"]["126"]["all"]
    require((core["reports"],core["direct_effects"],core["network_effects"]) == (126,533,516),
            "Unexpected default snapshot.")

def validate_covariance(d, version="v36"):
    import math
    from collections import defaultdict
    fit = d["cases"][version]
    groups = defaultdict(list)
    records = {x["effect"]:x for x in d["pool"]}
    order = {k:i for i,k in enumerate(records)}
    cov = {}
    for a,b,val in d["sampling_covariance"]:
        require(order[a] <= order[b] and (a,b) not in cov and math.isfinite(val), "Covariance entries invalid.")
        cov[a,b] = val
    def value(i,j):
        return cov.get((i,j),cov.get((j,i),0))
    def close(a,b):
        return math.isclose(a,b,rel_tol=1e-9,abs_tol=1e-10)
    for k,x in records.items():
        require(x["network"] and math.isfinite(x["net_g"]) and x["net_v"]>0 and
                close(value(k,k),x["net_v"]), "Network effect mismatch.")
        groups[x["group"]].append(k)
    multi = [g for g in groups.values() if len(g)>1]
    require(len(multi)==(21 if version=="v36" else 27) and all(len(g)==3 for g in multi), "Unexpected three-arm structure.")
    for g in multi:
        by_edge={records[k]["edge"]:k for k in g}
        a,b,c=[by_edge[edge] for edge in d["edges"]]
        require(len({records[k]["common_sd"] for k in g})==1 and records[a]["common_sd"]>0
                and len({records[k]["common_J"] for k in g})==1 and records[a]["common_J"]>0
                and all(records[k]["three"] for k in g)
                and close(records[c]["net_g"],records[a]["net_g"]-records[b]["net_g"]),
                "Three-arm g mismatch.")
        require(all(close(value(c,j),value(a,j)-value(b,j)) for j in records),
                "Covariance is inconsistent with the contrast equations.")
    if version != "v36":
        rank = {"main":822, "boundary":837}[version]
        z=fit["all"]
        require(z["network_effects"]-len(multi)==rank==z["nonredundant"] and
                z["three_arm_outcomes"]==len(multi) and z["Qdf"]==rank-2, "Rank mismatch.")
        require(all(sum(records[e]["basis"] for e in g)==min(2,len(g)) for g in groups.values()),
                "Contrast selection changed.")
        return
    for s,rank in (("all",468),("three",43)):
        z=fit[s]
        require(z["network_effects"]-len(multi)==rank==z["nonredundant"] and
                z["three_arm_outcomes"]==len(multi) and z["Qdf"]==rank-2, "Rank mismatch.")
    require(d["history"][-1]["id"]=="v36" and d["history"][-1]["network"]==len(records),
            "Current history does not agree with the data.")

def validate_current(d):
    require(set(d) == {"cases","refs","pool","annotations","coding","edges","packages","searchLog",
            "evidence","moderation","versions","history","archive_versions","screening_counts","review","sampling_covariance"},
            "Unexpected current snapshot schema.")
    require(set(d["cases"]) == {"v36"} and d["versions"] == ["v36","v35"]+d["archive_versions"][::-1]
            and len(d["history"]) == len(d["versions"]) == 9, "Release selection mismatch.")
    refs = {r["report_id"] for r in d["refs"]}
    require(len(refs) == len(d["refs"]) == 105 and refs == {r["id"] for r in d["pool"]}
            and all(x["doi"] or x.get("source_url") for x in d["refs"]), "Check citations.")
    for dataset in (d["review"], d["evidence"]["v36"]):
        require(len(dataset) == 105 and refs == {r["report_id"] for r in dataset}, "Report mismatch.")
    require(sum(d["screening_counts"].values()) == 127 and d["screening_counts"]["quantitative"] == 105,
            "Screening totals changed.")
    for item in d["review"]:
        subset = [x for x in d["pool"] if x["id"] == item["report_id"]]
        require((len(subset),sum(x["network"] for x in subset)) == (item["direct"],item["network"]),
                "Per-paper counts disagree with the pooled rows.")
    validate_covariance(d)
    case = d["cases"]["v36"]
    es = {r["effect"] for r in d["pool"]}
    require(len(es) == len(d["pool"]) == 489 and es == set(d["annotations"]) == set(d["coding"])
            and all(len(i) == 26 for i in d["coding"].values()), "Effect metadata mismatch.")
    require(set(case["raw"]) == set(range(489)) and len(case["fits"]) == 24 and
            d["edges"] == ["Human-AI vs Human","AI-only vs Human","Human-AI vs AI-only"],
            "Unexpected comparison structure.")
    for scope,expected in (("all",(105,489,489)), ("three",(6,64,64))):
        z = case[scope]
        rows = [r for r in d["pool"] if scope == "all" or r["three"]]
        require(expected == (z["reports"],z["direct_effects"],z["network_effects"]) ==
                (len({r["id"] for r in rows}),len(rows),sum(r["network"] for r in rows)), "Check counts.")
        require({r["node"] for r in z["nodes"]} == {"Human-AI","Human","AI-only"} and
                abs(sum(r["rank_score"] for r in z["nodes"])-1.5)<1e-8, "Unexpected P-scores.")
        targets = {r["comparison"]: r["estimate"] for r in z["network"]}
        a,b,c = [targets[e] for e in d["edges"]]
        require(abs(a-b-c)<1e-9, "Network contrasts disagree.")
        for i,edge in enumerate(d["edges"]):
            obs = [r for r in rows if r["edge"] == edge]
            for model in ("three_level","two_level","fixed","unweighted"):
                fit = case["fits"][f"{scope}|{i}|{model}"]
                result = d["packages"]["models"][fit["models"]][0]
                require(result["n"] == len(obs) and result["k"] == len({r["id"] for r in obs}),
                        "Direct model sample mismatch.")
        mod = d["moderation"][scope]
        require(len(mod) == 26 and sum(r["p"] is not None for r in mod) == (25 if scope=="all" else 3),
                "Check moderator coverage.")


def validate_release(payload):
    import math
    require(set(payload) == {"version","date","variants","versions","history","archive_versions","unique_creators","independent_experiments","creator_estimate","corrections"}
            and payload["version"] == "nhb181-strict-20261231-audit43-rc1"
            and payload["date"] == "2026-12-31", "Unknown research snapshot.")
    tally = payload["creator_estimate"]
    require(payload["unique_creators"] is None and payload["independent_experiments"] is None
            and tally["applies_to"] == payload["version"] and tally["is_estimate"] is True
            and tally["unique_creators"] is None and tally["verified_unique_total"] is False
            and tally["not_for_weighting"] is True and tally["model_changes"] is False
            and tally["unlinked_works"] == 775 and tally["coverage"]["reports_with_new_work_fallback"] == 3
            and tally["estimated_human_creators"] == 35200 and len(tally["description"]) >= 2
            and tally["coverage"] == {'reports_in_scope': 181, 'reports_with_any_estimate': 181, 'reports_fully_counted': 181, 'reports_partially_counted': 0, 'reports_not_counted': 0, 'raw_effects': 849, 'effects_with_creator_estimate': 849, 'network_basis': 822, 'dependency_clusters': 178, 'reports_with_new_work_fallback': 3, 'effects_linked_to_new_work_fallback': 9}, "Invalid creator estimate or scope.")
    require(set(payload['corrections']) == {'R151','R154'},'Unexpected correction set.')
    require(payload["versions"] == ["main","boundary","v36","v35","126","125","121","119","118","115","103"]
            and [r["id"] for r in payload["history"]] == ["main","boundary"]+payload["versions"][2:][::-1]
            and payload["archive_versions"] == payload["versions"][4:][::-1]
            and set(payload["variants"]) == {"main","boundary"}, "Invalid navigation.")
    definitions = {
        "main": (181,178,222,849,822,4678,[(139,139,165,468),(51,48,65,354),(8,8,8,27)]),
        "boundary": (183,180,224,864,837,4770,[(139,139,165,479),(52,49,66,357),(9,9,9,28)])
    }
    for version, d in payload["variants"].items():
        papers,clusters,sets,observed,basis,nonzero,counts = definitions[version]
        require(set(d)=={"cases","refs","pool","annotations","edges","packages","evidence","moderation","sampling_covariance"}
                and d["edges"] == ["Human-AI vs Human","AI-only vs Human","Human-AI vs AI-only"]
                and set(d["cases"])==set(d["evidence"])=={version}, "Wrong release schema.")
        case = d["cases"][version]
        z, rows = case["all"], d["pool"]
        def counts_of(a):
            return (len({r["id"] for r in a}),len({r["cluster"] for r in a}),len({r["key"] for r in a}),len(a))
        require(counts_of(rows)==(papers,clusters,sets,observed) and len(d["sampling_covariance"])==nonzero
                and case["raw"]==list(range(observed)) and z["reports"]==papers and z["clusters"]==clusters
                and z["network_effects"]==z["direct_effects"]==observed and z["nonredundant"]==basis
                and z["three_arm_outcomes"]==27 and sum(x["three"] for x in rows)==81 and sum(x["basis"] for x in rows)==basis
                and all(x["v"]>0 and math.isfinite(x["g"]) for x in rows), "Unexpected numbers or effect values.")
        require(len({r["effect"] for r in rows})==observed==len(d["annotations"]) and
                all(d["annotations"][r["effect"]]["outcome"] and d["annotations"][r["effect"]]["locator"] for r in rows),
                "Effect annotation missing.")
        for paper, expected in [('R151',42),('R154',1)]:
            fixes = [x for x in rows if x['id']==paper]
            require(len(fixes)==expected==payload['corrections'][paper]['effects']
                    and all(r['edge']==d['edges'][1] and not r['three'] and r['basis']
                            and d['annotations'][r['effect']].get('units')
                            and d['annotations'][r['effect']].get('basis')
                            and r['g']==r['net_g'] and r['v']==r['net_v'] for r in fixes),
                    'Corrections or provenance incomplete.')
        validate_covariance(d, version)
        bib={r["report_id"]:r for r in d["refs"]}
        require(len(bib)==papers==len(d["refs"])==len(d["evidence"][version])
                and set(bib)=={x["id"] for x in rows}=={r["report_id"] for r in d["evidence"][version]}
                and {k for k,r in bib.items() if not r["doi"] and not r.get("source_url")}=={"R042","R162"}
                and all(r["citation"] and r["label"] and isinstance(r["year"],int) for r in bib.values()),
                "Bibliography mismatch.")
        for r in d["evidence"][version]:
            require(r["model"] and r["year"]==bib[r["report_id"]]["year"]
                    and set(r["byEdge"])=={x["edge"] for x in rows if x["id"]==r["report_id"]},
                    "Evidence metadata mismatch.")
        require({r["node"] for r in z["nodes"]}=={"Human-AI","AI-only","Human"}
                and abs(sum(r["rank_score"] for r in z["nodes"])-1.5)<1e-9, "Ranking error.")
        for r in z["nodes"]:
            a=[x for x in rows if r["node"] in x["edge"].split(" vs ")]
            require(r["k_articles"]==counts_of(a)[0] and r["k_effects"]==len(a)==len({x["effect"] for x in a}),"Node counts changed.")
        require(len(case["fits"])==12==len(d["packages"]["models"]) and
                [a["comparison"] for a in z["network"]]==d["edges"],"Unexpected models.")
        a,b,c=[r["estimate"] for r in z["network"]]
        require(abs(a-b-c)<1e-9,"Network contrast error.")
        for i,edge in enumerate(d["edges"]):
            s=[r for r in rows if r["edge"]==edge]
            require(counts_of(s)==counts[i],"Direct comparison changed.")
            for model in ("three_level","two_level","fixed","unweighted"):
                r=d["packages"]["models"][case["fits"][f"all|{i}|{model}"]["models"]][0]
                require((r["k"],r["n"])==(counts[i][0],len(s)),"Direct denominator mismatch.")
                for q in (r,z["network"][i]):
                    require(q["lower"] < q["estimate"] < q["upper"] and 0<=q["p"]<=1 and q["df"]>0 and q["se"]>0,
                            "Invalid estimate.")
        tests=d["moderation"]["all"]
        require(len(tests)==len({t["id"] for t in tests})==49 and sum(t["p"]<.05 for t in tests)==(8 if version=="main" else 7),
                "Moderator coverage changed.")
        adjusted=1
        for i,t in enumerate(sorted(tests,key=lambda q:-q["p"])):
            adjusted=min(adjusted,t["p"]*49/(49-i))
            require(0<=t["p"]<=1 and abs(adjusted-t["bh"])<1e-10 and t["articles"]<=counts[0][0] and
                    0<t["k"]<=counts[0][3] and t["groups"] and all(g["lo"]<g["g"]<g["hi"] for g in t["groups"]),
                    "Moderator estimates or multiplicity correction changed.")
    m,b=({x["effect"]:x for x in payload["variants"][v]["pool"]} for v in ["main","boundary"])
    require(m.keys()<b.keys() and len(b.keys()-m.keys())==15 and
            all(all(m[e][key]==b[e][key] for key in ("id","edge","g","v","net_g","net_v")) for e in m),
            "Sensitivity data do not nest the primary data.")


def supplement_page(main):
    page = main.decode('utf8').replace('<body>', '<body data-view="supplement">')
    page = page.replace('Living network meta-analysis · Research synthesis', 'Supplementary analyses')
    start, end = page.index('<p class="subtitle">'), page.index('<p role="status"')
    intro = '''<p class="subtitle">Supplementary analyses</p>
<p class="intro"><a href="./">Main analysis</a> · <a href="./data.json" download>Download full data</a> · <a href="./task_context.json" download>Task context data</a></p>
'''
    page = page[:start]+intro+page[end:]
    controls = """<div id="filters">
<div class="compact"><span id="context"></span><button id="edit" aria-expanded="false" aria-controls="selectors">Filters</button></div>
<div id="selectors">
<label>Snapshot<select id="version" aria-label="Snapshot"></select></label>
<label>Model<select id="model"></select></label>
<label>Comparison<select id="edge"></select></label>
</div>
</div>
"""
    page = page.replace('<main hidden>\n', '<main hidden>\n'+controls)
    page = page.replace('<div id="pooled-table"></div>', '<div class="actions"><button id="reset">Reset filters</button></div>')
    page = page.replace('id="estimate-heading">Pooled results', 'id="estimate-heading">Network estimates')
    creator_details = """<details hidden id="creator-count">
<summary><strong id="creator-value"></strong> human creators<span class="separator">, </span><span class="reference-qualifier">including reference samples and work-based estimates</span></summary>
<div id="creator-method"></div>
</details>
"""
    page = page.replace('<div class="meta-line">',creator_details+'<div class="meta-line">')
    page = page.replace('href="./supplement.html" id="supplement-link">Data and supplementary analyses',
                        'href="./">Return to main analysis')
    return page.encode('utf8')


def validate_context(context, snapshot):
    require(context['version']==snapshot['version'] and len(context['rows'])==3,
            'Task context snapshot mismatch.')
    rows = {x['term']:x for x in context['rows'] if x['model']=='primary'}
    t, a, c = (rows[k] for k in ('T','applied','applied_minus_T'))
    require([(x['reports'],x['clusters'],x['sets'],x['effects']) for x in (t,a,c)]==
            [(30,30,34,134),(91,91,103,254),(118,118,137,388)],
            'Task context denominators changed.')
    require(all(x['lower']<x['estimate']<x['upper'] and 0<=x['p']<=1 and x['df']>0 and x['se']>0
                for x in (t,a,c)) and abs(a['estimate']-t['estimate']-c['estimate'])<1e-10 and
            abs((c['estimate']/c['se'])**2-c['Ftest'])<1e-9 and abs(c['p']-c['pjoint'])<1e-10,
            'Task context contrast mismatch.')
    selection=set('knowledge experience brief collab init redirect phase entry source2 method3 facet'.split())
    all_tests={r['id'] for r in snapshot['variants']['main']['moderation']['all']}
    require(len(selection)==11 and selection<=all_tests and 'task_context' not in all_tests,
            'Selected tests must remain distinct from the separate task context analysis.')


def main():
    arg = argparse.ArgumentParser()
    arg.add_argument("--out", required=True, choices=["_site"])
    target = ROOT / arg.parse_args().out
    require(not target.exists() and not target.is_symlink(), "Choose a fresh checkout.")
    inspect_tree()
    contents = {key: (ROOT/key).read_bytes() for key in ASSETS}
    for key,expected in ASSETS.items():
        require(hashlib.sha256(contents[key]).hexdigest() == expected, "Reviewed asset changed.")
    validate_archive(json.loads(contents["archive/data.json"]))
    require(ASSETS["archive/data.json"].encode() in contents["archive/app.js"], "Archive mismatch.")
    require(ASSETS["previous/data.json"].encode() in contents["previous/app.js"], "Previous archive mismatch.")
    validate_current(json.loads(contents["v36/data.json"]))
    require(ASSETS["v36/data.json"].encode() in contents["v36/app.js"], "v36 archive mismatch.")
    snapshot=json.loads(contents["data.json"])
    validate_release(snapshot)
    require(ASSETS['styles.css'][:14].encode() in contents['index.html']
            and b'id="creator-count"' not in contents['index.html']
            and all(('id="'+item+'"').encode() not in contents['index.html']
                    for item in ('edge','filters','selectors','model','version','reset'))
            and b'id="pooled-table"' in contents['index.html']
            and b'id="league"' in contents['index.html']
            and b'class="model-table"' in contents['app.js']
            and b'Default comparison' not in contents['index.html']
            and b'id="creator-link"' not in contents['app.js']
            and b"z.direct_effects,supplement?'direct effects':'effects'" in contents['app.js']
            and b'if(supplement)totals.push([z.nonredundant' in contents['app.js']
            and b'creator_estimate' in contents['app.js'],
            'Creator estimate or stylesheet not linked.')
    validate_context(json.loads(contents["task_context.json"]),snapshot)
    require(ASSETS['task_context.json'].encode() in contents['app.js'], 'Task context not linked.')
    require(ASSETS['app.js'][:14].encode() in contents['index.html'], 'Stale script reference.')
    contents['supplement.html']=supplement_page(contents['index.html'])
    require(b'id="creator-count"' in contents['supplement.html']
            and b'id="creator-method"' in contents['supplement.html']
            and all(('id="'+item+'"').encode() in contents['supplement.html']
                    for item in ('filters','selectors','model','version','reset'))
            and b'id="pooled-table"' not in contents['supplement.html']
            and b'Comparison<select id="edge">' in contents['supplement.html']
            and b'Nominal <i>p</i>' in contents['app.js'], 'Missing supplementary context.')
    require(hashlib.sha256(contents['supplement.html']).hexdigest()=='b1d14b19efc519d9f74a2bfa04fd075b511544066576af0cb7238f42132800aa', 'Supplement changed.')
    require(b"2026-12-31" in contents["index.html"] and b"Not peer reviewed" in contents["app.js"], "Header mismatch.")
    require(ASSETS["data.json"].encode() in contents["app.js"], "Page and data disagree.")
    with tempfile.TemporaryDirectory(dir=ROOT) as folder:
        stage = Path(folder)/"artifact"
        stage.mkdir()
        (stage/"archive").mkdir()
        (stage/"previous").mkdir()
        (stage/"v36").mkdir()
        for filename,data in contents.items():
            (stage/filename).write_bytes(data)
        require(not target.exists(), "Output already exists.")
        stage.rename(target)
    print("Verified 181 papers and 849 comparisons (822 nonredundant), 183-paper sensitivity analysis, covariances, moderators and nine archived snapshots.")

if __name__ == "__main__":
    main()

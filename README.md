# dsh-plugin-bench · 5 次计时都一样，为什么还要拒绝？

给仿真回放脚本做性能回归，改动前后各跑 5 次。如果脚本每次都在 100 ms 被强制终止，变异系数仍然是 0%。只看抖动会把超时时间记成一次很稳定的性能结果。

[查看判定逻辑](lib/index.js) · [查看三组输入和判定](docs/verdicts.json) · [重建对照图](test/demo-report.mjs) · [运行回归测试](test/smoke.mjs)

![三组合成数据的中位数都是 100 毫秒。完整稳定的一组通过，抖动过大和发生超时的两组被拒绝。](docs/verdicts.svg)

**我的改动**　预热或计时阶段只要出现一次超时，报告就保留诊断信息、标记本轮不可引用，并隐藏速度变化百分比。下次比较时，跳过超时和噪声超标的记录，回到同一标签下最近一次通过的基线。

```bash
node test/demo-report.mjs   # 固定的合成输入，重建 SVG 和 JSON
node test/smoke.mjs         # 包括真实子进程超时测试
node demo.mjs --repeats 5   # 本地运行，写入 bench-results/
```

图中三组数字只用于验证判定逻辑。实际命令的计时包含进程启动开销。比较前应保持命令、工作负载和运行环境一致，使用不同标签区分配置。原始报告含设备信息和可选的环境探测结果，分享前请检查内容。

## Command benchmarks for dsh

Runs a command repeatedly and records wall time, spread, coefficient of variation and a local environment fingerprint. Only completed samples within the configured noise limits produce a comparison.

## Install

```bash
# 1) add the package (forwards to pnpm inside the profile directory)
dsh plugin --profile web add github:cccjj55/dsh-plugin-bench

# 2) enable the bundle: add the name to dsh.profile.bundles
#    in $DSH_HOME/profiles/web/package.json
```

```json
{
  "dsh": {
    "profile": {
      "bundles": ["@deepseek-ai/dsh-base", "@deepseek-ai/dsh-web-app", "dsh-plugin-bench"]
    }
  }
}
```

## What it looks like

Real output, second run in the same directory (so the delta row appears):

```
### demo

node -e "setTimeout(()=>{},30)"

| metric | value |
| --- | --- |
| runs | 5 |
| best | 75.23 ms |
| median | 77.16 ms |
| mean | 76.71 ms |
| p95 | 77.56 ms |
| worst | 77.59 ms |
| stdev | 0.9 ms |
| spread (median vs best) | 2.57% |
| cv (stdev vs mean) | 1.17% |
| vs previous run | +1.65% (75.91 ms → 77.16 ms) |

> spread 2.57% and cv 1.17% are both within limits — quotable.

> Within ±5% of the previous run: no detectable change.
```

Busy machine, same command — the verdict flips:

> **Not a measurement.** spread 340% > 20%: one run was much faster than the rest.
> Re-run on an idle machine before quoting these numbers.

Artifacts:

```
bench-results/demo-2026-11-18T03-41-12Z.md
bench-results/demo-2026-11-18T03-41-12Z.json   # raw samples + fingerprint + schema: 1
```

## Two noise gates

| gate | formula | catches |
| --- | --- | --- |
| `spread` | `(median − best) / best` | one lucky run inflating the headline |
| `cv` | `stdev / mean` | everything jittery, no single outlier |

A sample must complete all warmups and timed runs with both metrics at or below their limits (defaults 20% / 10%).
One gate alone lies in a predictable way: a run with a single 10× outlier and a run where every
sample wobbles by 10% are different problems, and they need different fixes.

## Regression detection

Each accepted run compares its median against the most recent accepted artifact with the same label. The 5% band is a heuristic and does not establish statistical significance.

- `≤ −5%` → "faster than the previous run (check the noise floor)"
- `±5%` → "no detectable change" ← the sentence that stops people from claiming noise as a win
- `≥ +5%` → "regression candidate, or the machine was busier"

This is the feature that turns a one-off measurement into a workflow: run it before and after a change.

## Parameters

| parameter | type | required | meaning |
| --- | --- | --- | --- |
| `command` | string | yes | shell command to time (non-interactive; stdout is counted, not stored) |
| `description` | string | yes | 5–10 word description shown in the UI |
| `label` | string | no | artifact/table name; defaults to a slug of the command |
| `repeats` | number | no | timed runs (default 3) |
| `warmup` | number | no | untimed warmup runs (default 1) |
| `workdir` | string | no | working directory for the command and artifacts |
| `timeoutMs` | number | no | per-run kill timeout (default 300000); a timed-out run is **recorded**, not fatal |
| `envCommand` | string | no | extra probe stored in the fingerprint, e.g. `nvidia-smi --query-gpu=name,memory.total --format=csv,noheader` |
| `outDir` | string | no | artifacts directory, relative to workdir (default `bench-results`) |

Profile defaults:

```yaml
# cordis.patch.yml
plugins:
  bench:
    repeats: 5
    warmup: 2
    spreadLimitPct: 15
    cvLimitPct: 8
```

## Design decisions

- **Warmup is untimed.** Including the first run is how a benchmark becomes a random number generator.
- **Timeouts invalidate comparisons.** The summary records `timedOut` and `warmupTimedOut`. Timed samples still include interrupted durations for diagnosis.
  A non-zero exit aborts the measurement — a failing command is not a slow command.
- **stdout is counted, not stored.** Output volume itself changes timing; storing it would blow up the result.
- **Works with or without dsh.** Inside dsh it registers through `defineTool` (schema validation);
  standalone it registers a plain definition, so the statistics remain testable with `node demo.mjs`.

## Limits

- Single-process wall clock. No per-phase attribution (use a profiler), no CPU pinning.
- Windows runs through `cmd /c`; **quote paths with spaces yourself** (`node "C:\my dir\x.js"`).
- A failing command aborts the run: this tool measures speed, not flakiness.

## Try it without dsh

```bash
node demo.mjs                                        # writes bench-results/
node demo.mjs --command "python bench/accuracy.py" --repeats 5
node test/smoke.mjs --dry                            # statistics + rendering contract
```

## Roadmap

- [x] noise verdict (spread + cv) and "not a measurement" banner
- [x] diff against the previous run with the same label (regression detection)
- [x] timeout recorded instead of fatal
- [ ] `::bench:phase` markers for coarse phase attribution
- [ ] `bench compare a.json b.json` CLI for CI use
- [ ] GitHub Actions example that posts the table on a PR

## License

MIT

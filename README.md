# DSH Bench

DSH Bench measures the wall time of a shell command across repeated runs. It records the environment, checks timing variation and compares the median with the latest accepted run under the same label.

```bash
node demo.mjs --repeats 5
```

Run from the repository root with Node.js. The standalone demo writes Markdown and JSON reports under `bench-results/` without starting DeepSeek Harness.

## Benchmark acceptance

These three synthetic samples have the same **100 ms median**. Only the first qualifies as a baseline. The second varies too much, and every run in the third hit the timeout.

![Three samples with identical medians. The complete and stable sample passes, while the noisy and timed-out samples are rejected.](docs/verdicts.svg)

[Sample data](docs/verdicts.json) · [Decision logic](lib/index.js) · [Rebuild the figure](test/demo-report.mjs) · [Tests](test/smoke.mjs)

| Check | Default limit | Purpose |
| --- | ---: | --- |
| Timeouts | 0 | Require all warmups and timed runs to complete |
| Spread | 20% | Compare the median with the best time, relative to the best time |
| Coefficient of variation | 10% | Measure the population standard deviation relative to the mean |

A nonzero exit stops the benchmark. A timeout stays in the diagnostic report but disqualifies the entire sample. Rejected samples never become baselines, and their reports omit the percentage change.

## Compare revisions

Use the same command, label, inputs and machine for both revisions. Run the benchmark once before the change and again afterward.

```bash
node demo.mjs --command "node --version" --label node-startup --repeats 5
```

Replace the example command with the workload under test. Each accepted run uses the latest accepted report with the same label. A median time at least 5% lower is marked faster. An increase of at least 5% is flagged as a possible regression. This threshold is a heuristic and does not establish statistical significance.

The timer includes shell and process startup. The runner counts stdout bytes but does not verify the contents. Check numerical or functional correctness separately before interpreting a speedup.

## Reports

The Markdown report lists best, median, mean, p95, worst, standard deviation and variation. The JSON file also contains individual samples and an environment record with OS, CPU, core count, memory, Node.js version and Git revision when available.

<details>
<summary>Example from a second run</summary>

| Metric | Value |
| --- | ---: |
| Runs | 5 |
| Best | 75.23 ms |
| Median | 77.16 ms |
| Mean | 76.71 ms |
| P95 | 77.59 ms |
| Worst | 77.59 ms |
| Standard deviation | 0.9 ms |
| Spread | 2.57% |
| Coefficient of variation | 1.17% |
| Previous median | 75.91 ms |
| Change | +1.65% |

Both variation checks passed. The median change stayed inside the 5% band.

</details>

Reports include the command and any optional environment probe output. Inspect those fields before sharing.

## DeepSeek Harness

The [package manifest](package.json) targets `@deepseek-ai/dsh-tools` version `0.2.0-rc.2`. Use the standalone demo for a quick check on other SDK versions. The unscoped npm name `dsh-plugin-bench` belongs to [a separate project](https://github.com/metal-huang/dsh-devtools).

For a profile using the declared SDK, the source package can be added from GitHub.

```bash
dsh plugin --profile web add github:cccjj55/dsh-plugin-bench
```

### Tool arguments

| Parameter | Description |
| --- | --- |
| `command` | Required. Non-interactive shell command. Quote paths containing spaces. |
| `description` | Required. Short description displayed in the UI. |
| `label` | Report title and history key. Defaults to a slug of the command. |
| `repeats` | Timed runs, default 3 for the tool |
| `warmup` | Untimed runs, default 1 |
| `workdir` | Working directory for commands and reports |
| `timeoutMs` | Time limit per process, default 300,000 ms |
| `envCommand` | Optional environment probe whose output is included in reports |
| `outDir` | Report directory relative to `workdir`, default `bench-results` |

Use `spreadLimitPct` and `cvLimitPct` in the plugin configuration to adjust the variation limits. The runner does not pin CPU cores or measure individual phases of a program.

## Tests

```bash
node test/smoke.mjs          # Includes a child-process timeout
node test/smoke.mjs --dry    # Statistics and report checks
node test/demo-report.mjs    # Rebuilds the synthetic examples
```

[MIT license](LICENSE)

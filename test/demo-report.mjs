/** Deterministic timing fixtures. No command, host or environment probes. */
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { summarize, verdict } from '../lib/index.js'

const rows = [
  ['Completed', [98, 99, 100, 101, 102], 0],
  ['Noisy', [70, 99, 100, 110, 160], 0],
  ['Timed out', [100, 100, 100, 100, 100], 5],
].map(([label, samples, timedOut]) => {
  const summary = summarize(samples, { timedOut })
  return { label, samples, summary, verdict: verdict(summary) }
})
assert.deepEqual(rows.map(row => row.verdict.quotable), [true, false, false])
const accent = ['#5CE2C5', '#FFC37D', '#FF947E']
const svg = [
  '<svg xmlns="http://www.w3.org/2000/svg" width="1060" height="385" viewBox="0 0 1060 385">',
  '<rect width="1060" height="385" fill="#0E1A2A" rx="12"/>',
  '<g font-family="Arial, sans-serif" fill="#E8F2FB">',
  '<text x="36" y="48" font-size="28" font-weight="bold">Same median, different decisions</text>',
  '<text x="1022" y="46" fill="#A5BBD1" font-size="16" text-anchor="end">BENCH   /   SYNTHETIC FIXTURES</text>',
]
const xs = [36, 210, 595, 725, 840]
const columns = ['Run', 'Five wall times (ms)', 'Median', 'CV', 'Decision']
for (const [i, text] of columns.entries())
  svg.push(`<text x="${xs[i]}" y="102" fill="#A5BBD1" font-size="17">${text}</text>`)
for (const [i, { label, samples, summary, verdict: v }] of rows.entries()) {
  const y = 156 + 72 * i
  svg.push(`<path d="M36 ${y - 35}H1020" stroke="#31445A"/>`)
  const cells = [label, samples.join('    '), summary.medianMs + ' ms', summary.cvPct + '%',
    v.quotable ? 'Accept' : summary.timedOut ? 'Reject  /  timeout' : 'Reject  /  noise']
  for (const [j, cell] of cells.entries())
    svg.push(`<text x="${xs[j]}" y="${y + 8}" xml:space="preserve" font-size="20" fill="${j === 4 ? accent[i] : '#E8F2FB'}" font-family="${j === 1 ? 'monospace' : 'Arial, sans-serif'}">${cell}</text>`)
}
svg.push('<text x="36" y="359" fill="#A5BBD1" font-size="16">Accept only complete runs with spread ≤ 20% and CV ≤ 10%. Timeouts never become a baseline.</text></g></svg>')
const dir = new URL('../docs/', import.meta.url)
await mkdir(dir, { recursive: true })
await writeFile(new URL('verdicts.svg', dir), svg.join('\n') + '\n')
await writeFile(new URL('verdicts.json', dir), JSON.stringify(rows, null, 2) + '\n')

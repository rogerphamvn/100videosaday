#!/usr/bin/env node
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import {
  convertEvgBundleToHandoff,
  evaluateHandoffGates,
  formatGateReport,
  formatPasteText
} from '../integrations/evg-handoff.mjs';

function parseArgs(argv) {
  const args = { input: '', outDir: './out', pushUrl: '' };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--out' && argv[i + 1]) {
      args.outDir = argv[++i];
    } else if (token === '--push' && argv[i + 1]) {
      args.pushUrl = argv[++i];
    } else if (!token.startsWith('-') && !args.input) {
      args.input = token;
    }
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.input) {
    console.error('Usage: node tools/evg-to-hooklab.mjs <evg-bundle.json> --out <dir> [--push <worker-origin>]');
    process.exit(1);
  }

  const rawText = await readFile(path.resolve(args.input), 'utf8');
  const bundle = JSON.parse(rawText);
  const handoff = convertEvgBundleToHandoff(bundle);
  const gateReport = evaluateHandoffGates(handoff);
  const safeSku = String(handoff.source?.sku || 'UNKNOWN').replace(/[^a-zA-Z0-9._-]+/g, '-');

  const outDir = path.resolve(args.outDir);
  await mkdir(outDir, { recursive: true });

  const handoffPath = path.join(outDir, `${safeSku}-creative-handoff.json`);
  const pastePath = path.join(outDir, `${safeSku}-creative-handoff-paste.txt`);
  const reportPath = path.join(outDir, `${safeSku}-creative-handoff-report.txt`);

  await Promise.all([
    writeFile(handoffPath, `${JSON.stringify(handoff, null, 2)}\n`, 'utf8'),
    writeFile(pastePath, formatPasteText(handoff), 'utf8'),
    writeFile(reportPath, formatGateReport(handoff, gateReport), 'utf8')
  ]);

  console.log(`Generated: ${handoffPath}`);
  console.log(`Paste text: ${pastePath}`);
  console.log(`Gate report: ${reportPath}`);
  console.log(`Gates: ${Object.entries(gateReport.gates).map(([k, v]) => `${k}=${v ? 'PASS' : 'FAIL'}`).join(' ')}`);

  if (!gateReport.safeToIngest) {
    console.error('Blocked by safety gate G-H6 (secret detected or critical error).');
    process.exit(2);
  }

  if (args.pushUrl) {
    const token = process.env.EVG_TOKEN || '';
    if (!token) {
      console.error('EVG_TOKEN environment variable is required when using --push.');
      process.exit(1);
    }
    const endpoint = `${args.pushUrl.replace(/\/+$/u, '')}/api/integrations/evg/handoff`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(handoff)
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      console.error(`Push failed (${response.status}):`, JSON.stringify(result));
      process.exit(1);
    }
    console.log(`Pushed to Hook Lab: id=${result.id} projectId=${result.projectId} duplicate=${Boolean(result.duplicate)}`);
  }
}

main().catch((error) => {
  console.error(error?.message || error);
  process.exit(1);
});

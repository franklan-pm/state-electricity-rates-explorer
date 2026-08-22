/**
 * Pre-fetches the full live EIA dataset (all 51 states + DC + US average) at build
 * time and writes it to public/demo-data.json, so the deployed GitHub Pages demo
 * needs zero client-side API calls and never exposes an API key to visitors.
 *
 * Run with: EIA_API_KEY=... npm run generate-demo-data
 * Re-run periodically (see .github/workflows/deploy.yml's schedule trigger) to
 * keep the demo current — this file is git-ignored, not committed.
 */
import { writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { fetchBulkData, fetchAllCapabilities } from '../src/lib/eiaData.ts';

const apiKey = process.env.EIA_API_KEY;
if (!apiKey) {
  console.error('EIA_API_KEY environment variable is required.');
  process.exit(1);
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(__dirname, '../public');
const outFile = path.join(outDir, 'demo-data.json');

async function main() {
  console.log('Fetching bulk retail-sales / gas price / generation-mix / bill data for all states…');
  const bulk = await fetchBulkData(apiKey!);
  console.log(`  → ${bulk.years.length} years (${bulk.years[0]}–${bulk.years[bulk.years.length - 1]}), ${Object.keys(bulk.retail).length} areas.`);

  console.log('Fetching generating-capacity (capability) data for all states, one batched request…');
  const capability = await fetchAllCapabilities(apiKey!);
  console.log(`  → ${Object.keys(capability).length} areas.`);

  const payload = { generatedAt: new Date().toISOString(), bulk, capability };
  const json = JSON.stringify(payload);

  await mkdir(outDir, { recursive: true });
  await writeFile(outFile, json, 'utf-8');
  console.log(`Wrote ${outFile} (${(json.length / 1024 / 1024).toFixed(2)} MB).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

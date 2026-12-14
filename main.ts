// Hand-in program for Emberfall Tactics.
//
// The grader runs this file from the repository root. It stages the static
// game and its screenshots into the output folder, then asks the kit's
// dossier builder to describe them. Locally, point MAKEFUN_OUTPUT_DIR at a
// scratch folder to preview exactly what the grader will receive:
//   MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const destination = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Mirror the two payload folders, tolerating a missing screenshots folder so
// the dossier step can report that problem in its own words.
mkdirSync(destination, { recursive: true });
cpSync(join(repoRoot, 'game'), join(destination, 'game'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(destination, 'screenshots'), { recursive: true });
} else {
  mkdirSync(join(destination, 'screenshots'), { recursive: true });
}

// The caps mirror the scorer's gate: at most four screenshots of 256 KiB,
// a bounded game tree, and a dossier text budget.
const gateCaps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossierBytes = buildDossier(destination, gateCaps);
  writeFileSync(join(destination, 'dossier.json'), dossierBytes);
  console.log(`dossier.json written (${dossierBytes.length} bytes)`);
} catch (problem) {
  if (problem instanceof DossierError) {
    console.error(`entry refused by the dossier builder: ${problem.message}`);
    process.exitCode = 1;
  } else {
    throw problem;
  }
}

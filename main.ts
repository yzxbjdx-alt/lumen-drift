// main.ts — Lumen Drift's hand-in program (Node 22, standard library only).
//
// It copies this repository's game/ and screenshots/ beside it into the
// output directory (/output in the grader, MAKEFUN_OUTPUT_DIR anywhere else)
// and writes /output/dossier.json with buildDossier from the kit's vendored
// vendor/makefun-game.ts, so the judge reads exactly the game that ships.
//
// Run it locally to check the entry before submitting:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Run it twice and compare the two outputs: both runs must be byte-identical.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's caps for this bounty, from the competition's rules: the dossier
// text is capped at 160 KiB, at most 4 screenshots of 256 KiB each, game/
// at most 993 files and directories and 48 MiB, paths at most 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function listTree(dir: string): string[] {
  const found: string[] = [];
  const walk = (rel: string) => {
    for (const entry of readdirSync(join(dir, rel), { withFileTypes: true })) {
      const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
      found.push(path);
      if (entry.isDirectory()) walk(path);
    }
  };
  walk('');
  return found.sort();
}

function main(): void {
  mkdirSync(outDir, { recursive: true });
  cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
  mkdirSync(join(outDir, 'screenshots'), { recursive: true });
  if (existsSync(join(repoRoot, 'screenshots'))) {
    cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
  }

  let dossier: Uint8Array;
  try {
    dossier = buildDossier(outDir, caps);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`main.ts: dossier refused: ${err.message}`);
      console.error('game/ holds:');
      for (const p of listTree(join(outDir, 'game'))) {
        console.error(`  game/${p} (${statSync(join(outDir, 'game', p)).size} bytes)`);
      }
      console.error('screenshots/ holds:');
      for (const p of listTree(join(outDir, 'screenshots'))) {
        console.error(`  screenshots/${p} (${statSync(join(outDir, 'screenshots', p)).size} bytes)`);
      }
      process.exitCode = 1;
      return;
    }
    throw err;
  }
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  console.log(`main.ts: wrote ${join(outDir, 'dossier.json')} (${dossier.byteLength} bytes)`);
}

main();

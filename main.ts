// Emberfall — Survive the Wilds: the entry program (Node 22, standard library only).
// One job: hand the game in. It copies game/ and screenshots/ from this repository
// into /output and writes /output/dossier.json with the kit's vendored buildDossier
// library, exactly as the gate rebuilds it. The game itself is plain static files a
// desktop browser loads offline (game/index.html and its ES modules, no library and
// no network request); the 4 screenshots in screenshots/ are the cover images.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Hand the game in: the whole game/ tree, then the screenshots, then the dossier.
mkdirSync(outDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

// The scorer's own caps (reference/gate.json): text_max_bytes shapes the dossier's
// bytes; the rest refuse an entry the scorer would refuse (more than 4 screenshots
// or one over 256 KiB; more than 993 files in game/ or 48 MiB of game files in all,
// or a path under game/ over 1000 bytes — game/ counts beside /output's own
// 1000-entry cap, its screenshots/ and dossier.json).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; print every one and exit 1. The grader
  // keeps a run's output from you, so a local run (above) is where you read this
  // before you submit.
  console.error(dossierRefusalReport(outDir, caps, err));
  process.exitCode = 1;
}

// ---- reporting buildDossier refusals, in full (buildDossier stops at the first) ----

/** Every refusal buildDossier would make of the handed-in tree, one line each. */
function findRefusals(dir: string, caps: DossierCaps): string[] {
  const problems: string[] = [];
  const fmt = (v: number): string => v.toLocaleString('en-US');
  const gameDir = join(dir, 'game');
  const shotsDir = join(dir, 'screenshots');

  const isDir = (p: string): boolean => {
    try {
      return lstatSync(p).isDirectory();
    } catch {
      return false;
    }
  };
  const readDir = (p: string, shown: string): import('node:fs').Dirent[] => {
    try {
      return readdirSync(p, { withFileTypes: true });
    } catch {
      problems.push(`dossier: ${shown} cannot be read`);
      return [];
    }
  };

  // game/: walk the whole tree the way buildDossier does — every file, directory
  // and link is an entry, and the files' sizes are summed.
  const maxEntries = caps.game_max_files ?? Infinity;
  const maxBytes = caps.game_max_bytes ?? Infinity;
  const maxPath = caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES;
  if (!isDir(gameDir)) {
    problems.push('dossier: game/ is missing or not a directory (it is a directory of static files, its index.html at its root)');
  } else {
    let entries = 0;
    let totalBytes = 0;
    let indexBytes: number | undefined;
    let indexIsDir = false;
    const perTop = new Map<string, number>();
    const longPaths: string[] = [];
    const walk = (rel: string): void => {
      const abs = rel === '' ? gameDir : join(gameDir, rel);
      for (const e of readDir(abs, rel === '' ? 'game/' : `game/${rel}/`)) {
        const relPath = rel === '' ? e.name : `${rel}/${e.name}`;
        const shown = `game/${relPath}`;
        const pathBytes = Buffer.byteLength(relPath);
        if (pathBytes > maxPath) {
          longPaths.push(`dossier cap: ${shown} is a path of ${fmt(pathBytes)} bytes (max ${fmt(maxPath)})`);
        }
        entries++;
        const top = relPath.split('/')[0]!;
        perTop.set(top, (perTop.get(top) ?? 0) + 1);
        const st = lstatSync(join(gameDir, relPath));
        if (st.isDirectory()) {
          if (relPath === 'index.html') indexIsDir = true;
          walk(relPath);
        } else if (st.isFile()) {
          totalBytes += st.size;
          if (relPath === 'index.html') indexBytes = st.size;
        } else {
          problems.push(`dossier: ${shown} is a symbolic link or special file (game/ holds plain files and directories only)`);
        }
      }
    };
    walk('');
    problems.push(...longPaths.slice(0, 5));
    if (longPaths.length > 5) {
      problems.push(`dossier cap: ... and ${fmt(longPaths.length - 5)} more paths under game/ over ${fmt(maxPath)} bytes`);
    }
    if (entries > maxEntries) {
      const most = [...perTop.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([t, c]) => `game/${t}/ (${fmt(c)})`);
      problems.push(`dossier cap: game/ has ${fmt(entries)} files and directories (max ${fmt(maxEntries)})${most.length > 0 ? `; the most in ${most.join(', ')}` : ''}`);
    }
    if (totalBytes > maxBytes) {
      problems.push(`dossier cap: game/'s files come to ${fmt(totalBytes)} bytes (max ${fmt(maxBytes)})`);
    }
    if (indexIsDir) problems.push('dossier: game/index.html is a directory, not the page');
    else if (indexBytes === undefined) problems.push(`dossier: game/index.html is missing (the page a browser opens, at game/'s root)`);
    else if (indexBytes > INDEX_HTML_MAX_BYTES) problems.push(`dossier cap: game/index.html is ${fmt(indexBytes)} bytes (max ${fmt(INDEX_HTML_MAX_BYTES)})`);
  }

  // screenshots/: its plain files whose names do not start with '.', in name order,
  // as buildDossier reads them.
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!isDir(shotsDir)) {
    problems.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
  } else {
    const shots = readDir(shotsDir, 'screenshots/')
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) problems.push('dossier: screenshots/ holds no image (the first by name is the cover)');
    if (shots.length > maxShots) problems.push(`dossier cap: screenshots/ has ${fmt(shots.length)} files (max ${fmt(maxShots)}): ${shots.join(', ')}`);
    const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      const p = join(shotsDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        problems.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      }
      const shotBytes = lstatSync(p).size;
      if (shotBytes > maxShotBytes) problems.push(`dossier cap: screenshots/${name} is ${fmt(shotBytes)} bytes (max ${fmt(maxShotBytes)})`);
      const head = Buffer.alloc(8);
      const fd = openSync(p, 'r');
      try {
        readSync(fd, head, 0, 8, 0);
      } finally {
        closeSync(fd);
      }
      if (!head.equals(pngMagic) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
        problems.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images: keep a file such as shots.json beside it)`);
      }
    }
  }
  return problems;
}

/** What main.ts prints on stderr when buildDossier refuses: every refusal found, then buildDossier's own words. */
function dossierRefusalReport(dir: string, caps: DossierCaps, err: Error): string {
  let found: string[] = [];
  try {
    found = findRefusals(dir, caps);
  } catch {
    // A file that went away mid-walk: buildDossier's own words below still name what it refused.
  }
  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}

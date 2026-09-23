// Regenerate every app icon asset from assets/branding/video-studio-icon.svg.
//
// The SVG is drawn on Apple's 1024 icon grid (an 824 px squircle with a 100 px
// margin for the shadow). Outputs:
//   assets/branding/video-studio-icon.icns      macOS app icon (electron-builder mac.icon)
//   assets/branding/video-studio-icon-mac.png   1024 px padded PNG, the Dock icon in dev
//   public/video-studio-icon.png                512 px full-bleed squircle: Windows/Linux
//                                               icon, favicon and the in-app BrandMark
// Rendering uses Remotion's cached chrome-headless-shell; sips and iconutil make it
// macOS-only. Usage: npm run icon:build
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync, copyFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = join(ROOT, 'assets/branding/video-studio-icon.svg');
const ICNS = join(ROOT, 'assets/branding/video-studio-icon.icns');
const MAC_PNG = join(ROOT, 'assets/branding/video-studio-icon-mac.png');
const FLAT_PNG = join(ROOT, 'public/video-studio-icon.png');

function findChrome() {
  const cache = join(ROOT, 'node_modules/.remotion/chrome-headless-shell');
  const dirs = (dir) => (existsSync(dir) ? readdirSync(dir, { withFileTypes: true }) : [])
    .filter((entry) => entry.isDirectory()).map((entry) => join(dir, entry.name));
  for (const platform of dirs(cache)) {
    for (const build of dirs(platform)) {
      const bin = join(build, 'chrome-headless-shell');
      if (existsSync(bin)) return bin;
    }
  }
  throw new Error('chrome-headless-shell not found under node_modules/.remotion; run one Remotion render (npm run dev → export) first');
}

const chrome = findChrome();
const work = mkdtempSync(join(tmpdir(), 'video-studio-icon-'));
try {
  const render = (svgPath, out) => {
    execFileSync(chrome, [
      '--headless', '--disable-gpu', '--hide-scrollbars', '--default-background-color=00000000',
      '--window-size=1024,1024', `--screenshot=${out}`, pathToFileURL(svgPath).href,
    ], { stdio: 'ignore' });
    if (!existsSync(out)) throw new Error(`render failed: ${svgPath}`);
  };
  const sips = (input, size, out) => execFileSync('sips', ['-z', String(size), String(size), input, '--out', out], { stdio: 'ignore' });

  const padded = join(work, 'padded.png');
  render(SOURCE, padded);
  // Full bleed: crop the viewBox to the squircle so Windows/Linux/web icons fill their canvas.
  const flatSvg = join(work, 'flat.svg');
  writeFileSync(flatSvg, readFileSync(SOURCE, 'utf8').replace('viewBox="0 0 1024 1024"', 'viewBox="100 100 824 824"'));
  const flat = join(work, 'flat.png');
  render(flatSvg, flat);

  const iconset = join(work, 'icon.iconset');
  mkdirSync(iconset);
  for (const size of [16, 32, 128, 256, 512]) {
    sips(padded, size, join(iconset, `icon_${size}x${size}.png`));
    sips(padded, size * 2, join(iconset, `icon_${size}x${size}@2x.png`));
  }
  execFileSync('iconutil', ['-c', 'icns', '-o', ICNS, iconset]);
  copyFileSync(padded, MAC_PNG);
  sips(flat, 512, FLAT_PNG);
  console.log('icon:build wrote assets/branding/video-studio-icon.icns, assets/branding/video-studio-icon-mac.png, public/video-studio-icon.png');
} finally {
  rmSync(work, { recursive: true, force: true });
}

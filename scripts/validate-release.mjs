/**
 * @fileoverview Validates release bundles, archives, download metadata, and URLs.
 * @module scripts/validate-release
 */

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const projectRoot = resolve(import.meta.dirname, '..');
const packageName = JSON.parse(readFileSync(join(projectRoot, 'package.json'), 'utf8'))
  .name.split('/')
  .pop();
const packageRoot = resolve(projectRoot, process.argv[2] || `dist/${packageName}`);
const archiveRoot = resolve(projectRoot, process.argv[3] || 'dist/release-artifacts');
const bundleRoot = join(packageRoot, 'dist');

const packageJson = JSON.parse(readFileSync(join(projectRoot, 'package.json'), 'utf8'));
const { name, version } = packageJson;
const lockfile = JSON.parse(readFileSync(join(projectRoot, 'package-lock.json'), 'utf8'));
const stagedPackage = JSON.parse(readFileSync(join(packageRoot, 'package.json'), 'utf8'));

function readJsrManifest(directory) {
  return JSON.parse(
    readFileSync(join(directory, 'jsr.jsonc'), 'utf8')
      .replace(/^\s*\/\/.*$/gm, '')
      .replace(/,\s*([}\]])/g, '$1')
  );
}

const jsrConfig = readJsrManifest(projectRoot);
const stagedJsr = readJsrManifest(packageRoot);
for (const [label, manifest] of [
  ['npm lockfile', lockfile],
  ['npm lockfile root', lockfile.packages['']],
  ['staged npm package', stagedPackage],
  ['JSR manifest', jsrConfig],
  ['staged JSR manifest', stagedJsr],
]) {
  if (manifest?.name !== name || manifest.version !== version) {
    throw new Error(`${label} must match ${name}@${version}.`);
  }
}

const expectedExports = [
  '.',
  './metrics',
  './debug',
  './caret',
  './webaudio',
  './parallel',
  './keystroke',
  './extchars',
  './stats',
];
const formats = ['js', 'min.js', 'cjs', 'mjs', 'esm.js', 'esm.min.js'];
const requiredBundles = expectedExports.flatMap((entry) => {
  const stem = entry === '.' ? packageName : `${packageName}-${entry.slice(2)}`;
  return formats.flatMap((format) => [`${stem}.${format}`, `${stem}.${format}.map`]);
});
const files = existsSync(bundleRoot) ? readdirSync(bundleRoot) : [];
const missingBundles = requiredBundles.filter((file) => !files.includes(file));
const nestedArchives = files.filter((file) => file.endsWith('.zip') || file.endsWith('.tar.gz'));
const archiveFiles = existsSync(archiveRoot) ? readdirSync(archiveRoot) : [];
const expectedArchives = [`${packageName}-${version}.zip`, `${packageName}-${version}.tar.gz`];

if (missingBundles.length) {
  throw new Error(
    `Release artifact validation failed: missing bundles [${missingBundles.join(', ')}].`
  );
}

if (nestedArchives.length) {
  throw new Error(
    `Package staging must not contain nested release archives: ${nestedArchives.join(', ')}.`
  );
}

const missingArchives = expectedArchives.filter((file) => !archiveFiles.includes(file));
if (missingArchives.length) {
  throw new Error(
    `Release artifact validation failed: missing archives [${missingArchives.join(', ')}].`
  );
}

for (const exportName of expectedExports) {
  const packageExport = packageJson.exports[exportName];
  if (!packageExport?.types || !existsSync(resolve(packageRoot, packageExport.types))) {
    throw new Error(`Package export ${exportName} requires an existing types condition.`);
  }
  if (
    !jsrConfig.exports[exportName] ||
    stagedJsr.exports[exportName] !== jsrConfig.exports[exportName] ||
    !existsSync(resolve(packageRoot, jsrConfig.exports[exportName]))
  ) {
    throw new Error(`JSR export ${exportName} requires an existing source target.`);
  }
  const jsrSource = readFileSync(resolve(packageRoot, jsrConfig.exports[exportName]), 'utf8');
  const typeDirective = `/* @ts-self-types="./${packageExport.types.split('/').pop()}" */`;
  if (!jsrSource.startsWith(typeDirective)) {
    throw new Error(`JSR export ${exportName} must reference its declaration with @ts-self-types.`);
  }
}

const downloadsPagePath = join(projectRoot, 'docs/content/downloads.md');
if (existsSync(downloadsPagePath)) {
  const downloadsPage = readFileSync(downloadsPagePath, 'utf8');
  for (const marker of ['Release Packages', 'Distribution Archives', 'CDN Direct Links']) {
    if (!downloadsPage.includes(marker)) {
      throw new Error(`Downloads page is missing metadata section: ${marker}`);
    }
  }
}

const releaseDataPath = join(projectRoot, 'docs/data/releases.json');
if (existsSync(releaseDataPath)) {
  const releaseData = JSON.parse(readFileSync(releaseDataPath, 'utf8'));
  if (!Array.isArray(releaseData.versions)) {
    throw new Error('Release metadata must contain a versions array.');
  }
  for (const version of releaseData.versions) {
    if (!version.version || !version.release_url || !Array.isArray(version.assets)) {
      throw new Error('Each release metadata entry requires version, release_url, and assets.');
    }
    for (const asset of version.assets) {
      if (!asset.name || !/^https:\/\//.test(asset.url)) {
        throw new Error(`Invalid release asset URL for ${version.version}.`);
      }
    }
  }
}

console.log(
  `Release validation passed: ${requiredBundles.length} required bundles, ${expectedArchives.length} archives, and ${expectedExports.length} typed exports.`
);

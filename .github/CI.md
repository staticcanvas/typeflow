# TypeFlow CI and publishing

The canonical repository is `staticcanvas/typeflow`. Open pull requests from
`develop` to `main`. The package name is `@staticcanvas/typeflow` on npm and JSR.
Vite stages the registry package at `dist/typeflow`, and Hugo serves the site at
`https://staticcanvas.github.io/typeflow/`.

## Pipeline parity

| Original GitLab job | GitHub Actions replacement |
| --- | --- |
| `lint`, `test` | Independent lint and unit checks on PRs, pushes to `develop` and `main`, release tags, and manual runs. |
| `e2e` | The same desktop and 360 px Chromium suite against built Hugo pages and a real Pagefind index. The Playwright container matches the lockfile. Failure reports and traces are retained for seven days. |
| `build`, `validate:release` | Locked installs, all eight bundle families with six formats and source maps, the existing gzip budget, separate ZIP and tar.gz browser archives, version and typed exports checks, npm pack validation, isolated JSR publish and documentation checks, and a production-subpath Hugo and Pagefind build. The GitLab utility syntax check left with those utilities. |
| `coverage` | Release-tag coverage with a required Codecov OIDC upload of `coverage/lcov.info`, flagged `unit`. |
| `deploy:generic`, `generate:generic:release:metadata`, `release:gitlab` | GitHub Releases carries 96 bundle/map files, both archives, the original checked-in release notes, the two compatibility JSON files, and `SHA256SUMS` (102 assets). The release body retains registry links, both CDNs, and the browser and ESM examples. |
| `deploy:npm:auto`, `publish:jsr:auto` | The same validated staging directory publishes through trusted npm and JSR workflows. A confirmed existing version is skipped on rerun. |
| `pages` | Hugo and Pagefind build after successful `main` pushes. The deployment consumes the Pages artifact and Downloads uses the currently published GitHub releases. |
| `generate-runtime-badge` | The README links to the Actions status badge. Run durations are available on the Actions run page. |

## Release preparation

Keep the npm manifest, both npm lockfile version fields, and `jsr.jsonc` aligned.
Preview release documentation with `npm run release:docs:preview -- -ReleaseVersion <version>`.
Apply it alongside the canonical changelog before committing release docs. The
wrapper protects the GitHub README headers and normalizes TypeFlow commit URLs
emitted by older Rivet. Hugo consumes the committed schema-v2 changelog data.

A release runs only for a pushed tag of the form `v0.34.4-release`. The leading
`v` is optional. Any tag build metadata after `-release` must match the npm version.
The tag job waits for lint, unit, browser, build and coverage checks. It verifies
the downloaded package, publishes from `dist/typeflow`, then creates or resumes
a draft GitHub release by ID. A new draft becomes public after all assets upload.
On reruns, confirmed matching assets are kept and incomplete uploads are replaced.

Historical imported releases keep their original tags and attachments. The
imported `v0.34.1-release` has seven attachments. Its historical asset backfill
is separate from a new release. After a tag publishes, check that the next
successful `main` deployment includes it on Downloads.

## Hosted configuration

| Service | Setting |
| --- | --- |
| GitHub Pages | Publishing source **GitHub Actions**, with `main` allowed in the `github-pages` environment. |
| GitHub Actions | Required PR checks are `lint`, `unit`, `browser`, and `Build and validate release`. The `release` environment must allow the release-tag convention. |
| npm | Trusted publisher owner `staticcanvas`, repository `typeflow`, workflow `ci.yml`, environment `release`. Enable direct publish close to the first authorized release. |
| JSR | The repository is linked to `staticcanvas/typeflow`. Set **Package Settings → Readme Source → Readme** for the public Overview. |
| Codecov | Enable the GitHub `staticcanvas/typeflow` repository and confirm OIDC upload during the first authorized release run. |

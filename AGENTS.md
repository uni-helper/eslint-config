# @uni-helper/eslint-config

Wraps `@antfu/eslint-config` with uni-app adaptations: relaxed Vue naming rules, platform globals, and JSON key sorting for `manifest.json` / `pages.json` / `theme.json`.

## Project

- **Language/runtime:** TypeScript, `"type": "module"`, ESM-only output. `.node-version` sets Node 26 for development. The package publishes no `engines` field.
- **Toolchain:** tsdown (build), vitest (test), `@antfu/eslint-config` (lint with `type: 'lib'`), and pnpm 12.31.0 (set in `packageManager`).
- **Package:** `@uni-helper/eslint-config`. Entry `.` exports default `uniHelper()` and named `uniHelper`, with `dist/index.mjs` and `dist/index.d.mts`.
- **Peer deps:** `eslint ^10.0.0` and `@antfu/eslint-config ^11.0.0`. Both live in `peerDependencies` and `devDependencies` only. The README compatibility table records older pairings from published `peerDependencies`.
- **Workspace:** `pnpm-workspace.yaml` defines no `packages:` glob. It sets `catalog:` versions, trust policy, `shellEmulator`, and `catalogMode: prefer`. The repository root is the published package.

## Commands

```bash
pnpm build       # tsdown → dist/ (ESM + dts) — required before test
pnpm dev         # tsdown --watch
pnpm test        # vitest (fixture-driven; spawns the repo-local eslint binary)
pnpm typecheck   # tsc --noEmit
pnpm lint        # eslint .
pnpm lint:fix    # eslint . --fix
pnpm release     # bumpp — bumps the version, commits, tags, and pushes; the tag triggers .github/workflows/release.yml
```

CI (`.github/workflows/ci.yml`) runs build → lint → test → typecheck on Node 22/24/26 × ubuntu/macos/windows.

## Release

- Never edit `version` in `package.json` by hand. Only `bumpp` writes it.
- `pnpm release` runs `bumpp` with no `bump.config.ts`. It asks for the next version, writes it, commits `chore: release v{version}`, creates tag `v{version}`, and pushes commit and tag.
- A pushed `v*` tag runs `.github/workflows/release.yml`: `pnpx changelogithub` creates the GitHub Release, then `pnpm publish --access public --no-git-checks` publishes to npm. `prepublishOnly` runs `pnpm build`, so `dist/` is fresh. The workflow sets `id-token: write` and has no npm token, so publishing uses npm trusted publishing (OIDC) through pnpm 12.
- Before releasing a minor, add the README 兼容性 row for the version `bumpp` will write. Do not change the version field to match it.

## Architecture

| Module | Role |
|---|---|
| `src/index.ts` | Entry: `uniHelper(options, ...userConfigs)`. Reads `uni` / `uniJson` (both default `true`), composes configs into antfu's `antfu()` and returns the flat config array. Copies the caller's options and never writes back to them |
| `src/types.ts` | `OptionsConfig` = antfu's `OptionsConfig` + `uni` / `uniJson` (boolean or overrides object); re-declares `vue` to add the `files` key antfu's `vue()` accepts but does not type |
| `src/configs/uni.ts` | Vue rules for uni-app: turns off component-name / event-name casing rules, special-cases `singleline-html-element-content-newline` to ignore `<text>`, disables the two TypeScript rules whose fixes UTS rejects, and adds the `.uvue` globals block. Also exports `UNI_SFC_EXTS` / `GLOB_UNI_SFC` (`.nvue`, `.uvue`) and `UNI_TS_EXTS` / `GLOB_UNI_UTS` (`.uts`), which `src/index.ts` feeds into antfu's Vue and TypeScript configs |
| `src/configs/globals.ts` | Platform globals (`uni`, `wx`, `my`, `tt`, `qq`, `dd`, `ks`, …) as a plain flat-config block |
| `src/configs/sortManifestJson.ts` / `sortPagesJson.ts` / `sortThemeJson.ts` | `jsonc/sort-keys` encoding uni-app's documented key order. Keys outside each list stay unchecked, so new uni-app keys never cause a false error |
| `test/fixtures.test.ts` | Copies `fixtures/input` into a temp dir, generates an `eslint.config.js` that imports the built package, runs `eslint --fix`, and file-snapshots every result against `fixtures/output/<case>` |
| `test/uvue-globals.test.ts` | Drives the ESLint API with `typescript: false` to check the `.uvue` globals block (inclusion, scoping to `.uvue`, and that `no-undef` still fires for unknown names). The fixture suite cannot express this: its `.uvue` samples use `lang="uts"`, which espree cannot parse |
| `test/options.test.ts` | ESLint-API cases for option handling: `jsonc: false` must build, `uniJson: false` keeps jsonc checks but drops sorting, `manifest.json` follows the documented order, the caller's options object is not mutated, and the platform globals reach `no-undef` |

### Behavior notes

- **nvue / uvue / uts:** antfu's Vue config hardcodes `files: [GLOB_VUE]` and ignores `componentExts`. `src/index.ts` appends `.nvue` and `.uvue` to `vue.files` (deduplicated with `Set`) and adds `.nvue`, `.uvue`, and `.uts` to `componentExts`. All three extensions apply only when `uni` is enabled. Fixtures `page.nvue`, `page.uvue`, and `util.uts` verify these paths.
- **UTS rule switches:** `uni-helper/uts/rules` turns off `ts/consistent-type-definitions` and `ts/prefer-as-const` for `.uts` and `.uvue` when TypeScript support is active. UTS rejects both rule fixes. Non-`vue/` rules in `uni.overrides` also apply to `uni-helper/uts/rules`.
- **`.uvue` globals:** `uni-helper/uvue/globals` registers composition-API page lifecycles and UTS platform objects for `**/*.uvue`. They affect linting only when TypeScript support is off (`no-undef` active).
- **Block order:** `vue/block-order` keeps antfu's default (`<script>` before `<template>`). Do not override it.
- **Config order:** All built-in configs (`globals()`, JSON sorters, `uni()`) run before `userConfigs`, so user configs can override built-in globals and rules. `globals()` always loads even when `uni: false`.
- **`uniJson` and `jsonc`:** `uniJson: false` disables only JSON key sorting and keeps jsonc checks active. `jsonc: false` disables both jsonc checks and key sorting.
- **TypeScript detection:** `src/index.ts` mirrors antfu's TypeScript auto-detection (`typescript` option, else `isPackageExists('typescript') || isPackageExists('@typescript/native-preview')`). When TypeScript support is off, `uniHelper()` adds `**/*.uts` to `ignores` and omits `uni-helper/uts/rules`.
- **Smart detection:** When `@uni-helper/vite-plugin-uni-manifest` or `@uni-helper/vite-plugin-uni-pages` is installed, `uniHelper()` adds the matching JSON file to `ignores` and skips its sorter. `uniHelper()` never mutates the caller's options object and extends both array and function `ignores`. `theme.json` sorting depends only on `uniJson`.
- Tests execute the built `dist/` (the generated config imports `@uni-helper/eslint-config`, which resolves to `dist/`), so run `pnpm build` after changing `src/` before expecting test results to move.

## Conventions

- **Linting:** @antfu/eslint-config `type: 'lib'`, no Prettier; `fixtures/` is ignored.
- **Comments:** English, concise, explain the "why".
- **Testing:** fixture-driven for rule output. Add a case file under `fixtures/input`, run the suite, review the produced snapshots in `fixtures/output/{json,uni,overrides}`, and commit them as the expected state. Unchanged files snapshot as `// unchanged`. Behavior the fixtures cannot express goes through the ESLint API in `test/`; `test/options.test.ts` follows that pattern.
- **Branches:** `feat/xxx`, `fix/xxx`, `docs/xxx`; Conventional Commits format.
- **Versioning:** each minor line pairs with specific `eslint` / `@antfu/eslint-config` peer ranges; when changing peer deps, add a row to the README 兼容性 table for the next release.

import type { ConfigNames, TypedFlatConfigItem } from '@antfu/eslint-config'
import type { Linter } from 'eslint'
import type { FlatConfigComposer } from 'eslint-flat-config-utils'
import type { Awaitable, OptionsConfig } from './types'
import { antfu, GLOB_VUE } from '@antfu/eslint-config'
import { isPackageExists } from 'local-pkg'
import { GLOB_UNI_SFC, globals, sortManifestJson, sortPagesJson, sortThemeJson, uni, UNI_SFC_EXTS, UNI_TS_EXTS } from './configs'

export * from './types'

export function uniHelper(
  // `files` and `ignores` are omitted like antfu does: `files` must not sit in the
  // shared options, and `ignores` is read from antfu's `OptionsConfig` type.
  options: OptionsConfig & Omit<TypedFlatConfigItem, 'files' | 'ignores'> = {},
  ...userConfigs: Awaitable<TypedFlatConfigItem | TypedFlatConfigItem[] | FlatConfigComposer<any, any> | Linter.Config[]>[]
): FlatConfigComposer<TypedFlatConfigItem, ConfigNames> {
  const {
    uni: uniOptions = true,
    uniJson: uniJsonOptions = true,
    ...antfuOptions
  } = options

  // `false` disables; an overrides object implies enabled.
  // Sorting needs the jsonc plugin, which antfu drops with `jsonc: false`.
  const enableUni = uniOptions !== false
  const enableUniJson = uniJsonOptions !== false && antfuOptions.jsonc !== false
  const uniOverrides = typeof uniOptions === 'boolean'
    ? {}
    : uniOptions.overrides
  const uniJsonOverrides = typeof uniJsonOptions === 'boolean'
    ? {}
    : uniJsonOptions.overrides

  // A generated file gets no lint at all. `uniJson: false` only turns off
  // sorting, so those files keep the normal jsonc checks.
  const uniIgnores: string[] = []
  if (isPackageExists('@uni-helper/vite-plugin-uni-manifest'))
    uniIgnores.push('**/manifest.json')
  else if (enableUniJson)
    userConfigs.unshift(sortManifestJson({ overrides: uniJsonOverrides }))

  if (isPackageExists('@uni-helper/vite-plugin-uni-pages'))
    uniIgnores.push('**/pages.json')
  else if (enableUniJson)
    userConfigs.unshift(sortPagesJson({ overrides: uniJsonOverrides }))

  // `.uts` holds TypeScript syntax only. Without the TypeScript config it falls
  // to the JavaScript parser and fails, so it is skipped like the README says.
  if (enableUni && antfuOptions.typescript === false)
    uniIgnores.push('**/*.uts')

  // Copy the caller's options: `uniHelper()` must not change the object it gets.
  // Reusing one options object across calls would otherwise grow `ignores`,
  // `vue.files` and `componentExts` on every call. antfu also takes `ignores`
  // as a function, so both forms are extended instead of replaced.
  const { ignores: userIgnores } = antfuOptions
  const finalOptions: OptionsConfig & Omit<TypedFlatConfigItem, 'files' | 'ignores'> = {
    ...antfuOptions,
    ignores: typeof userIgnores === 'function'
      ? originals => [
        ...userIgnores(originals),
        ...uniIgnores,
      ]
      : [
          ...(userIgnores ?? []),
          ...uniIgnores,
        ],
  }

  if (enableUniJson)
    userConfigs.unshift(sortThemeJson({ overrides: uniJsonOverrides }))

  if (enableUni) {
    // Force enable vue
    finalOptions.vue = finalOptions.vue || true

    const vueOptions = typeof finalOptions.vue === 'object'
      ? finalOptions.vue
      : {}
    // antfu's Vue config hardcodes `files: [GLOB_VUE]`; its `componentExts`
    // never reaches it, so the extension globs have to be injected here
    finalOptions.vue = {
      ...vueOptions,
      files: [
        ...(vueOptions.files ?? [GLOB_VUE]),
        ...GLOB_UNI_SFC,
      ],
    }
    // `componentExts` feeds the TypeScript config's files globs and
    // `extraFileExtensions`: it gives `.nvue` / `.uvue` the TypeScript parser and
    // rules, and is the only thing that makes `.uts` match a config at all.
    finalOptions.componentExts = [
      ...new Set([
        ...(finalOptions.componentExts ?? []),
        ...UNI_SFC_EXTS,
        ...UNI_TS_EXTS,
      ]),
    ]

    userConfigs.unshift(uni({ overrides: uniOverrides }))
  }

  userConfigs.push(globals())

  return antfu(finalOptions, ...userConfigs)
}

export default uniHelper

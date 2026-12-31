import type { ConfigNames, TypedFlatConfigItem } from '@antfu/eslint-config'
import type { Linter } from 'eslint'
import type { FlatConfigComposer } from 'eslint-flat-config-utils'
import type { Awaitable, OptionsConfig } from './types'
import { antfu, GLOB_VUE } from '@antfu/eslint-config'
import { isPackageExists } from 'local-pkg'
import { GLOB_UNI_SFC, globals, sortManifestJson, sortPagesJson, sortThemeJson, uni, UNI_SFC_EXTS, UNI_TS_EXTS } from './configs'

export * from './types'

export function uniHelper(
  // Omit `files` and `ignores` like antfu: `files` cannot sit in shared options,
  // and `ignores` comes from antfu's `OptionsConfig`.
  options: OptionsConfig & Omit<TypedFlatConfigItem, 'files' | 'ignores'> = {},
  ...userConfigs: Awaitable<TypedFlatConfigItem | TypedFlatConfigItem[] | FlatConfigComposer<any, any> | Linter.Config[]>[]
): FlatConfigComposer<TypedFlatConfigItem, ConfigNames> {
  const {
    uni: uniOptions = true,
    uniJson: uniJsonOptions = true,
    ...antfuOptions
  } = options

  // `false` disables the feature; an overrides object enables it.
  // JSON sorting requires the jsonc plugin, which antfu disables when `jsonc: false`.
  const enableUni = uniOptions !== false
  const enableUniJson = uniJsonOptions !== false && antfuOptions.jsonc !== false
  // Mirror antfu's TypeScript auto-detection so projects without TypeScript also skip `.uts`.
  const enableTypeScript = antfuOptions.typescript ?? (isPackageExists('typescript') || isPackageExists('@typescript/native-preview'))
  const uniOverrides = typeof uniOptions === 'boolean'
    ? {}
    : uniOptions.overrides
  const uniJsonOverrides = typeof uniJsonOptions === 'boolean'
    ? {}
    : uniJsonOptions.overrides

  // Collect built-in configs first so user configs can override them.
  const uniConfigs: TypedFlatConfigItem[][] = [
    globals(),
  ]
  const uniIgnores: string[] = []

  // Generated files get no lint. `uniJson: false` only disables sorting and keeps jsonc checks.
  if (isPackageExists('@uni-helper/vite-plugin-uni-manifest'))
    uniIgnores.push('**/manifest.json')
  else if (enableUniJson)
    uniConfigs.push(sortManifestJson({ overrides: uniJsonOverrides }))

  if (isPackageExists('@uni-helper/vite-plugin-uni-pages'))
    uniIgnores.push('**/pages.json')
  else if (enableUniJson)
    uniConfigs.push(sortPagesJson({ overrides: uniJsonOverrides }))

  if (enableUniJson)
    uniConfigs.push(sortThemeJson({ overrides: uniJsonOverrides }))

  // `.uts` files use TypeScript syntax only. Without TypeScript support they fall
  // back to the JavaScript parser and fail, so add them to ignores.
  if (enableUni && !enableTypeScript)
    uniIgnores.push('**/*.uts')

  // Copy the caller's options so repeated calls with the same object do not mutate it.
  // Extend both array and function forms of `ignores`.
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

  if (enableUni) {
    // Enable Vue support when uni rules are active.
    finalOptions.vue = finalOptions.vue || true

    const vueOptions = typeof finalOptions.vue === 'object'
      ? finalOptions.vue
      : {}
    // antfu's Vue config hardcodes `files: [GLOB_VUE]` and ignores `componentExts`,
    // so append `.nvue` and `.uvue` globs here.
    finalOptions.vue = {
      ...vueOptions,
      files: [
        ...new Set([
          ...(vueOptions.files ?? [GLOB_VUE]),
          ...GLOB_UNI_SFC,
        ]),
      ],
    }
    // `componentExts` feeds the TypeScript config globs and `extraFileExtensions`.
    // It enables TypeScript parsing for `.nvue`, `.uvue`, and `.uts`.
    finalOptions.componentExts = [
      ...new Set([
        ...(finalOptions.componentExts ?? []),
        ...UNI_SFC_EXTS,
        ...UNI_TS_EXTS,
      ]),
    ]

    uniConfigs.push(uni({
      overrides: uniOverrides,
      typescript: Boolean(enableTypeScript),
    }))
  }

  return antfu(finalOptions, ...uniConfigs, ...userConfigs)
}

export default uniHelper

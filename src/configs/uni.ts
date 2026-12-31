import type { OptionsOverrides, TypedFlatConfigItem } from '../types'
import { GLOB_VUE } from '@antfu/eslint-config'

// uni-app uses .nvue and .uvue SFCs, which antfu's Vue config does not include.
export const UNI_SFC_EXTS = ['nvue', 'uvue']

export const GLOB_UNI_SFC = UNI_SFC_EXTS.map(ext => `**/*.${ext}`)

// Standalone .uts files use TypeScript syntax only, so they need the TypeScript config.
export const UNI_TS_EXTS = ['uts']

export const GLOB_UNI_UTS = UNI_TS_EXTS.map(ext => `**/*.${ext}`)

// uni-app x injects these globals into .uvue scripts.
// They only affect linting when TypeScript support is off, because `no-undef` runs in that mode.
// Sources: https://doc.dcloud.net.cn/uni-app-x/page.html and https://doc.dcloud.net.cn/uni-app-x/uts/
const UVUE_GLOBALS = {
  UTSAndroid: 'readonly',
  UTSHarmony: 'readonly',
  UTSJSONObject: 'readonly',
  UTSiOS: 'readonly',
  onAddToFavorites: 'readonly',
  onBackPress: 'readonly',
  onInit: 'readonly',
  onLoad: 'readonly',
  onNavigationBarButtonTap: 'readonly',
  onNavigationBarSearchInputChanged: 'readonly',
  onNavigationBarSearchInputClicked: 'readonly',
  onNavigationBarSearchInputConfirmed: 'readonly',
  onPageHide: 'readonly',
  onPageScroll: 'readonly',
  onPageShow: 'readonly',
  onPullDownRefresh: 'readonly',
  onReachBottom: 'readonly',
  onReady: 'readonly',
  onResize: 'readonly',
  onShareAppMessage: 'readonly',
  onShareTimeline: 'readonly',
  onTabItemTap: 'readonly',
  onUnload: 'readonly',
} as const

export interface OptionsUniConfig extends OptionsOverrides {
  typescript?: boolean
}

export function uni(options: OptionsUniConfig = {}): TypedFlatConfigItem[] {
  const {
    overrides = {},
    typescript = true,
  } = options

  // Apply non-Vue overrides to UTS rules so `uni.overrides` works on .uvue and .uts.
  const utsOverrides: TypedFlatConfigItem['rules'] = Object.fromEntries(
    Object.entries(overrides).filter(([rule]) => !rule.startsWith('vue/')),
  )

  return [
    {
      files: [GLOB_VUE, ...GLOB_UNI_SFC],
      name: 'uni-helper/vue/rules',
      rules: {
        // Origin
        // 'vue/component-name-in-template-casing': ['error', 'PascalCase'],
        // 'vue/component-options-name-casing': ['error', 'PascalCase'],
        // 'vue/custom-event-name-casing': ['error', 'camelCase'],

        // For uni-app
        'vue/component-name-in-template-casing': 'off',
        'vue/component-options-name-casing': 'off',
        'vue/custom-event-name-casing': 'off',
        'vue/singleline-html-element-content-newline': [
          'error',
          {
            externalIgnores: ['text'],
          },
        ],

        ...overrides,
      },
    },
    ...(typescript
      ? [
          {
            files: ['**/*.uvue', ...GLOB_UNI_UTS],
            name: 'uni-helper/uts/rules',
            rules: {
              // UTS rejects both rule fixes: object literals require `type`, and UTS does not support `as const`.
              // https://doc.dcloud.net.cn/uni-app-x/uts/uts_diff_ts.html
              'ts/consistent-type-definitions': 'off' as const,
              'ts/prefer-as-const': 'off' as const,

              ...utsOverrides,
            },
          },
        ]
      : []),
    {
      files: ['**/*.uvue'],
      name: 'uni-helper/uvue/globals',
      languageOptions: {
        globals: UVUE_GLOBALS,
      },
    },
  ]
}

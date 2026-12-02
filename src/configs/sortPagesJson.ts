import type { OptionsOverrides, TypedFlatConfigItem } from '../types'

// Key order from https://uniapp.dcloud.net.cn/collocation/pages.html
const PAGES_KEYS = [
  'pages',
  'condition',
  'globalStyle',
  'tabBar',
  'easycom',
  'topWindow',
  'leftWindow',
  'rightWindow',
  'subPackages',
  'preloadRule',
  'workers',
  'uniIdRouter',
  'entryPagePath',
]

export function sortPagesJson(options: OptionsOverrides = {}): TypedFlatConfigItem[] {
  const {
    overrides = {},
  } = options

  return [
    {
      files: ['**/pages.json'],
      name: 'uni-helper/sort-pages-json/rules',
      rules: {
        'jsonc/sort-keys': [
          'error',
          {
            order: PAGES_KEYS,
            pathPattern: '^$',
          },
        ],

        ...overrides,
      },
    },
  ]
}

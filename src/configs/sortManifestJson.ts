import type { OptionsOverrides, TypedFlatConfigItem } from '../types'

// Key order from https://uniapp.dcloud.net.cn/collocation/manifest.html
// plus the pinned keys of the uni-app x schema. Keys not listed here are not
// checked, so new uni-app keys never cause a false error.
const MANIFEST_KEYS = [
  'name',
  'appid',
  'description',
  'locale',
  'fallbackLocale',
  'versionName',
  'versionCode',
  'transformPx',
  'networkTimeout',
  'debug',
  'uniStatistics',
  'sassImplementationName',
  'app-plus',
  'app-harmony',
  'h5',
  'quickapp',
  'mp-weixin',
  'mp-alipay',
  'mp-baidu',
  'mp-toutiao',
  'mp-lark',
  'mp-qq',
  'mp-kuaishou',
  'mp-xhs',
  'mp-harmony',
]

export function sortManifestJson(options: OptionsOverrides = {}): TypedFlatConfigItem[] {
  const {
    overrides = {},
  } = options

  return [
    {
      files: ['**/manifest.json'],
      name: 'uni-helper/sort-manifest-json/rules',
      rules: {
        'jsonc/sort-keys': [
          'error',
          // root
          {
            order: MANIFEST_KEYS,
            pathPattern: '^$',
          },
          // network timeout
          {
            order: [
              'request',
              'connectSocket',
              'uploadFile',
              'downloadFile',
            ],
            pathPattern: '^networkTimeout$',
          },
          // app-plus
          {
            order: [
              'splashscreen',
              'screenOrientation',
              'modules',
              'distribute',
              'nvueCompiler',
              'nvueStyleCompiler',
              'renderer',
              'nvueLaunchMode',
              'nvue',
              'optimization',
              'runmode',
              'uniStatistics',
              'webView',
            ],
            pathPattern: '^app-plus$',
          },
        ],

        ...overrides,
      },
    },
  ]
}

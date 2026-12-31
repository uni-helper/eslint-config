import type { TypedFlatConfigItem } from '@antfu/eslint-config'

// uni-app platform globals. Register them as read-only so `no-undef` allows them.
const UNI_GLOBALS = {
  dd: 'readonly', // https://open.dingtalk.com/
  jd: 'readonly', // https://mp.jd.com/
  ks: 'readonly', // https://mp.kuaishou.com/
  my: 'readonly', // https://opendocs.alipay.com/mini
  plus: 'readonly', // http://www.html5plus.org/doc/h5p.html
  qh: 'readonly', // https://mp.360.cn/
  qq: 'readonly', // https://q.qq.com/
  swan: 'readonly', // https://smartprogram.baidu.com/docs
  tt: 'readonly', // https://developer.open-douyin.com/ https://open.feishu.cn/
  uni: 'readonly', // https://uniapp.dcloud.net.cn/
  uniCloud: 'readonly', // https://uniapp.dcloud.net.cn
  weex: 'readonly', // https://weex.apache.org/
  wx: 'readonly', // https://developers.weixin.qq.com/miniprogram/dev/framework/
  xhs: 'readonly', // https://miniapp.xiaohongshu.com/
} as const

export function globals(): TypedFlatConfigItem[] {
  return [
    {
      name: 'uni-helper/globals',
      languageOptions: {
        globals: UNI_GLOBALS,
      },
    },
  ]
}

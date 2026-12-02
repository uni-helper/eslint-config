import uniHelper from '@uni-helper/eslint-config'
import { ESLint } from 'eslint'
import { it } from 'vitest'

// The fixture suite needs a fixed input tree. These cases assert option
// handling and rule output, so they lint text in memory instead.
async function lintText(options: Parameters<typeof uniHelper>[0], code: string, filePath: string, fix = false) {
  const eslint = new ESLint({
    overrideConfigFile: true,
    overrideConfig: await uniHelper(options),
    fix,
  })
  const [result] = await eslint.lintText(code, { filePath })
  return result
}

function ruleIds(messages: { ruleId?: string | null }[]) {
  return messages.map(message => message.ruleId)
}

it('builds a config when jsonc support is off', async ({ expect }) => {
  // antfu drops the jsonc plugin with `jsonc: false`; a sort config that still
  // names `jsonc/*` rules makes ESLint throw on the missing plugin.
  const result = await lintText({ jsonc: false }, '{ "name": "a" }\n', 'manifest.json')
  expect(result.messages.filter(message => message.fatal)).toEqual([])
})

it('keeps jsonc checks when uniJson is off', async ({ expect }) => {
  const manifest = await lintText({ uniJson: false }, '{ "name": "a", "name": "b" }\n', 'manifest.json')
  expect(ruleIds(manifest.messages)).toContain('jsonc/no-dupe-keys')

  const pages = await lintText({ uniJson: false }, '{ "tabBar": {}, "pages": [] }\n', 'pages.json')
  expect(ruleIds(pages.messages)).not.toContain('jsonc/sort-keys')
})

it('sorts keys by default', async ({ expect }) => {
  const pages = await lintText({}, '{ "tabBar": {}, "pages": [] }\n', 'pages.json')
  expect(ruleIds(pages.messages)).toContain('jsonc/sort-keys')
})

it('orders the keys listed in the uni-app docs', async ({ expect }) => {
  const code = '{\n  "name": "a",\n  "networkTimeout": {},\n  "transformPx": false\n}\n'
  // `transformPx` and `locale` move only when the sorter lists them.
  expect(ruleIds((await lintText({}, code, 'manifest.json')).messages)).toContain('jsonc/sort-keys')

  const fixed = await lintText({}, code, 'manifest.json', true)
  expect(fixed.output).toBe('{\n  "name": "a",\n  "transformPx": false,\n  "networkTimeout": {}\n}\n')
})

it('does not change the caller options object', async ({ expect }) => {
  const options = {
    ignores: ['mine/**'],
    uniJson: false,
  } satisfies Parameters<typeof uniHelper>[0]
  const snapshot = structuredClone(options)
  uniHelper(options)
  uniHelper(options)
  expect(options).toEqual(snapshot)
})

it('registers the uni-app platform globals', async ({ expect }) => {
  const result = await lintText({ typescript: false }, 'wx.request({})\nuniCloud.callFunction({})\n', 'a.js')
  expect(ruleIds(result.messages)).not.toContain('no-undef')
})

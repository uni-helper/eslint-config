import type { TypedFlatConfigItem } from '@uni-helper/eslint-config'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import uniHelper from '@uni-helper/eslint-config'
import { ESLint } from 'eslint'
import { x } from 'tinyexec'
import { it } from 'vitest'

const DIST_ENTRY_URL = pathToFileURL(resolve('dist/index.mjs')).href
const ESLINT_API_URL = pathToFileURL(resolve('node_modules/eslint/lib/api.js')).href

// Lint text in memory for option behavior that the fixture tree cannot express.
async function lintText(
  options: Parameters<typeof uniHelper>[0],
  code: string,
  filePath: string,
  fix = false,
  ...userConfigs: TypedFlatConfigItem[]
) {
  const eslint = new ESLint({
    overrideConfigFile: true,
    overrideConfig: await uniHelper(options, ...userConfigs),
    fix,
  })
  const [result] = await eslint.lintText(code, { filePath })
  return result
}

async function runInTempProject(script: string, packages: string[] = []) {
  const dir = await mkdtemp(join(tmpdir(), 'uni-helper-eslint-'))
  try {
    for (const pkg of packages) {
      const pkgDir = join(dir, 'node_modules', pkg)
      await mkdir(pkgDir, { recursive: true })
      await writeFile(join(pkgDir, 'package.json'), JSON.stringify({ name: pkg, version: '0.0.0' }))
    }

    const result = await x(process.execPath, [
      '--input-type=module',
      '-e',
      script,
    ], {
      nodeOptions: { cwd: dir },
      throwOnError: true,
    })
    return JSON.parse(result.stdout.trim())
  }
  finally {
    await rm(dir, { recursive: true, force: true })
  }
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

it('lets user configs override the platform globals', async ({ expect }) => {
  const result = await lintText(
    { typescript: false },
    'wx.request({})\n',
    'a.js',
    false,
    {
      languageOptions: {
        globals: { wx: 'off' },
      },
    },
  )
  expect(ruleIds(result.messages)).toContain('no-undef')
})

it('applies uni overrides to UTS rules on .uvue and .uts', async ({ expect }) => {
  const options: Parameters<typeof uniHelper>[0] = {
    uni: {
      overrides: {
        'ts/consistent-type-definitions': ['error', 'interface'],
      },
    },
  }

  const uvue = await lintText(
    options,
    '<script setup lang="uts">\ntype Item = { id: number }\nconst item: Item = { id: 1 }\n</script>\n\n<template>\n  <view>{{ item.id }}</view>\n</template>\n',
    'page.uvue',
  )
  expect(ruleIds(uvue.messages)).toContain('ts/consistent-type-definitions')

  const uts = await lintText(
    options,
    'type Item = { id: number }\nexport const item: Item = { id: 1 }\n',
    'util.uts',
  )
  expect(ruleIds(uts.messages)).toContain('ts/consistent-type-definitions')
})

it('deduplicates vue.files when callers include uni SFC globs', async ({ expect }) => {
  const configs = await uniHelper({
    vue: {
      files: ['**/*.vue', '**/*.nvue'],
    },
  })
  const vueRules = configs.find(config => config.name === 'antfu/vue/rules')
  expect(vueRules?.files).toEqual(['**/*.vue', '**/*.nvue', '**/*.uvue'])
})

it('skips .uts when TypeScript is not installed', async ({ expect }) => {
  const output = await runInTempProject(`
    import uniHelper from ${JSON.stringify(DIST_ENTRY_URL)}
    import { ESLint } from ${JSON.stringify(ESLINT_API_URL)}

    const configs = await uniHelper()
    const eslint = new ESLint({
      overrideConfigFile: true,
      overrideConfig: configs,
    })
    const [uts] = await eslint.lintText('type Greeting = { name: string }\\nexport const g: Greeting = { name: "hi" }\\n', { filePath: 'util.uts' })
    console.log(JSON.stringify({
      hasUtsRules: configs.some(config => config.name === 'uni-helper/uts/rules'),
      fatal: uts.messages.filter(message => message.fatal).length,
      ignored: uts.messages.some(message => message.message.includes('File ignored')),
    }))
  `)

  expect(output).toEqual({
    hasUtsRules: false,
    fatal: 0,
    ignored: true,
  })
})

it('ignores generated manifest.json and pages.json when the uni Vite plugins exist', async ({ expect }) => {
  const output = await runInTempProject(`
    import uniHelper from ${JSON.stringify(DIST_ENTRY_URL)}
    import { ESLint } from ${JSON.stringify(ESLINT_API_URL)}

    const configs = await uniHelper({ typescript: false })
    const eslint = new ESLint({
      overrideConfigFile: true,
      overrideConfig: configs,
    })
    const [manifest] = await eslint.lintText('{ "name": "a", "name": "b" }\\n', { filePath: 'manifest.json' })
    const [pages] = await eslint.lintText('{ "tabBar": {}, "pages": [] }\\n', { filePath: 'pages.json' })
    const [theme] = await eslint.lintText('{ "dark": {}, "light": {} }\\n', { filePath: 'theme.json' })
    console.log(JSON.stringify({
      manifestIgnored: manifest.messages.some(message => message.message.includes('File ignored')),
      pagesIgnored: pages.messages.some(message => message.message.includes('File ignored')),
      themeRules: theme.messages.map(message => message.ruleId),
    }))
  `, [
    '@uni-helper/vite-plugin-uni-manifest',
    '@uni-helper/vite-plugin-uni-pages',
  ])

  expect(output.manifestIgnored).toBe(true)
  expect(output.pagesIgnored).toBe(true)
  expect(output.themeRules).toContain('jsonc/sort-keys')
})

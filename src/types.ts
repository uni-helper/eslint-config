import type { OptionsConfig as AntfuOptionsConfig, OptionsOverrides, OptionsVue } from '@antfu/eslint-config'

export type { Awaitable, OptionsOverrides, TypedFlatConfigItem } from '@antfu/eslint-config'

export interface OptionsUni extends OptionsOverrides {}

export interface OptionsUniJson extends OptionsOverrides {}

export interface OptionsConfig extends AntfuOptionsConfig {
  uni?: boolean | OptionsUni
  uniJson?: boolean | OptionsUniJson
  // antfu's `OptionsVue` omits `files`, but `vue()` reads it at runtime.
  // `uniHelper()` appends the `.nvue` and `.uvue` globs to it.
  vue?: boolean | (OptionsVue & { files?: string[] })
}

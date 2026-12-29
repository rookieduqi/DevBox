import type { Component } from 'vue'
import JsonToolView from './json/JsonToolView.vue'
import TimestampToolView from './timestamp/TimestampToolView.vue'
import CodecToolView from './codec/CodecToolView.vue'
import HashToolView from './hash/HashToolView.vue'
import RegexToolView from './regex/RegexToolView.vue'
import DiffToolView from './diff/DiffToolView.vue'

// Only statically reviewed pages are eligible for a matching catalog entry.
export const toolPages: ReadonlyMap<string, Component> = new Map<string, Component>([
  ['json', JsonToolView],
  ['timestamp', TimestampToolView],
  ['encoding', CodecToolView],
  ['hash', HashToolView],
  ['regex', RegexToolView],
  ['diff', DiffToolView]
])

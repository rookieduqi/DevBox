<script setup lang="ts">
import AppIcon from './AppIcon.vue'
import type { Theme } from '../composables/useSettings'

defineProps<{ theme: Theme; collapsed: boolean; busy: boolean; message: string; favoriteCount: number; recentCount: number; favoriteLoaded: boolean }>()
defineEmits<{ theme: [choice: Theme]; collapse: [collapsed: boolean]; favorites: []; clear: [] }>()
const themes = [
  { id: 'light', title: '浅色', icon: 'sun' },
  { id: 'dark', title: '深色', icon: 'moon' },
] as const
</script>

<template>
  <section class="settings-view" aria-labelledby="settings-title">
    <header>
      <h1 id="settings-title">设置</h1>
      <span role="status" class="save-state">
        <template v-if="busy">正在同步本地偏好…</template>
        <template v-else-if="!message"><AppIcon name="check" :size="15" />更改自动保存到本机</template>
      </span>
    </header>
    <h2>外观</h2>
    <div class="themes" role="group" aria-label="主题">
      <button v-for="choice in themes" :key="choice.id" class="theme-card" :data-preview="choice.id"
        type="button" :aria-pressed="theme === choice.id" @click="theme !== choice.id && $emit('theme', choice.id)">
        <span class="sample" aria-hidden="true">
          <span class="sample-nav"><i /><i /><i /></span>
          <span class="sample-page"><i /><i /><i /></span>
        </span>
        <span class="theme-title">
          <AppIcon :name="choice.icon" :size="16" />{{ choice.title }}
          <AppIcon v-if="theme === choice.id" class="selected" name="check" :size="17" />
        </span>
      </button>
    </div>
    <div class="setting-row">
      <div><strong>桌面导航栏</strong><p>窄窗口使用抽屉，恢复宽窗口后沿用此选择。</p></div>
      <div class="sidebar-choice" role="group" aria-label="桌面导航栏">
        <button type="button" :aria-pressed="!collapsed" @click="collapsed && $emit('collapse', false)">展开</button>
        <button type="button" :aria-pressed="collapsed" @click="!collapsed && $emit('collapse', true)">折叠</button>
      </div>
    </div>
    <div class="setting-row"><strong>界面语言</strong><span>简体中文</span></div>
    <h2>数据与隐私</h2>
    <div class="setting-row"><strong>我的收藏</strong><button type="button" class="text-action" @click="$emit('favorites')">查看收藏{{ favoriteLoaded ? '（' + favoriteCount + '）' : '' }}</button></div>
    <div class="setting-row"><strong>本次会话的最近使用</strong><button type="button" class="text-action" :disabled="!recentCount" @click="$emit('clear')">清空记录</button></div>
    <div class="privacy">
      <AppIcon name="shield-check" :size="19" />
      <p>工具在本机离线运行。保存主题、桌面导航栏偏好和收藏工具 ID，输入和结果在切换页面或退出时清除。复制的内容由系统剪贴板管理。</p>
    </div>
  </section>
</template>

<style scoped>
.settings-view { max-width: 820px; margin: 0 auto; padding: 28px 32px 32px; font-size: 14px; line-height: 1.6; }
header, .setting-row, .theme-title, .save-state, .privacy { display: flex; align-items: center; gap: 8px; }
header, .setting-row { flex-wrap: wrap; justify-content: space-between; }
h1, p { margin: 0; }
h2 { font-size: 15px; margin: 24px 0 12px; }
p, .save-state, .setting-row > span { color: var(--color-text-muted); font-size: 13px; }
.save-state .app-icon, .privacy .app-icon, .selected { color: var(--color-accent); }
.themes { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; margin-bottom: 6px; }
button { background: transparent; color: var(--color-text); cursor: pointer; border-radius: 8px; }
.theme-card { padding: 8px; border: 1px solid var(--color-border); }
.theme-card:hover { border-color: var(--color-text-muted); }
.theme-card[aria-pressed=true] { border-color: var(--color-accent); box-shadow: inset 0 0 0 1px var(--color-accent); }
.theme-title { padding: 10px 5px 2px; }
.selected { margin-left: auto; }
.sample { display: grid; grid-template-columns: 27% 1fr; height: 110px; border: 1px solid var(--color-border); border-radius: 4px; overflow: hidden; }
[data-preview=light] .sample { --paper: #fff; --side: #f1f3f6; --bar: #d8dee5; --ink: #697584; --mark: #087c68; }
[data-preview=dark] .sample { --paper: #1c1e21; --side: #15171a; --bar: #383e47; --ink: #a6afb9; --mark: #61dfbf; }
.sample-nav, .sample-page { display: grid; align-content: start; background: var(--side); gap: 10px; padding: 16px 14%; }
.sample-page { background: var(--paper); padding: 22px 10%; border-top: 16px solid var(--side); }
.sample i { height: 6px; border-radius: 2px; background: var(--bar); }
.sample-nav i:first-child { background: var(--mark); height: 11px; }
.sample-page i:first-child { background: var(--ink); width: 46%; height: 8px; }
.sample-page i:last-child { width: 72%; }
.setting-row { padding: 18px 0; border-bottom: 1px solid var(--color-border); }
.setting-row p { margin-top: 3px; }
.sidebar-choice { display: flex; padding: 3px; gap: 4px; border-radius: 8px; background: var(--color-surface-muted); }
.sidebar-choice button { padding: 5px 18px; border: 0; border-radius: 5px; }
.sidebar-choice button[aria-pressed=true] { color: var(--color-accent); background: var(--color-page); font-weight: 600; }
.privacy { align-items: start; padding: 14px 16px; background: var(--color-surface); border-radius: 8px; gap: 10px; }
.privacy .app-icon { margin-top: 1px; }
@media (max-width: 760px) {
  .settings-view { padding: 18px 16px; }
  .themes { gap: 10px; }
  .sample { height: 90px; }
}
</style>

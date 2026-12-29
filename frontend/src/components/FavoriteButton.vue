<script setup lang="ts">
import AppIcon from './AppIcon.vue'
defineProps<{ name: string; selected: boolean; disabled: boolean }>()
</script>
<template>
  <button type="button" class="icon-button favorite-button" :disabled="disabled" :aria-pressed="selected"
    :aria-label="(selected ? '取消收藏' : '收藏') + name" :title="(selected ? '取消收藏' : '收藏') + name">
    <AppIcon name="star" />
  </button>
</template>

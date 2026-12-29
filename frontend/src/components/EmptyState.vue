<script setup lang="ts">
import AppIcon from './AppIcon.vue'

withDefaults(defineProps<{ title: string; description: string }>(), {
  title: '当前没有内容',
  description: '没有可显示的内容。'
})
</script>

<template>
  <section class="state-panel empty-state" role="status">
    <div class="state-icon"><AppIcon name="circle" :size="22" /></div>
    <h2>{{ title }}</h2>
    <p>{{ description }}</p>
  </section>
</template>

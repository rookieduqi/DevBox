<script setup lang="ts">
defineProps<{ label?: string }>()
</script>

<template>
  <section class="state-panel loading-state" role="status" aria-live="polite">
    <span class="loading-spinner" aria-hidden="true" />
    <span>{{ label || '正在加载…' }}</span>
  </section>
</template>

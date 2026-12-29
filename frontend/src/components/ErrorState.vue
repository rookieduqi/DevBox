<script setup lang="ts">
defineProps<{ title?: string; description?: string }>()
</script>

<template>
  <section class="state-panel error-state" role="alert">
    <div class="state-icon" aria-hidden="true">!</div>
    <h2>{{ title || '暂时无法完成操作' }}</h2>
    <p>{{ description || '请检查当前状态后重试。' }}</p>
  </section>
</template>

<script setup lang="ts">
import AppIcon from './AppIcon.vue'
import FavoriteButton from './FavoriteButton.vue'
import type { Tool } from '../tools/useToolNavigation'
defineProps<{ tools: readonly Tool[]; favorites: readonly string[]; disabled: boolean }>()
defineEmits<{ navigate: [route: string]; favorite: [id: string] }>()
</script>
<template>
  <div class="home-tools">
    <div v-for="tool in tools" :key="tool.id" class="tool-card">
      <button type="button" class="home-tool" :aria-label="tool.name" @click="$emit('navigate', tool.route)">
        <AppIcon :name="tool.icon" :size="24" />
        <strong>{{ tool.name }}</strong><span>{{ tool.description }}</span>
      </button>
      <FavoriteButton :name="tool.name" :selected="favorites.includes(tool.id)" :disabled="disabled"
        @click="$emit('favorite', tool.id)" />
    </div>
  </div>
</template>

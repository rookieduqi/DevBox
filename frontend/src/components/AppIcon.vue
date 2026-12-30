<script setup lang="ts">
type IconName = 'menu' | 'house' | 'circle' | 'x' | 'braces' | 'clock-3' | 'binary' | 'fingerprint' | 'regex' | 'diff' | 'copy' | 'trash' | 'check' | 'format' | 'minify'
  | 'history' | 'star' | 'search' | 'settings' | 'sun' | 'moon' | 'shield-check'
  | 'git-compare-arrows' | 'arrow-right-left' | 'chevron-up' | 'chevron-down'

withDefaults(defineProps<{ name: IconName; size?: number }>(), { size: 18 })

// Geometry is from the locally vendored Lucide 0.468.0 resource in docs/prototypes/icons.js.
</script>

<template>
  <svg
    class="app-icon"
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <template v-if="name === 'menu'">
      <path d="M3 12h18" /><path d="M3 18h18" /><path d="M3 6h18" />
    </template>
    <template v-else-if="name === 'history'"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" /><path d="M3 3v5h5" /><path d="M12 7v5l4 2" /></template>
    <template v-else-if="name === 'star'"><path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z" /></template>
    <template v-else-if="name === 'search'"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></template>
    <template v-else-if="name === 'settings'">
      <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" /><circle cx="12" cy="12" r="3" />
    </template>
    <template v-else-if="name === 'sun'">
      <circle cx="12" cy="12" r="4" /><path d="M12 2v2" /><path d="M12 20v2" /><path d="m4.93 4.93 1.41 1.41" /><path d="m17.66 17.66 1.41 1.41" /><path d="M2 12h2" /><path d="M20 12h2" /><path d="m6.34 17.66-1.41 1.41" /><path d="m19.07 4.93-1.41 1.41" />
    </template>
    <template v-else-if="name === 'moon'">
      <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
    </template>
    <template v-else-if="name === 'shield-check'">
      <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" /><path d="m9 12 2 2 4-4" />
    </template>
    <template v-else-if="name === 'git-compare-arrows'"><circle cx="5" cy="6" r="3" /><path d="M12 6h5a2 2 0 0 1 2 2v7" /><path d="m15 9-3-3 3-3" /><circle cx="19" cy="18" r="3" /><path d="M12 18H7a2 2 0 0 1-2-2V9" /><path d="m9 15 3 3-3 3" /></template>
    <template v-else-if="name === 'arrow-right-left'"><path d="m16 3 4 4-4 4" /><path d="M20 7H4" /><path d="m8 21-4-4 4-4" /><path d="M4 17h16" /></template>
    <template v-else-if="name === 'chevron-up'"><path d="m18 15-6-6-6 6" /></template>
    <template v-else-if="name === 'chevron-down'"><path d="m6 9 6 6 6-6" /></template>
    <template v-else-if="name === 'copy'">
      <rect width="14" height="14" x="8" y="8" rx="2" /><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
    </template>
    <template v-else-if="name === 'trash'">
      <path d="M3 6h18M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2M10 11v6M14 11v6" />
    </template>
    <template v-else-if="name === 'check'">
      <circle cx="12" cy="12" r="10" /><path d="m9 12 2 2 4-4" />
    </template>
    <path v-else-if="name === 'format'" d="M15 12H3M17 18H3M21 6H3" />
    <path v-else-if="name === 'minify'" d="M3 12h18M3 18h18M3 6h18" />
    <template v-else-if="name === 'house'">
      <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><polyline points="9 22 9 12 15 12 15 22" />
    </template>
    <template v-else-if="name === 'braces'">
      <path d="M8 3H7a2 2 0 0 0-2 2v5a2 2 0 0 1-2 2 2 2 0 0 1 2 2v5c0 1.1.9 2 2 2h1" />
      <path d="M16 21h1a2 2 0 0 0 2-2v-5c0-1.1.9-2 2-2a2 2 0 0 1-2-2V5a2 2 0 0 0-2-2h-1" />
    </template>
    <template v-else-if="name === 'binary'">
      <rect x="14" y="14" width="4" height="6" rx="2" /><rect x="6" y="4" width="4" height="6" rx="2" />
      <path d="M6 20h4M14 10h4M6 14h2v6M14 4h2v6" />
    </template>
    <template v-else-if="name === 'fingerprint'">
      <path d="M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4" /><path d="M14 13.12c0 2.38 0 6.38-1 8.88" />
      <path d="M8.5 12a3.5 3.5 0 0 1 7 0c0 5.25-.76 8.06-1.55 10" /><path d="M7 12a5 5 0 0 1 10 0c0 4.76-.39 7.48-1.21 9" />
      <path d="M5.5 12a6.5 6.5 0 0 1 13 0c0 3.43-.22 6.11-1 8" />
    </template>
    <template v-else-if="name === 'regex'">
      <path d="M17 3v10M12.67 5.5l8.66 5M12.67 10.5l8.66-5" />
      <path d="M9 17a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v2a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2v-2z" />
    </template>
    <template v-else-if="name === 'diff'">
      <path d="M12 3v14M5 10h14M5 21h14" />
    </template>
    <template v-else-if="name === 'circle' || name === 'clock-3'">
      <circle cx="12" cy="12" r="10" />
      <polyline v-if="name === 'clock-3'" points="12 6 12 12 16.5 12" />
    </template>
    <template v-else>
      <path d="M18 6 6 18" /><path d="m6 6 12 12" />
    </template>
  </svg>
</template>

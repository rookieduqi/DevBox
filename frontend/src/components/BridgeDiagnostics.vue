<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { Greet } from '../../wailsjs/go/main/App'

const props = defineProps<{ bridgeCall?: () => Promise<string> }>()
const status = ref('正在检查桌面桥接…')
const result = ref('')

const checkBridge = async () => {
  try {
    result.value = await (props.bridgeCall ? props.bridgeCall() : Greet('T001'))
    status.value = 'Go / Vue 桥接已连接'
  } catch {
    status.value = '桌面桥接不可用'
  }
}

onMounted(() => {
  void checkBridge()
})
</script>

<template>
  <section aria-label="内部桥接诊断">
    <p>{{ status }}</p>
    <output>{{ result }}</output>
  </section>
</template>

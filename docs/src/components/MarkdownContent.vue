<script setup lang="ts">
import { nextTick, onMounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { scrollToHash } from "../composables/scroll";

const props = defineProps<{ html: string }>();
const emit = defineEmits<{ rendered: [] }>();

const route = useRoute();
const root = ref<HTMLElement | null>(null);

async function afterRender() {
  await nextTick();
  emit("rendered");
  if (route.hash) scrollToHash(route.hash);
}

function onClick(event: MouseEvent) {
  const btn = (event.target as HTMLElement).closest<HTMLButtonElement>(
    "button.copy-btn[data-copy]",
  );
  if (!btn || !navigator.clipboard?.writeText) return;
  navigator.clipboard
    .writeText(btn.dataset.copy ?? "")
    .then(() => {
      btn.textContent = "✓ Copied";
      setTimeout(() => (btn.textContent = "Copy"), 2000);
    })
    .catch(() => {});
}

onMounted(afterRender);
watch(() => props.html, afterRender);
</script>

<template>
  <!-- eslint-disable-next-line vue/no-v-html -- trusted: our own repositories' READMEs -->
  <div ref="root" class="markdown-body" @click="onClick" v-html="html" />
</template>

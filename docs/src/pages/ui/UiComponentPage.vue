<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { scrollToHash } from "../../composables/scroll";
import { UI_SECTIONS, uiSectionById } from "./reference/sections-meta";

const props = defineProps<{ id: string }>();

const route = useRoute();
const host = ref<HTMLElement | null>(null);
const failed = ref(false);

async function render(id: string) {
  failed.value = false;
  try {
    // The live demos are large: load them only when a component page is opened.
    const reference = await import("./reference/sections.js");
    if (import.meta.env.DEV) {
      const ids = reference.SECTIONS.map((s: { id: string }) => s.id).join();
      if (ids !== UI_SECTIONS.map((s) => s.id).join()) {
        console.warn("[docs] sections-meta.ts is out of sync with reference/sections.js");
      }
    }
    if (props.id !== id || !host.value) return;
    const section = reference.buildSection(id);
    host.value.replaceChildren(...(section ? [section] : []));
    await nextTick();
    if (route.hash) scrollToHash(route.hash);
  } catch (error) {
    console.error(error);
    failed.value = true;
  }
}

watch(
  () => props.id,
  (id) => void render(id),
  { flush: "post", immediate: true },
);
onBeforeUnmount(() => host.value?.replaceChildren());

const meta = () => uiSectionById(props.id);
</script>

<template>
  <div class="ui-ref">
    <p v-if="failed" class="page-error">Could not load the {{ meta()?.title }} reference.</p>
    <div ref="host" />
  </div>
</template>

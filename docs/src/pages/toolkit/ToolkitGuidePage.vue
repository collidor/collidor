<script setup lang="ts">
import { computed } from "vue";
import { RouterLink } from "vue-router";
import PackageLinks from "../../components/PackageLinks.vue";
import { libraryById } from "../../content/libraries";
import { toolkitGuideSection } from "../../nav/toolkit";
import ToolkitGuide from "./ToolkitGuide.vue";

const props = defineProps<{ section: string }>();

const meta = computed(() => toolkitGuideSection(props.section));
const library = computed(() => libraryById(props.section));
</script>

<template>
  <article>
    <p v-if="library" class="guide-crumb">
      <RouterLink to="/toolkit">Toolkit</RouterLink> · Full reference:
      <RouterLink :to="library.path">{{ library.name }}</RouterLink>
    </p>
    <PackageLinks id="toolkit" name="@collidor/toolkit" />
    <ToolkitGuide v-if="meta" :section="props.section" />
  </article>
</template>

<style scoped>
.guide-crumb {
  font-size: 0.85rem;
  color: var(--ui-color-text-muted, oklch(0.78 0.02 260));
}
</style>

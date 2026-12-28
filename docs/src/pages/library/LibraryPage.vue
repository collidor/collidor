<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { RouterLink } from "vue-router";
import MarkdownContent from "../../components/MarkdownContent.vue";
import PackageLinks from "../../components/PackageLinks.vue";
import { libraryById, repoUrl } from "../../content/libraries";
import { loadReadme } from "../../content/readmes";
import { pageToc } from "../../composables/useToc";
import { renderMarkdown } from "../../utils/markdown";
import ToolkitGuide from "../toolkit/ToolkitGuide.vue";

const props = defineProps<{ libraryId: string }>();

const library = computed(() => libraryById(props.libraryId));
const html = ref("");
const status = ref<"loading" | "ready" | "error">("loading");

watch(
  () => props.libraryId,
  async (id) => {
    status.value = "loading";
    pageToc.value = [];
    try {
      if (libraryById(id)?.readmeIsStub) {
        // README is only a placeholder; the toolkit walkthrough is shown instead.
        html.value = "";
        status.value = "ready";
        return;
      }
      const source = await loadReadme(id);
      if (source === null) throw new Error("README not found");
      const rendered = renderMarkdown(source, repoUrl(id));
      html.value = rendered.html;
      pageToc.value = rendered.toc;
      status.value = "ready";
    } catch {
      status.value = "error";
    }
  },
  { immediate: true },
);

onBeforeUnmount(() => (pageToc.value = []));
</script>

<template>
  <article v-if="library">
    <div class="section-badge-row">
      <span class="ui-badge ui-badge--sm ui-badge--primary">Library</span>
      <span class="pkg-tag">{{ library.name }}</span>
    </div>
    <PackageLinks :id="library.id" :name="library.name" />

    <p v-if="status === 'loading'" class="page-loading">Loading…</p>
    <p v-else-if="status === 'error'" class="page-error">
      Could not load the README for {{ library.name }}. See
      <a :href="repoUrl(library.id)" target="_blank" rel="noopener noreferrer">the repository</a>.
    </p>
    <template v-else>
      <template v-if="library.readmeIsStub">
        <h1>{{ library.name }}</h1>
        <p class="lead">{{ library.summary }}</p>
      </template>
      <MarkdownContent v-else :html="html" />
    </template>

    <template v-if="library.toolkitGuide && status === 'ready'">
      <!-- Stub READMEs (observable-*) show the toolkit walkthrough inline. -->
      <ToolkitGuide v-if="library.readmeIsStub" :section="library.toolkitGuide" embedded />
      <p v-else class="guide-pointer">
        Live, runnable example for this library:
        <RouterLink :to="`/toolkit/${library.toolkitGuide}`"
          >Toolkit walkthrough → {{ library.name.replace("@collidor/", "") }}</RouterLink
        >
      </p>
    </template>
  </article>
</template>

<style scoped>
.guide-pointer {
  margin-top: 3em;
  padding-top: 1.236em;
  border-top: 1px solid var(--ui-color-border, oklch(0.25 0.02 260));
  color: var(--ui-color-text-muted, oklch(0.78 0.02 260));
}
</style>

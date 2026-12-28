<script setup lang="ts">
import { ref, watch } from "vue";
import { RouterView, useRoute } from "vue-router";
import SiteHeader from "../components/SiteHeader.vue";
import SiteSidebar from "../components/SiteSidebar.vue";

const route = useRoute();

/** Mobile only: the sidebar is an overlay opened from the header. */
const navOpen = ref(false);
watch(
  () => route.fullPath,
  () => (navOpen.value = false),
);
</script>

<template>
  <div class="docs-layout">
    <a class="skip-link" href="#main-content">Skip to content</a>
    <SiteHeader :nav-open="navOpen" @toggle-nav="navOpen = !navOpen" />

    <div class="docs-body" :class="{ 'docs-body--wide': route.meta.wide }">
      <SiteSidebar :open="navOpen" />

      <main
        id="main-content"
        class="docs-main"
        :class="{ 'docs-main--wide': route.meta.wide, 'docs-main--home': route.name === 'home' }"
        tabindex="-1"
      >
        <RouterView />
      </main>
    </div>

    <footer class="site-footer">
      <span
        >MIT licensed ·
        <a href="https://github.com/collidor" target="_blank" rel="noopener noreferrer"
          >github.com/collidor</a
        ></span
      >
    </footer>
  </div>
</template>

<script setup lang="ts">
import { npmUrl, repoUrl } from "../content/libraries";

defineProps<{ id: string; name: string }>();
</script>

<template>
  <div class="pkg-links">
    <a class="pkg-link" :href="repoUrl(id)" target="_blank" rel="noopener noreferrer">GitHub</a>
    <a class="pkg-link" :href="npmUrl(name)" target="_blank" rel="noopener noreferrer">npm</a>
    <a class="pkg-link" :href="`https://jsr.io/${name}`" target="_blank" rel="noopener noreferrer"
      >JSR</a
    >
  </div>
</template>

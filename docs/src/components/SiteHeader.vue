<script setup lang="ts">
import { RouterLink } from "vue-router";
import ThemePicker from "./ThemePicker.vue";
import { GITHUB_ORG } from "../content/libraries";

defineProps<{ navOpen?: boolean }>();
defineEmits<{ "toggle-nav": [] }>();
</script>

<template>
  <header class="docs-header">
    <div class="header-left">
      <button
        type="button"
        class="nav-toggle"
        :aria-expanded="navOpen"
        aria-controls="docs-sidebar"
        aria-label="Toggle navigation"
        @click="$emit('toggle-nav')"
      >
        <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
          <path
            d="M2 4.5h14M2 9h14M2 13.5h14"
            fill="none"
            stroke="currentColor"
            stroke-width="1.6"
            stroke-linecap="round"
          />
        </svg>
      </button>
      <RouterLink to="/" class="brand" aria-label="Collidor docs home">
        <svg class="brand-logo" viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
          <defs>
            <linearGradient id="logo-grad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#4ea388" />
              <stop offset="100%" stop-color="#b89052" />
            </linearGradient>
          </defs>
          <rect width="32" height="32" rx="8" fill="#181820" />
          <path
            d="M9 10h14v3H12v3h10a4 4 0 0 1 0 8H9v-3h11a1 1 0 0 0 0-2H12a3 3 0 0 1-3-3V10z"
            fill="url(#logo-grad)"
          />
        </svg>
        <span class="brand-name">Collidor</span>
      </RouterLink>
    </div>

    <div class="header-right">
      <a
        :href="GITHUB_ORG"
        target="_blank"
        rel="noopener noreferrer"
        class="nav-link github-btn"
        aria-label="Collidor on GitHub"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path
            fill-rule="evenodd"
            clip-rule="evenodd"
            d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
          />
        </svg>
        <span>GitHub</span>
      </a>
      <ThemePicker />
    </div>
  </header>
</template>

<script setup lang="ts">
import { RouterLink, useRoute } from "vue-router";
import { LIBRARIES } from "../content/libraries";

const route = useRoute();
</script>

<template>
  <section class="docs-section">
    <span class="ui-badge ui-badge--sm ui-badge--accent">404</span>
    <h1>Page not found</h1>
    <p class="lead">There is no page at <code>{{ route.fullPath }}</code>.</p>
    <p>Try one of the libraries:</p>
    <ul>
      <li v-for="lib in LIBRARIES" :key="lib.id">
        <RouterLink :to="lib.path">{{ lib.name }}</RouterLink>
      </li>
    </ul>
    <RouterLink to="/" class="btn btn-primary">Back to the start page</RouterLink>
  </section>
</template>

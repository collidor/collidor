<script setup lang="ts">
import { RouterLink } from "vue-router";
import { LIBRARIES, LIBRARY_GROUPS } from "../content/libraries";
</script>

<template>
  <div>
    <section class="home-hero">
      <span class="ui-badge ui-badge--primary">Documentation</span>
      <h1>The <span>@collidor</span> libraries</h1>
      <p class="lead">
        Small, composable TypeScript libraries for decoupled applications: commands, events,
        dependency injection, Result types, schema-first data structures and a Web Component UI kit.
        One site, one place to find every package.
      </p>
      <div class="home-actions">
        <RouterLink to="/struct/quickstart" class="btn btn-primary">Start with struct</RouterLink>
        <RouterLink to="/toolkit" class="btn">Explore the toolkit</RouterLink>
        <RouterLink to="/ui" class="btn">Browse UI components</RouterLink>
      </div>
    </section>

    <section v-for="group in LIBRARY_GROUPS" :key="group" class="lib-group">
      <h2>{{ group }}</h2>
      <div class="lib-grid">
        <RouterLink
          v-for="lib in LIBRARIES.filter((l) => l.group === group)"
          :key="lib.id"
          :to="lib.path"
          class="lib-card"
        >
          <span class="lib-card-name">{{ lib.name }}</span>
          <p class="lib-card-summary">{{ lib.summary }}</p>
        </RouterLink>
      </div>
    </section>
  </div>
</template>

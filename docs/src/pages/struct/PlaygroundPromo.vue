<script setup lang="ts">
import { RouterLink } from "vue-router";
</script>

<template>
  <div class="playground-promo-card">
    <div class="promo-text">
      <h3>⚡ Full-Screen Interactive Playground</h3>
      <p>
        Test and experiment with <code>@collidor/struct</code> in our expansive, full-screen schema
        workbench. Inspect live forms, test sample JSON inputs, and preview real-time JSON Schema
        &amp; SQL DDL conversions.
      </p>
    </div>
    <RouterLink to="/struct/playground" class="btn btn-primary">Launch Workbench →</RouterLink>
  </div>
</template>

<style scoped>
.playground-promo-card {
  background: linear-gradient(
    135deg,
    var(--ui-color-surface-elevated, oklch(0.18 0.025 260)) 0%,
    oklch(0.22 0.04 260) 100%
  );
  border: 1px solid var(--ui-color-primary-border, oklch(0.65 0.19 230 / 0.4));
  border-radius: var(--ui-radius-lg, 12px);
  padding: 1.618em 2em;
  margin: 3em 0 1em 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.618em;
}
.promo-text h3 {
  margin: 0 0 0.5em;
}
.promo-text p {
  margin: 0;
  color: var(--ui-color-text-muted, oklch(0.8 0.02 260));
}
.btn {
  flex-shrink: 0;
}
@media (max-width: 900px) {
  .playground-promo-card {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>

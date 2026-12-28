<script setup lang="ts">
import Playground from "./Playground.vue";
</script>

<template>
  <section class="playground-page">
    <div class="playground-intro">
      <h1>Live Interactive Workbench</h1>
      <p class="lead">
        Edit a <code>@collidor/struct</code> schema, validate payloads and inspect the generated
        form tree and JSON Schema in real time.
      </p>
    </div>
    <Playground :full-screen="true" />
  </section>
</template>

<style scoped>
.playground-intro {
  margin-bottom: 1em;
}
.playground-intro h1 {
  margin-top: 0;
}
.playground-intro .lead {
  margin-bottom: 0.5em;
}
</style>

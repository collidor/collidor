<script setup lang="ts">
import { THEMES, currentTheme, setTheme } from "../composables/useTheme";
</script>

<template>
  <div class="theme-picker">
    <label for="theme-select" class="theme-label">Theme</label>
    <select
      id="theme-select"
      class="theme-select"
      :value="currentTheme"
      aria-label="Theme"
      @change="setTheme(($event.target as HTMLSelectElement).value)"
    >
      <option v-for="t in THEMES" :key="t.id" :value="t.id">{{ t.label }}</option>
    </select>
  </div>
</template>

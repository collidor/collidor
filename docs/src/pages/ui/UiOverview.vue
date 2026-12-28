<script setup lang="ts">
import { RouterLink } from "vue-router";
import CodeBlock from "../../components/CodeBlock.vue";
import PackageLinks from "../../components/PackageLinks.vue";
import { UI_GROUP_ORDER, UI_SECTIONS, formatUiTag } from "./reference/sections-meta";

const groups = UI_GROUP_ORDER.map((name) => ({
  name,
  items: UI_SECTIONS.filter((s) => s.group === name),
})).filter((g) => g.items.length > 0);

const usage = `import '@collidor/ui' // registers every <ui-*> custom element (lit is a peer dependency)
import '@collidor/ui/tokens.css' // design tokens (OKLCH colours, Golden Ratio spacing)`;

const usageExtras = `// Self-contained build that bundles lit (no peer dependency needed)
import '@collidor/ui/bundle'

// Tag-name + typed addEventListener typings for ui-* events (types only,
// e.g. in a .d.ts file or tsconfig "types"; never a runtime import)
/// <reference types="@collidor/ui/globals" />

// Not in the package "exports" map but shipped under src/ — reach them by file
// path or a bundler alias: pure-CSS classes (.ui-badge, .ui-skeleton,
// .ui-breadcrumbs, .ui-link) and the theme presets
//   @collidor/ui/src/components.css
//   @collidor/ui/src/themes/{neumorphic,jewel-artnouveau,rpg-parchment,troy-strategy}.css`;
</script>

<template>
  <div class="ui-ref">
    <div class="docs-hero">
      <div class="docs-hero-badge">@collidor/ui</div>
      <h1>Component <span>Reference</span></h1>
      <p>
        A Web Component UI library enforcing Golden Ratio relative spacing and OKLCH-derived colour
        tokens. Zero runtime dependencies beyond Lit, fully themeable via CSS custom properties.
      </p>
      <div class="hero-pills">
        <span class="hero-pill"><span>⬡</span> Web Components</span>
        <span class="hero-pill"><span>𝜑</span> Golden Ratio spacing</span>
        <span class="hero-pill"><span>🎨</span> OKLCH colours</span>
        <span class="hero-pill"><span>🌙</span> Default + 4 theme presets</span>
        <span class="hero-pill"><span>♿</span> WCAG AAA contrast</span>
      </div>
    </div>

    <PackageLinks id="ui" name="@collidor/ui" />

    <section class="docs-section">
      <h2>Usage</h2>
      <p>
        Every demo on this site is the real library running live. Switch the theme in the header to
        see all components re-themed through the shared <code>--ui-*</code> tokens. Schema-driven
        forms built on top of the library live in
        <RouterLink to="/ui-forms"><code>@collidor/ui-forms</code></RouterLink
        >.
      </p>
      <CodeBlock language="typescript" :code="usage" title="main.ts" />
      <p>
        Other entry points: the self-contained bundle, the typed-events globals, and the files that
        are not part of the package <code>exports</code> map.
      </p>
      <CodeBlock language="typescript" :code="usageExtras" title="entry points" />
    </section>

    <section v-for="group in groups" :key="group.name" class="docs-section">
      <h2>{{ group.name }}</h2>
      <div class="lib-grid">
        <RouterLink
          v-for="s in group.items"
          :key="s.id"
          :to="`/ui/components/${s.id}`"
          class="lib-card"
        >
          <span class="lib-card-name">{{ s.title }}</span>
          <code class="nav-tag">{{ formatUiTag(s.tag) }}</code>
          <p class="lib-card-summary">{{ s.description }}</p>
        </RouterLink>
      </div>
    </section>
  </div>
</template>

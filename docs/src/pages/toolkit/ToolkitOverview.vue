<script setup lang="ts">
import { RouterLink } from "vue-router";
import CodeBlock from "../../components/CodeBlock.vue";
import Callout from "../../components/Callout.vue";
import PackageLinks from "../../components/PackageLinks.vue";
import { GITHUB_ORG } from "../../content/libraries";
import { TOOLKIT_GUIDE_SECTIONS } from "../../nav/toolkit";

const demoRoot = `${GITHUB_ORG}/toolkit/tree/HEAD/demo`;
</script>

<template>
  <article>
    <PackageLinks id="toolkit" name="@collidor/toolkit" />
    <!-- 1. OVERVIEW -->
    <section id="overview" class="docs-section">
      <div class="section-badge-row">
        <span class="ui-badge ui-badge--primary">Core Architecture</span>
      </div>
      <h1>@collidor/toolkit</h1>
      <p class="lead">
        An umbrella package for decoupled, cross-context JavaScript applications. One install gives
        you
        <strong>Result</strong> helpers, <strong>command buses</strong> (with plugins, streams and
        undo/redo history), <strong>event buses</strong> with cross-context
        <code>PortChannel</code>s, <strong>RxJS</strong> variants of both, a hierarchical
        <strong>injector</strong>, <strong>schema commands</strong> and the
        <strong>struct</strong> schema engine.
      </p>

      <div class="feature-grid">
        <div class="feature-card">
          <h4>🛡️ Boundary-Safe Result</h4>
          <p>
            Results are plain <code>{ success, value | error }</code> objects, so they survive
            structured cloning across iframes and workers without <code>instanceof</code> checks.
          </p>
        </div>

        <div class="feature-card">
          <h4>⚡ Cross-Context PortChannels</h4>
          <p>
            Events and commands travel over MessagePort-like transports
            (<code>MessageChannel</code>, <code>BroadcastChannel</code>, WebSocket, window events)
            so isolated React, Svelte, Angular and Solid micro-frontends can talk to each other.
            Messages are serialized, not shared by reference.
          </p>
        </div>

        <div class="feature-card">
          <h4>📐 Standard Schema V1 &amp; Zod</h4>
          <p>
            <code>struct</code> schemas implement Standard Schema V1 and convert to and from Zod 4
            and JSON Schema. Schema commands carry Zod 4 schemas for typed payloads and results.
          </p>
        </div>

        <div class="feature-card">
          <h4>🧩 Hierarchical Injector</h4>
          <p>
            Decorator-free, type-safe instance container keyed by class or any token, with
            parent/child scopes. You register instances; there are no factories or lifetimes.
          </p>
        </div>
      </div>
    </section>

    <!-- 2. INSTALLATION -->
    <section id="installation" class="docs-section">
      <h2>Installation</h2>
      <p>Install <code>@collidor/toolkit</code> using your preferred package manager:</p>

      <div class="install-tabs">
        <CodeBlock title="pnpm" language="bash" code="pnpm add @collidor/toolkit" />
        <CodeBlock title="npm" language="bash" code="npm install @collidor/toolkit" />
        <CodeBlock title="bun" language="bash" code="bun add @collidor/toolkit" />
      </div>

      <Callout type="tip" title="Dedicated Module Subpaths">
        There is no root entrypoint: import from a subpath such as
        <code>@collidor/toolkit/command</code>, <code>@collidor/toolkit/result</code> or
        <code>@collidor/toolkit/struct</code>. Each subpath re-exports one
        <code>@collidor/*</code> library, so your bundler only includes the modules you import.
      </Callout>

      <Callout type="info" title="Peer dependencies">
        Install <code>rxjs</code> (^7) to use <code>observable-command</code> /
        <code>observable-event</code>, and <code>zod</code> (^4) to use
        <code>schema-command</code> and the struct Zod bridges (<code>toZod</code> /
        <code>fromZod</code>). The package declares <code>node &gt;=24</code> in
        <code>engines</code>.
      </Callout>
    </section>

    <section id="modules" class="docs-section">
      <h2>Subpath modules</h2>
      <p>
        Each subpath re-exports one library. The walkthrough pages include runnable examples
        executed live in your browser against the real packages.
      </p>
      <div class="lib-grid">
        <RouterLink
          v-for="s in TOOLKIT_GUIDE_SECTIONS"
          :key="s.id"
          :to="`/toolkit/${s.id}`"
          class="lib-card"
        >
          <span class="lib-card-name">@collidor/toolkit/{{ s.id }}</span>
          <p class="lib-card-summary">{{ s.title }} · {{ s.badge }}</p>
        </RouterLink>
      </div>
    </section>

    <section id="demos" class="docs-section">
      <h2>Demo apps</h2>
      <p>
        The multi-framework demos live in the toolkit repository and are standalone apps (not part
        of this site):
      </p>
      <ul>
        <li>
          <a :href="`${demoRoot}/showcase`" target="_blank" rel="noopener noreferrer">Showcase</a> —
          the Vue shell that hosts the other demos
        </li>
        <li>
          <a :href="`${demoRoot}/react`" target="_blank" rel="noopener noreferrer">React</a>,
          <a :href="`${demoRoot}/angular`" target="_blank" rel="noopener noreferrer">Angular</a>,
          <a :href="`${demoRoot}/solid`" target="_blank" rel="noopener noreferrer">Solid</a> and
          <a :href="`${demoRoot}/svelte`" target="_blank" rel="noopener noreferrer">Svelte</a>
          micro-frontends
        </li>
      </ul>
      <p>
        See <RouterLink to="/toolkit/architecture">Cross-framework IPC</RouterLink> for how they
        communicate.
      </p>
    </section>
  </article>
</template>

<style scoped>
.install-tabs {
  display: flex;
  flex-direction: column;
  gap: 0.5em;
}
</style>

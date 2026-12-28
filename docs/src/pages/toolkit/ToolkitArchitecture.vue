<script setup lang="ts">
import CodeBlock from "../../components/CodeBlock.vue";
import Callout from "../../components/Callout.vue";
import { GITHUB_ORG } from "../../content/libraries";

const demoRoot = `${GITHUB_ORG}/toolkit/tree/HEAD/demo`;

const topologyCode = `┌────────────────────────────────────────────────────────────────────────┐
│                 Vue 3 shell (host page, @collidor/ui)                  │
│                                                                        │
│   EventBus ─── AsyncCommandBus ─── Injector ─── PortChannelPlugin      │
│   (command handlers: PokeAPI client, team, battle)                     │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ addPort(BroadcastChannel(<session id>))
        ════════════════════════════╧════════════════════════════════
         one BroadcastChannel per host session, shared by every peer
        ══════╤══════════════╤══════════════╤══════════════╤════════
              │              │              │              │
     ┌────────▼───────┐ ┌────▼──────────┐ ┌─▼────────────┐ ┌▼──────────────┐
     │ React 18       │ │ Svelte 4      │ │ Angular 18   │ │ Solid.js      │
     │ (Gen 1 Catalog)│ │ (Poke Inspect)│ │ (Team Build) │ │ (Battle Arena)│
     └────────────────┘ └───────────────┘ └──────────────┘ └───────────────┘
        each iframe: its own EventBus + AsyncCommandBus + PortChannelPlugin`;

const flowCode = `// 1. User clicks Pikachu in the React catalog (iframe)
React:   eventBus.emit(new PokemonSelectedEvent(pikachu))
    └──> PortChannel serializes the event and posts it on the BroadcastChannel
             └──> peers that subscribed to PokemonSelectedEvent (Svelte, host, ...) run their listeners

// 2. Svelte inspector reacts and fetches details through the command bus
Svelte:  commandBus.execute(new FetchPokemonDetailCommand({ idOrName: 25 }))
    └──> PortChannelPlugin finds the peer that registered this command (the host shell)
             └──> host handler calls the PokeAPI client and returns Result.ok(pikachuDetail)

// 3. User clicks "+ Add to Team" in the Svelte inspector
Svelte:  commandBus.execute(new AddTeamMemberSchemaCommand({ ... }))
    └──> host handler (registered while the Angular tab is mounted) updates the party
             └──> host emits TeamUpdatedEvent; the Angular Team Builder renders it`;
</script>

<template>
  <article class="arch-page">
    <div class="section-badge-row">
      <span class="ui-badge ui-badge--primary">Microfrontend Core</span>
      <span class="ui-badge ui-badge--accent">Cross-context IPC</span>
    </div>
    <h1>Cross-Framework IPC &amp; PortChannel Topology</h1>
    <p class="lead">
      How the <code>@collidor/toolkit</code> demo wires typed commands and events between a Vue
      shell and four iframes (React, Svelte, Angular and Solid) with <code>PortChannel</code>s,
      without tight coupling or server roundtrips.
    </p>

    <Callout type="info" title="Run the demo apps">
      The multi-framework Pokédex demo (Vue shell plus React, Svelte, Angular and Solid
      micro-frontends) is a set of standalone apps that stay in the toolkit repository:
      <a :href="`${demoRoot}/showcase`" target="_blank" rel="noopener noreferrer">showcase</a>,
      <a :href="`${demoRoot}/react`" target="_blank" rel="noopener noreferrer">react</a>,
      <a :href="`${demoRoot}/angular`" target="_blank" rel="noopener noreferrer">angular</a>,
      <a :href="`${demoRoot}/solid`" target="_blank" rel="noopener noreferrer">solid</a> and
      <a :href="`${demoRoot}/svelte`" target="_blank" rel="noopener noreferrer">svelte</a>.
    </Callout>

    <section class="docs-section">
      <h2>1. Multi-Microfrontend IPC Topology</h2>
      <p>
        Each framework runs in its own iframe. The demo does not create point-to-point
        <code>MessageChannel</code>s: the host and every iframe attach a
        <code>BroadcastChannel</code> named after a per-session id to their own
        <code>PortChannelPlugin</code> with <code>addPort()</code>. The id reaches the iframes
        through the iframe <code>name</code> (or a <code>?channelId=</code> parameter), and keeps
        several browser tabs from talking to each other. <code>PortChannelPlugin</code> extends
        <code>PortChannel</code>, so the same object carries both events and commands.
      </p>
      <CodeBlock :code="topologyCode" language="text" title="TOPOLOGY MAP" />
    </section>

    <section class="docs-section">
      <h2>2. End-to-End Event &amp; Command Flow</h2>
      <p>
        Step-by-step lifecycle of user interaction dispatching events and schema commands across
        iframe boundaries.
      </p>
      <CodeBlock :code="flowCode" language="typescript" title="MESSAGE FLOW" />
    </section>

    <section class="docs-section">
      <h2>Architectural guarantees</h2>
      <div class="feature-grid">
        <div class="feature-card">
          <h4>🛡️ Boundary-Safe Result</h4>
          <p>
            <code>Result.ok()</code> and <code>Result.err()</code> produce plain objects, so results
            cross the channel without prototype chains or <code>instanceof</code>.
          </p>
        </div>
        <div class="feature-card">
          <h4>📦 Serialized Messages</h4>
          <p>
            Messages are serialized by the channel (JSON by default, replaceable through the
            <code>serializer</code> option), so payloads must be serializable. They are copied, not
            shared by reference.
          </p>
        </div>
        <div class="feature-card">
          <h4>📋 Typed Contracts</h4>
          <p>
            Commands and events are typed classes. <code>AddTeamMemberSchemaCommand</code> is a
            schema command whose Zod schemas type the payload; the host handler does not validate it
            at runtime on its own.
          </p>
        </div>
        <div class="feature-card">
          <h4>🧩 Command Availability</h4>
          <p>
            The command plugin tracks which peer handles which command and exposes
            <code>isAvailable</code>, <code>waitFor</code> and <code>onAvailabilityChange</code>. In
            the demo the host unregisters the team and battle handlers itself when the matching tab
            unmounts.
          </p>
        </div>
      </div>
    </section>
  </article>
</template>

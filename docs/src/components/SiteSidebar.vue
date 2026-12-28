<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { RouterLink, useRoute } from "vue-router";
import { NAV_TREE, type NavCategory, type NavGroup, type NavItem, type NavLibrary } from "../nav";
import { pageToc } from "../composables/useToc";

defineProps<{ open?: boolean }>();

const route = useRoute();
const aside = ref<HTMLElement | null>(null);
const query = ref("");

/** Hash of the section currently in view (updated while scrolling). */
const spyId = ref("");

/** Library the current route belongs to (`meta.library` of the parent route). */
const currentId = computed(() => {
  for (let i = route.matched.length - 1; i >= 0; i--) {
    const library = route.matched[i]!.meta.library;
    if (library) return library;
  }
  return "";
});

/** Libraries whose subtree is unfolded: the current one, plus any the user opens by hand until they navigate elsewhere. */
const expanded = ref(new Set<string>());
watch(
  currentId,
  (id) => {
    expanded.value = new Set(id ? [id] : []);
  },
  { immediate: true },
);

const searching = computed(() => query.value.trim().length > 0);

const hasToc = (lib: NavLibrary) => lib.id === currentId.value && pageToc.value.length > 0;
const hasChildren = (lib: NavLibrary) => lib.groups.length > 0 || hasToc(lib);
const isOpen = (lib: NavLibrary) =>
  hasChildren(lib) && (searching.value || expanded.value.has(lib.id));

function toggle(lib: NavLibrary) {
  const next = new Set(expanded.value);
  if (next.has(lib.id)) next.delete(lib.id);
  else next.add(lib.id);
  expanded.value = next;
}

/** The tree narrowed by the filter box. A library whose name matches keeps all of its pages. */
const tree = computed<NavCategory[]>(() => {
  const q = query.value.trim().toLowerCase();
  if (!q) return NAV_TREE;
  const matches = (text: string) => text.toLowerCase().includes(q);
  return NAV_TREE.map((category) => ({
    ...category,
    libraries: category.libraries.flatMap((lib): NavLibrary[] => {
      if (matches(lib.name)) return [lib];
      const groups = lib.groups
        .map((g): NavGroup => ({
          ...g,
          items: g.items.filter((i) => matches(`${i.title} ${i.tag ?? ""}`)),
        }))
        .filter((g) => g.items.length > 0);
      return groups.length > 0 ? [{ ...lib, groups }] : [];
    }),
  })).filter((category) => category.libraries.length > 0);
});

function splitTo(to: string): { path: string; hash: string } {
  const i = to.indexOf("#");
  return i === -1 ? { path: to, hash: "" } : { path: to.slice(0, i), hash: to.slice(i + 1) };
}

/** Page links of the current library, used to decide which link owns the current `#section`. */
const pageItems = computed(() =>
  (NAV_TREE.flatMap((c) => c.libraries).find((l) => l.id === currentId.value)?.groups ?? [])
    .flatMap((g) => g.items)
    .filter((i) => !i.external),
);

function isActive(item: NavItem): boolean {
  if (item.external) return false;
  const { path } = splitTo(item.to);
  if (route.path !== path) return false;
  const current = spyId.value || route.hash.slice(1);
  const onPage = pageItems.value.filter((i) => splitTo(i.to).path === path);
  const hashOwner = current ? onPage.find((i) => splitTo(i.to).hash === current) : undefined;
  // The link whose #section is in view wins; otherwise the first link of the page.
  return hashOwner ? hashOwner === item : onPage[0] === item;
}

/** README libraries are their own page; multi-page libraries only mark themselves as "current". */
const isLibraryPage = (lib: NavLibrary) => lib.groups.length === 0 && lib.id === currentId.value;

let frame = 0;
function updateSpy() {
  frame = 0;
  const headings = document.querySelectorAll<HTMLElement>(
    ".docs-main section[id], .docs-main .doc-section[id], .docs-main .markdown-body h2[id], .docs-main .markdown-body h3[id]",
  );
  const line = window.scrollY + 120;
  let current = "";
  for (const el of headings) {
    if (el.getBoundingClientRect().top + window.scrollY <= line) current = el.id;
  }
  // Only a few pages scroll-spy; at the very top fall back to the route hash.
  spyId.value = window.scrollY < 40 ? "" : current;
}
function onScroll() {
  if (!frame) frame = requestAnimationFrame(updateSpy);
}

/** Keep the active link visible inside the (independently scrolling) sidebar. */
function revealActive() {
  const el = aside.value?.querySelector<HTMLElement>(".sidebar-link.active");
  if (!aside.value || !el) return;
  const link = el.getBoundingClientRect();
  const box = aside.value.getBoundingClientRect();
  if (link.top < box.top + 48 || link.bottom > box.bottom - 48) {
    aside.value.scrollTop += link.top - box.top - box.height / 3;
  }
}

onMounted(() => {
  window.addEventListener("scroll", onScroll, { passive: true });
  nextTick(revealActive);
});
onBeforeUnmount(() => {
  window.removeEventListener("scroll", onScroll);
  if (frame) cancelAnimationFrame(frame);
});
watch(
  () => route.path,
  async () => {
    spyId.value = "";
    query.value = "";
    await nextTick();
    updateSpy();
    revealActive();
  },
);
</script>

<template>
  <aside
    id="docs-sidebar"
    ref="aside"
    class="docs-sidebar"
    :class="{ open }"
    aria-label="Documentation"
  >
    <div class="sidebar-search">
      <input
        v-model="query"
        type="search"
        placeholder="Filter libraries and topics…"
        class="search-input"
        autocomplete="off"
        aria-label="Filter libraries and topics"
      />
    </div>

    <nav>
      <ul v-if="!searching" class="sidebar-nav sidebar-home">
        <li>
          <RouterLink to="/" class="sidebar-link" :class="{ active: route.path === '/' }">
            <span>Overview</span>
          </RouterLink>
        </li>
      </ul>

      <div v-for="category in tree" :key="category.title" class="sidebar-group">
        <div class="sidebar-title">{{ category.title }}</div>
        <ul class="sidebar-nav">
          <li v-for="lib in category.libraries" :key="lib.id" class="lib-node">
            <div class="lib-row">
              <RouterLink
                :to="lib.path"
                class="sidebar-link lib-link"
                :class="{ active: isLibraryPage(lib), current: lib.id === currentId }"
              >
                <span>{{ lib.title }}</span>
              </RouterLink>
              <button
                v-if="hasChildren(lib)"
                type="button"
                class="lib-toggle"
                :class="{ open: isOpen(lib) }"
                :aria-expanded="isOpen(lib)"
                :aria-label="`${isOpen(lib) ? 'Collapse' : 'Expand'} ${lib.title}`"
                @click="toggle(lib)"
              >
                <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
                  <path d="M3 1l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.5" />
                </svg>
              </button>
            </div>

            <div v-if="isOpen(lib)" class="lib-children">
              <div v-for="group in lib.groups" :key="group.title" class="sidebar-subgroup">
                <div class="sidebar-subtitle">{{ group.title }}</div>
                <ul class="sidebar-nav">
                  <li v-for="item in group.items" :key="item.to">
                    <a
                      v-if="item.external"
                      :href="item.to"
                      class="sidebar-link"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <span>{{ item.title }}</span>
                      <span class="nav-tag">↗</span>
                    </a>
                    <RouterLink
                      v-else
                      :to="item.to"
                      class="sidebar-link"
                      :class="{ active: isActive(item) }"
                    >
                      <span>{{ item.title }}</span>
                      <span v-if="item.tag" class="nav-tag">{{ item.tag }}</span>
                      <span v-else-if="item.badge" class="ui-badge ui-badge--sm ui-badge--accent">{{
                        item.badge
                      }}</span>
                    </RouterLink>
                  </li>
                </ul>
              </div>

              <div v-if="hasToc(lib)" class="sidebar-subgroup sidebar-toc">
                <div class="sidebar-subtitle">On this page</div>
                <ul class="sidebar-nav">
                  <li v-for="entry in pageToc" :key="entry.id">
                    <a
                      :href="`#${entry.id}`"
                      class="sidebar-link"
                      :class="{ active: spyId === entry.id, 'toc-sub': entry.level > 2 }"
                    >
                      <span>{{ entry.title }}</span>
                    </a>
                  </li>
                </ul>
              </div>
            </div>
          </li>
        </ul>
      </div>

      <p v-if="tree.length === 0" class="sidebar-empty">Nothing matches “{{ query }}”.</p>
    </nav>
  </aside>
</template>

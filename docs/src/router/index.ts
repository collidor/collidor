import {
  createRouter,
  createWebHistory,
  RouterView,
  type RouteLocationNormalized,
  type RouteRecordRaw,
} from "vue-router";
import { defineComponent, h } from "vue";
import DocsLayout from "../layouts/DocsLayout.vue";
import { README_LIBRARIES } from "../content/libraries";
import { TOOLKIT_GUIDE_SECTIONS, toolkitGuideSection } from "../nav/toolkit";
import { uiSectionById } from "../pages/ui/reference/sections-meta";
import { HEADER_OFFSET, prefersReducedMotion } from "../composables/scroll";

/** Renders the next nested route; lets a section own a URL prefix without its own layout. */
const Passthrough = defineComponent({
  name: "RoutePassthrough",
  render: () => h(RouterView),
});

const SITE_TITLE = "Collidor Docs";

const structRoutes: RouteRecordRaw[] = [
  { path: "", redirect: { name: "struct-quickstart" } },
  {
    path: "quickstart",
    name: "struct-quickstart",
    component: () => import("../pages/struct/QuickstartView.vue"),
    meta: { title: "Quickstart" },
  },
  {
    path: "builders",
    name: "struct-builders",
    component: () => import("../pages/struct/BuildersView.vue"),
    meta: { title: "Schema builders" },
  },
  {
    path: "bridges",
    name: "struct-bridges",
    component: () => import("../pages/struct/BridgesView.vue"),
    meta: { title: "Interop bridges" },
  },
  {
    path: "forms",
    name: "struct-forms",
    component: () => import("../pages/struct/FormsView.vue"),
    meta: { title: "UI & forms" },
  },
  {
    path: "migrations",
    name: "struct-migrations",
    component: () => import("../pages/struct/MigrationsView.vue"),
    meta: { title: "Storage & migrations" },
  },
  {
    path: "computed",
    name: "struct-computed",
    component: () => import("../pages/struct/ComputedView.vue"),
    meta: { title: "Computed properties" },
  },
  {
    path: "playground",
    name: "struct-playground",
    component: () => import("../pages/struct/PlaygroundView.vue"),
    meta: { title: "Playground", wide: true },
  },
];

const uiRoutes: RouteRecordRaw[] = [
  {
    path: "",
    name: "ui",
    component: () => import("../pages/ui/UiOverview.vue"),
    meta: { title: "Overview" },
  },
  { path: "components", redirect: { name: "ui" } },
  {
    path: "components/:id",
    name: "ui-component",
    component: () => import("../pages/ui/UiComponentPage.vue"),
    props: true,
    meta: { title: (to) => uiSectionById(String(to.params.id))?.title ?? "Component" },
    beforeEnter: (to) => {
      if (uiSectionById(String(to.params.id))) return true;
      return notFoundLocation(to.fullPath);
    },
  },
];

const toolkitGuideIds = TOOLKIT_GUIDE_SECTIONS.map((s) => s.id).join("|");

const toolkitRoutes: RouteRecordRaw[] = [
  {
    path: "",
    name: "toolkit",
    component: () => import("../pages/toolkit/ToolkitOverview.vue"),
    meta: { title: "Overview" },
  },
  {
    path: "architecture",
    name: "toolkit-architecture",
    component: () => import("../pages/toolkit/ToolkitArchitecture.vue"),
    meta: { title: "Cross-framework IPC" },
  },
  {
    path: `:section(${toolkitGuideIds})`,
    name: "toolkit-guide",
    component: () => import("../pages/toolkit/ToolkitGuidePage.vue"),
    props: (route) => ({ section: String(route.params.section) }),
    meta: {
      title: (to) => toolkitGuideSection(String(to.params.section))?.title ?? "Module walkthrough",
    },
  },
];

/** README libraries are one-page sections: `/<id>` -> `LibraryPage`. */
const readmeLibraryRoutes: RouteRecordRaw[] = README_LIBRARIES.map((lib) => ({
  path: lib.id,
  component: Passthrough,
  meta: { library: lib.id, sectionTitle: lib.name },
  children: [
    {
      path: "",
      name: `library-${lib.id}`,
      component: () => import("../pages/library/LibraryPage.vue"),
      props: { libraryId: lib.id },
      meta: { title: lib.name },
    },
  ],
}));

/**
 * Route tree: every library is a parent route (`meta.library` drives the
 * sidebar) with its pages nested below it.
 */
export const routes: RouteRecordRaw[] = [
  {
    path: "/",
    component: DocsLayout,
    children: [
      { path: "", name: "home", component: () => import("../pages/HomePage.vue") },
      {
        path: "struct",
        component: Passthrough,
        meta: { library: "struct", sectionTitle: "@collidor/struct", ui: true },
        children: structRoutes,
      },
      {
        path: "ui",
        component: Passthrough,
        meta: { library: "ui", sectionTitle: "@collidor/ui", ui: true },
        children: uiRoutes,
      },
      {
        path: "toolkit",
        component: Passthrough,
        meta: { library: "toolkit", sectionTitle: "@collidor/toolkit" },
        children: toolkitRoutes,
      },
      ...readmeLibraryRoutes,
      {
        path: ":pathMatch(.*)*",
        name: "not-found",
        component: () => import("../pages/NotFoundPage.vue"),
        meta: { title: "Page not found" },
      },
    ],
  },
];

function notFoundLocation(fullPath: string) {
  return {
    name: "not-found",
    params: { pathMatch: fullPath.replace(/^\//, "").split(/[?#]/)[0]!.split("/") },
    replace: true,
  };
}

export const router = createRouter({
  // `import.meta.env.BASE_URL` is the Vite `base`, i.e. the DOCS_BASE env var.
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) return savedPosition;
    if (to.hash) {
      // Content is rendered by the time vue-router calls this; async README /
      // reference content re-triggers `scrollToHash` once it has mounted.
      return {
        el: `#${CSS.escape(decodeURIComponent(to.hash.slice(1)))}`,
        top: HEADER_OFFSET,
        behavior: prefersReducedMotion() ? "auto" : "smooth",
      };
    }
    if (to.path === from.path) return false;
    return { top: 0 };
  },
});

// Register the @collidor/ui custom elements only for the routes that use them.
let uiRuntime: Promise<unknown> | undefined;
router.beforeEach(async (to) => {
  if (!to.meta.ui) return;
  uiRuntime ??= import("../ui-runtime").catch((error) => {
    uiRuntime = undefined; // allow a retry on the next navigation
    throw error;
  });
  await uiRuntime;
});

export function documentTitle(to: RouteLocationNormalized): string {
  const { title, sectionTitle } = to.meta;
  const resolved = typeof title === "function" ? title(to) : title;
  const parts = [resolved, sectionTitle].filter(
    (p, i, all): p is string => !!p && all.indexOf(p) === i,
  );
  return [...parts, SITE_TITLE].join(" · ");
}

router.afterEach((to) => {
  document.title = documentTitle(to);
});

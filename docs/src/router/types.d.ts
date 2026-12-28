import "vue-router";
import type { RouteLocationNormalized } from "vue-router";

declare module "vue-router" {
  interface RouteMeta {
    /** Page title (leaf routes). */
    title?: string | ((to: RouteLocationNormalized) => string);
    /** Label of the section, appended to the document title. */
    sectionTitle?: string;
    /** Id of the library this route belongs to; the global sidebar expands that library. */
    library?: string;
    /** Wider content area (e.g. the playground); the sidebar stays. */
    wide?: boolean;
    /** Needs the @collidor/ui custom elements registered. */
    ui?: boolean;
  }
}

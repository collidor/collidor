import { LIBRARIES, LIBRARY_GROUPS, type LibraryGroup } from "../content/libraries";
import { STRUCT_NAV } from "./struct";
import { TOOLKIT_NAV } from "./toolkit";
import { UI_NAV } from "./ui";
import type { NavGroup } from "./types";

/** One library in the global sidebar; `groups` are its own pages / sections (empty for README pages). */
export interface NavLibrary {
  id: string;
  /** Short label, e.g. `observable-event`. */
  title: string;
  /** Package name, e.g. `@collidor/observable-event`. */
  name: string;
  /** Route of the library (its landing page). */
  path: string;
  groups: NavGroup[];
}

export interface NavCategory {
  title: LibraryGroup;
  libraries: NavLibrary[];
}

/** Pages nested under each multi-page library. README libraries have none. */
const LIBRARY_PAGES: Record<string, NavGroup[]> = {
  struct: STRUCT_NAV,
  ui: UI_NAV,
  toolkit: TOOLKIT_NAV,
};

/** The single global sidebar: categories -> libraries -> page groups -> pages. */
export const NAV_TREE: NavCategory[] = LIBRARY_GROUPS.map((group) => ({
  title: group,
  libraries: LIBRARIES.filter((l) => l.group === group).map((l) => ({
    id: l.id,
    title: l.name.replace("@collidor/", ""),
    name: l.name,
    path: l.path,
    groups: LIBRARY_PAGES[l.id] ?? [],
  })),
}));

export type { NavGroup, NavItem } from "./types";

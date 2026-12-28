import { UI_GROUP_ORDER, UI_SECTIONS, formatUiTag } from "../pages/ui/reference/sections-meta";
import type { NavGroup } from "./types";

export const UI_NAV: NavGroup[] = [
  {
    title: "Getting Started",
    items: [{ title: "Overview", to: "/ui" }],
  },
  ...UI_GROUP_ORDER.filter((group) => UI_SECTIONS.some((s) => s.group === group)).map(
    (group): NavGroup => ({
      title: group,
      items: UI_SECTIONS.filter((s) => s.group === group).map((s) => ({
        title: s.title,
        to: `/ui/components/${s.id}`,
        tag: formatUiTag(s.tag),
      })),
    }),
  ),
];

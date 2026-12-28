import { GITHUB_ORG } from "../content/libraries";
import type { NavGroup } from "./types";

export interface ToolkitGuideSection {
  id: string;
  title: string;
  badge: string;
}

/** Toolkit walkthrough pages (/toolkit/<id>), one per umbrella subpath module. */
export const TOOLKIT_GUIDE_SECTIONS: ToolkitGuideSection[] = [
  { id: "result", title: "Result Monad", badge: "Railway" },
  { id: "command", title: "Command Bus", badge: "CQRS" },
  { id: "event", title: "Event Bus", badge: "Pub/Sub" },
  { id: "observable-command", title: "Observable Commands", badge: "RxJS" },
  { id: "observable-event", title: "Observable Events", badge: "Streams" },
  { id: "injector", title: "Dependency Injection", badge: "IoC" },
  { id: "schema-command", title: "Schema Commands", badge: "Schema" },
  { id: "struct", title: "Struct & Bridges", badge: "Standard" },
];

export function toolkitGuideSection(id: string): ToolkitGuideSection | undefined {
  return TOOLKIT_GUIDE_SECTIONS.find((s) => s.id === id);
}

const demo = (dir: string) => `${GITHUB_ORG}/toolkit/tree/HEAD/demo/${dir}`;

export const TOOLKIT_NAV: NavGroup[] = [
  {
    title: "Getting Started",
    items: [
      { title: "Overview", to: "/toolkit" },
      { title: "Installation", to: "/toolkit#installation" },
      { title: "Subpath modules", to: "/toolkit#modules" },
    ],
  },
  {
    title: "Module walkthroughs",
    items: TOOLKIT_GUIDE_SECTIONS.map((s) => ({
      title: s.title,
      to: `/toolkit/${s.id}`,
      badge: s.badge,
    })),
  },
  {
    title: "Architecture",
    items: [{ title: "Cross-framework IPC", to: "/toolkit/architecture" }],
  },
  {
    title: "Demo apps (GitHub)",
    items: [
      { title: "Showcase (Vue)", to: demo("showcase"), external: true },
      { title: "React", to: demo("react"), external: true },
      { title: "Angular", to: demo("angular"), external: true },
      { title: "Solid", to: demo("solid"), external: true },
      { title: "Svelte", to: demo("svelte"), external: true },
    ],
  },
];

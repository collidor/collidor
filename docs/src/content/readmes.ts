/**
 * README sources. The library repos are checked out next to `docs/`, so their
 * READMEs are the single source of truth for the library pages (loaded lazily,
 * one chunk per README).
 */
const loaders = import.meta.glob("../../../*/README.md", {
  query: "?raw",
  import: "default",
}) as Record<string, () => Promise<string>>;

export async function loadReadme(id: string): Promise<string | null> {
  const load = loaders[`../../../${id}/README.md`];
  return load ? load() : null;
}

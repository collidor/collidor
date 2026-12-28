import { ref } from "vue";

export const THEMES = [
  { id: "dark", label: "Dark Matte" },
  { id: "neumorphic", label: "Neumorphic" },
  { id: "jewel", label: "Jewel Nouveau" },
  { id: "troy-strategy", label: "Troy Strategy" },
  { id: "rpg-parchment", label: "RPG Parchment" },
] as const;

const STORAGE_KEY = "collidor-theme";

export const currentTheme = ref<string>("dark");

function apply(theme: string) {
  currentTheme.value = theme;
  document.documentElement.setAttribute("data-theme", theme);
}

/** Restore the persisted theme (call once before mounting). */
export function initTheme() {
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(STORAGE_KEY);
  } catch {
    // storage may be unavailable (privacy mode)
  }
  apply(saved && THEMES.some((t) => t.id === saved) ? saved : "dark");
}

export function setTheme(theme: string) {
  apply(theme);
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // ignore storage restrictions
  }
}

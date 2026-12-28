import { ref } from "vue";
import type { TocEntry } from "../utils/markdown";

/** "On this page" entries published by the current README page, shown in the sidebar. */
export const pageToc = ref<TocEntry[]>([]);

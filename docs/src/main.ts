import { createApp } from "vue";
import App from "./App.vue";
import { router } from "./router";
import { initTheme } from "./composables/useTheme";

// Collidor UI design tokens, CSS components and themes (the custom elements
// themselves are loaded lazily by the router, see ui-runtime.ts).
import "@collidor/ui/src/tokens.css";
import "@collidor/ui/src/components.css";
import "@collidor/ui/src/themes/jewel-artnouveau.css";
import "@collidor/ui/src/themes/neumorphic.css";
import "@collidor/ui/src/themes/rpg-parchment.css";
import "@collidor/ui/src/themes/troy-strategy.css";

import "./styles/base.css";
import "./styles/ui-reference.css";
import "./styles/site.css";

initTheme();
createApp(App).use(router).mount("#app");

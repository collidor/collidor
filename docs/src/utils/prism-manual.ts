// Must be imported before `prismjs`: stops Prism from auto-highlighting the DOM.
(globalThis as { Prism?: unknown }).Prism = { manual: true };
export {};

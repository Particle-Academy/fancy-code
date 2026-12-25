import { defineConfig } from "vitest/config";

// css.include: src/styles.test.ts reads src/styles.css as text (`?raw`), and
// Vitest otherwise replaces every CSS import with an empty module.
export default defineConfig({ test: { css: { include: [/src[/]styles[.]css/] } } });

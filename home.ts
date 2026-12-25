/**
 * views/home.ts — AI-WRITABLE placeholder. Replaced entirely by generation.
 *
 * Deliberately plain and deliberately NOT a layout to copy: one bar, one
 * headline, one sentence, one button. On this template the page is composed
 * from the design brief — the bar's arrangement, the first screen, every
 * section — and nothing about this starter should survive into the app
 * except layout()'s machinery. The only things it demonstrates are the
 * mechanics: html``, a primitive, a token utility, an icon, the toggle.
 */

import { html } from "../../lib/html";
import { layout, icon, themeToggle } from "./layout";

export function homePage(): string {
  const body = html`
  <header class="mx-auto flex max-w-5xl items-center justify-between px-6 py-5">
    <a href="/" class="flex items-center gap-2 font-semibold">${icon("layout-grid", "icon text-accent-text")}<span>App name</span></a>
    ${themeToggle()}
  </header>
  <main class="mx-auto max-w-5xl px-6 py-16">
    <h1 class="font-display text-4xl">Your app starts here</h1>
    <p class="mt-4 max-w-prose text-muted">
      Nothing has been built yet. Describe what you want in the builder chat and
      this page becomes your application.
    </p>
    <a class="btn mt-8" href="#">Get started</a>
  </main>`;

  return layout("App name", body);
}

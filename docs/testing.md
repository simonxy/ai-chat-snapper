# Testing Architecture

AI Chat Snapper is a Manifest V3 Chrome extension made of browser-global scripts. The test suite is built to exercise those scripts with minimal production-code changes:

- **Vitest** runs fast unit tests in Node.
- **jsdom** provides the DOM for adapter selector tests.
- **Playwright** runs offline browser integration tests with the unpacked extension loaded into Chromium.

The preferred local runtime is Docker, so contributors do not need Node.js installed on the host machine.

## Docker Runtime

The test container is based on:

```text
mcr.microsoft.com/playwright:v1.60.0-noble
```

This image is pinned to the same Playwright version used by `@playwright/test` in `package.json`. Keep those versions in sync when upgrading Playwright.

The image already includes Playwright browsers and their Linux system dependencies. The npm dependencies for this project are installed inside the container into a named Docker volume, while the project files remain bind-mounted from the host.

First run:

```sh
docker compose run --rm test
```

That command installs npm dependencies, creates or updates `package-lock.json` on the host, and runs the full suite.

Useful variants:

```sh
docker compose run --rm test sh -lc "npm install && npm run test:unit"
docker compose run --rm test sh -lc "npm install && npm run test:integration"
docker compose run --rm test sh -lc "npm install && npm run test:unit:watch"
```

If dependencies look stale after changing `package.json`, refresh the container volume:

```sh
docker compose down -v
docker compose run --rm test
```

The Compose service sets `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1` because the pinned Playwright image already contains the browser binaries. It also sets `ipc: host`, following Playwright's Docker guidance for Chromium stability.

## Commands

Inside the Docker container, or on a host that has Node.js installed:

```sh
npm run test:unit
npm run test:integration
npm test
```

`npm test` runs unit tests first, then integration tests.

## Unit Test Layout

Unit tests live under `tests/unit/`.

The shared helper at `tests/helpers/extension-dom.mjs` creates a jsdom window and evaluates extension scripts in the same order Chrome loads them. This lets tests instantiate browser-global classes such as `window.AISnapperBaseAdapter` and `window.AISnapperAdapters.chatgpt` without converting the extension source files into modules.

Typical adapter test flow:

1. Create a jsdom page with the provider URL.
2. Load `content/adapters/base.js`.
3. Load the provider adapter.
4. Instantiate the adapter from `window.AISnapperAdapters`.
5. Assert selectors, title extraction, message discovery, copy-button discovery, and role assignment.

Example:

```js
const dom = createExtensionDom(html, { url: 'https://chatgpt.com/c/test-chat' });
await loadAdapters(dom.window, ['content/adapters/chatgpt.js']);

const adapter = new dom.window.AISnapperAdapters.chatgpt();
expect(adapter.getMessages()).toHaveLength(2);
```

## Integration Test Layout

Integration tests live under `tests/integration/`.

Playwright launches Chromium with this repository loaded as an unpacked extension. Provider URLs are intercepted and fulfilled with local HTML fixtures from `tests/fixtures/<provider>/page.html`. The page still has the provider origin, so Chrome content-script matching behaves like it would on the real site, but the test does not need internet access or a logged-in provider account.

Extension tests use Playwright's bundled Chromium channel with a persistent browser context, which is the supported path for loading Chrome extensions in Playwright.

The first integration test covers ChatGPT:

- route `https://chatgpt.com/c/offline-fixture` to `tests/fixtures/chatgpt/page.html`
- wait for the Snap UI
- click the extension's copy action
- verify the generated Markdown was written to the clipboard

## Adding Provider Unit Tests

For a new or changed adapter:

1. Add or update `tests/unit/<provider>-adapter.test.mjs`.
2. Use compact synthetic HTML that captures the selector contract.
3. Assert the adapter's public methods:
   - `matches(url)`
   - `getTitle()`
   - `getMessageContainer()`
   - `getMessageElements()`
   - `findCopyButton()`
   - `getMessages()`
   - `getMessageRole()` when provider-specific
4. Include one negative case where a message is not ready or a copy button is absent.

Keep unit fixtures small. They should describe the adapter contract, not mirror a full downloaded page.

## Adding Offline Integration Fixtures

For each provider, add:

```text
tests/fixtures/<provider>/page.html
tests/integration/<provider>-extension.spec.mjs
```

Downloaded provider pages can be used as fixtures, but trim private content before committing. The fixture should preserve the DOM structure that the adapter selectors rely on, especially message containers, TOC controls, and native copy buttons.

If a saved page's native copy buttons do not work offline, add a small fixture script that listens for clicks on those buttons and calls `navigator.clipboard.writeText(...)`. This simulates the provider copy behavior while still testing the extension's clipboard bridge and Markdown assembly.

## Scroll Preload Tests

Some providers, such as Claude and Gemini, do not expose convenient TOC buttons for long chats. Their adapters use `scrollToLoadEntireChat()` to scroll the conversation to the top and wait for lazy-loaded messages to settle before `content.js` starts clicking copy buttons.

The unit test should simulates that behavior by prepending older messages only after the scroll container is driven to `top: 0`. When adding this behavior to another provider, test that:

1. The adapter finds the correct scroll container.
2. Scrolling to the top triggers older content to appear.
3. `scrollToLoadEntireChat()` returns messages in top-to-bottom order.

## What To Test At Each Layer

Unit tests should catch:

- selector drift
- title extraction changes
- copy-button lookup changes
- role ordering issues
- message filtering when content is still lazy-loaded
- scroll-preload behavior for providers without TOC navigation
- clipboard bridge regressions between the MAIN-world injector and `content/content.js`

Integration tests should catch:

- manifest content-script matching
- extension script load order
- floating UI injection
- menu actions
- clipboard bridge behavior
- end-to-end Markdown assembly

## Clipboard Bridge Regression Tests

`content/content.js` listens for marked `window.postMessage` payloads from the MAIN-world clipboard injector. The focused unit test in `tests/unit/content-clipboard-bridge.test.mjs` protects that contract without needing a live provider page:

1. A fixture adapter exposes one fake message and copy button.
2. The fake copy button dispatches the same marked message payload that `content/injector.js` emits.
3. The test clicks the real Snap UI action.
4. The mocked clipboard must receive Markdown containing the captured message text.

The same file also sends ignored messages before the provider copy event. That verifies `content.js` keeps rejecting messages without the `__aiSnapper` marker or with a source other than the current window.

## Notes For Future Refactors

The current source files use IIFEs and attach classes to `window`. The helper intentionally preserves that runtime shape. If the extension later moves to ES modules, keep these tests but replace the script evaluator helper with direct imports for pure units and browser-loaded bundles for integration tests.

`content/content.js` currently keeps `assembleMarkdown()` private inside its IIFE. If Markdown formatting grows more complex, extract that function behind a small browser-global or module boundary so it can be unit-tested directly.

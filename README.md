# AI Chat Snapper

A Chrome extension that snaps AI chat conversations to clean Markdown with one click.

Supports: **ChatGPT**, **DeepSeek**, **Qwen**, **Claude**, **Gemini**.

## How It Works

1. A floating "Snap" button is injected into supported chat pages.
2. When clicked, the extension programmatically clicks each message's **native copy button** (the one the site already provides).
3. A clipboard interceptor (running in the page's MAIN world) captures the text the site writes to the clipboard — which is typically the **official Markdown** representation of the message.
4. The captured texts are stitched into a clean Markdown document and copied to your clipboard (or downloaded as a `.md` file).

This approach is fast, reliable, and gets you exactly the format the site intends (including code blocks, formatting, etc.) — no fragile HTML-to-Markdown conversion needed.

## Installation

1. Clone or download this folder.
2. Open `chrome://extensions/`.
3. Enable **Developer mode** (top right).
4. Click **Load unpacked** and select the `ai-chat-snapper` folder.
5. Visit any supported chat site and look for the **Snap** button in the bottom-right corner.

## Usage

- **Click "Snap"** → copies the full conversation as Markdown to your clipboard.
- **Click again to open menu** → choose "Copy", "Download .md", or "Preview".

## Customizing Adapters

Websites change their DOM. If a site breaks, edit the corresponding file in `content/adapters/`:

- `chatgpt.js` — selectors for ChatGPT
- `deepseek.js` — selectors for DeepSeek
- `qwen.js` — selectors for Qwen
- `claude.js` — selectors for Claude
- `gemini.js` — selectors for Gemini

Each adapter needs to:
- Set `this.hostnames` (URL patterns to match)
- Implement `getMessages()` to return `[{ role, element, copyButton }, ...]`
- Optionally implement `findCopyButton(element)` to locate the copy button within a message

Then reload the extension from `chrome://extensions/`.

## Testing

The project uses Vitest with jsdom for fast adapter unit tests and Playwright for offline Chrome extension integration tests.

If you do not keep Node.js on the host machine, run the suite through Docker:

```sh
docker compose run --rm test
```

See `docs/testing.md` for the test architecture, Docker workflow, and the process for adding provider fixtures.

## Adding a New Site

1. Create `content/adapters/mysite.js` following the pattern of existing adapters.
2. Add it to the `js` array in `manifest.json` (load order matters: after `base.js`).
3. Add the site's URL to `matches` and `host_permissions` in `manifest.json`.
4. Reload the extension.

## Limitations

- The output format depends on what the site copies to the clipboard. Some sites copy plain text rather than Markdown — in that case, you'll get clean text without `**bold**` or `# heading` syntax. The adapter's `postProcess()` method can clean up site-specific artifacts.
- Streaming/in-progress messages are skipped if their copy button isn't yet rendered.

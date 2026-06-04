// content/adapters/base.js
// Base adapter. Subclasses implement site-specific selectors.

(function (global) {
  'use strict';

  class BaseAdapter {
    constructor() {
      this.name = 'base';
      this.hostnames = [];
    }

    matches(url) {
      return this.hostnames.some((h) => url.includes(h));
    }

    /**
     * Return the conversation title as a string, or null if not available.
     */
    getTitle() {
      return null;
    }

    /**
     * Find all message elements currently in the DOM.
     * Returns [{ role, element, copyButton }, ...]
     */
    getMessages() {
      return [];
    }

    /**
     * Determine the role of a message element.
     * Default: alternates user/assistant starting with 'user'.
     */
    getMessageRole(element, index, allElements) {
      return index % 2 === 0 ? 'user' : 'assistant';
    }

    /**
     * Optional: refine the captured text (e.g., strip site-specific artifacts).
     */
    postProcess(text, role) {
      return text;
    }

    /**
     * Find a copy button within a message element.
     */
    findCopyButton(messageEl) {
      const candidates = messageEl.querySelectorAll('button, [role="button"]');
      for (const btn of candidates) {
        const aria = (btn.getAttribute('aria-label') || '').toLowerCase();
        const testid = (btn.getAttribute('data-testid') || '').toLowerCase();
        const title = (btn.getAttribute('title') || '').toLowerCase();
        if (aria.includes('copy') || testid.includes('copy') || title.includes('copy')) {
          return btn;
        }
      }
      return null;
    }

    /**
     * Click a copy button reliably.
     */
    clickCopyButton(btn) {
      btn.click();
    }
  }

  global.AISnapperBaseAdapter = BaseAdapter;
})(window);

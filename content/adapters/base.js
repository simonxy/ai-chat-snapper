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
     * Override per-site to provide a title.
     */
    getTitle() {
      return null;
    }

    /**
     * Find all message elements in the current conversation.
     * Should return an array of { role: 'user'|'assistant'|'unknown', element: HTMLElement, copyButton: HTMLElement|null }.
     */
    getMessages() {
      return [];
    }

    /**
     * Determine the role of a message element.
     *
     * @param {HTMLElement} element - The message container.
     * @param {number} index - The 0-based index of this message in the full conversation.
     * @param {Array} allElements - The array of all message elements, in order.
     * @returns {'user'|'assistant'|'unknown'}
     *
     * Default implementation: alternates user/assistant starting with 'user'.
     * This relies on the caller having loaded the full conversation first
     * (e.g., via scrollThroughConversation), so index parity is meaningful.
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
     * Find a copy button within a message element. Default: look for buttons with copy-related attributes.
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

    /**
     * Optional: async full-conversation collector for virtualized lists.
     * Subclasses (DeepSeek) override this. Default: sync getMessages().
     */
    async collectAllMessages() {
      return this.getMessages();
    }
  }

  global.AISnapperBaseAdapter = BaseAdapter;
})(window);

// content/adapters/claude.js
// Claude (claude.ai)

(function (global) {
  'use strict';

  const Base = global.AISnapperBaseAdapter;

  class ClaudeAdapter extends Base {
    constructor() {
      super();
      this.name = 'Claude';
      this.hostnames = ['claude.ai'];
    }

    getTitle() {
      try {
        const el = document.querySelector('a[aria-current] span.sr-only');
        if (el && el.textContent) {
          return el.textContent.trim() + ' - ' + this.name;
        }
      } catch (e) {}

      return "Chat History - " + this.name;
    }

    /**
     * Find the main container of the Q&A messages
     */
    getMessageContainer() {
      const container = document.getElementById('main-content');
      if (!container) return null;
      return container;
    }

    /**
     * Find all currently-rendered message containers.
     */
    getMessageElements(messageContainer) {
      if (!messageContainer) {
        messageContainer = this.getMessageContainer();
      }

      if (!messageContainer) return [];

      const divs = messageContainer.querySelectorAll('div.contents:not([class*=" "])');
      return Array.from(divs).map(div => div.parentElement);
    }

    getMessages() {
      const candidates = this.getMessageElements();
      const messages = [];

      candidates.forEach((el, index) => {
        const copyBtn = this.findCopyButton(el);
        if (!copyBtn) return;

        const role = this.getMessageRole(null, index, null);

        messages.push({ role: role, element: el, copyButton: copyBtn });
      });

      return messages;
    }

    getScrollContainer() {
      return document.querySelector('[data-autoscroll-container="true"]');
    }

    findCopyButton(messageEl) {
      if (!messageEl) {
        throw new Error('Cannot find copy button on non-exist chat element.');
      }

      return messageEl.querySelector('button[aria-label="Copy"]');
    }
  }

  global.AISnapperAdapters = global.AISnapperAdapters || {};
  global.AISnapperAdapters.claude = ClaudeAdapter;
})(window);

// content/adapters/gemini.js
// Gemini (gemini.google.com)

(function (global) {
  'use strict';

  const Base = global.AISnapperBaseAdapter;

  class GeminiAdapter extends Base {
    constructor() {
      super();
      this.name = 'Gemini';
      this.hostnames = ['gemini.google.com'];
    }

    /**
     * Gemini exposes the conversation title via aria-current="page".
     */
    getTitle() {
      try {
        const nav = document.querySelector('[aria-current="page"]');
        if (!nav) return null;
        const titleEl = nav.getElementsByClassName('title-text')[0];
        if (titleEl && titleEl.textContent) {
          return titleEl.textContent.trim() + ' - ' + this.name;
        }
      } catch (e) {}
      return "Chat History - " + this.name;
    }

    getChatHistory() {
      return document.getElementById('chat-history');
    }

    getConversationContainers() {
      const history = this.getChatHistory();
      if (!history) return [];
      return Array.from(history.getElementsByClassName('conversation-container'));
    }

    /**
     * Gemini uses custom elements to mark user vs assistant messages.
     * <user-query>  → user
     * <model-response> → assistant
     */
    getMessages() {
      const containers = this.getConversationContainers();
      const messages = [];

      containers.forEach((container) => {
        const userQueries = container.getElementsByTagName('user-query');
        for (const uq of userQueries) {
          const copyBtn = this.findUserCopyButton(uq);
          if (copyBtn) {
            messages.push({ role: 'user', element: uq, copyButton: copyBtn });
          }
        }

        const modelResponses = container.getElementsByTagName('model-response');
        for (const mr of modelResponses) {
          const copyBtn = this.findAssistantCopyButton(mr);
          if (copyBtn) {
            messages.push({ role: 'assistant', element: mr, copyButton: copyBtn });
          }
        }
      });

      return messages;
    }

    getScrollContainer() {
      const el = this.getChatHistory();
      if (!el)
        return null;

      return el.getElementsByTagName('infinite-scroller')[0];
    }

    findUserCopyButton(userQueryEl) {
      const testIdEl = userQueryEl.querySelector('[data-test-id="prompt-copy-button"]');
      if (testIdEl) {
        const inner = testIdEl.querySelector('button');
        if (inner) return inner;
        return testIdEl;
      }

      const ariaBtn = userQueryEl.querySelector('button[aria-label*="Copy prompt" i]');
      if (ariaBtn) return ariaBtn;

      return this.findGenericCopyButton(userQueryEl);
    }

    findAssistantCopyButton(modelResponseEl) {
      const copyBtnEl = modelResponseEl.querySelector('copy-button');
      if (copyBtnEl) {
        const inner = this.findButtonInCustomElement(copyBtnEl);
        if (inner) return inner;
        return copyBtnEl;
      }

      const ariaBtn = modelResponseEl.querySelector(
        'button[aria-label*="Copy" i], [aria-label*="Copy" i] button'
      );
      if (ariaBtn) return ariaBtn;

      return this.findGenericCopyButton(modelResponseEl);
    }

    findButtonInCustomElement(el) {
      const directBtn = el.querySelector('button');
      if (directBtn) return directBtn;

      if (el.shadowRoot) {
        const shadowBtn = el.shadowRoot.querySelector('button');
        if (shadowBtn) return shadowBtn;
        const shadowEls = el.shadowRoot.querySelectorAll('*');
        for (const child of shadowEls) {
          if (child.shadowRoot) {
            const deeper = this.findButtonInCustomElement(child);
            if (deeper) return deeper;
          }
        }
      }

      return null;
    }

    findGenericCopyButton(scope) {
      const labeled = scope.querySelector(
        'button[aria-label*="Copy" i], button[title*="Copy" i], [data-test-id*="copy" i]'
      );
      if (labeled) {
        if (labeled.tagName.toLowerCase() !== 'button') {
          const inner = labeled.querySelector('button');
          if (inner) return inner;
        }
        return labeled;
      }

      const iconEls = scope.querySelectorAll(
        '[data-mat-icon-name="copy"], mat-icon[fonticon="copy"]'
      );
      for (const iconEl of iconEls) {
        let parent = iconEl.parentElement;
        let attempts = 0;
        while (parent && attempts < 5) {
          if (
            parent.tagName === 'BUTTON' ||
            parent.tagName === 'GEM-ICON-BUTTON' ||
            parent.tagName === 'COPY-BUTTON' ||
            parent.getAttribute('role') === 'button' ||
            parent.hasAttribute('data-test-id')
          ) {
            if (parent.tagName === 'BUTTON') return parent;
            const inner = parent.querySelector('button');
            return inner || parent;
          }
          parent = parent.parentElement;
          attempts++;
        }
      }

      return null;
    }

    clickCopyButton(btn) {
      if (btn.tagName && btn.tagName.toLowerCase() !== 'button') {
        const inner = this.findButtonInCustomElement(btn);
        if (inner) {
          inner.click();
          return;
        }
      }
      btn.click();
    }

    getMessageRole(element, index, allElements) {
      const tag = element.tagName ? element.tagName.toLowerCase() : '';
      if (tag === 'user-query') return 'user';
      if (tag === 'model-response') return 'assistant';
      return super.getMessageRole(element, index, allElements);
    }
  }

  global.AISnapperAdapters = global.AISnapperAdapters || {};
  global.AISnapperAdapters.gemini = GeminiAdapter;
})(window);

// content/adapters/deepseek.js
// DeepSeek (chat.deepseek.com)

(function (global) {
  'use strict';

  const Base = global.AISnapperBaseAdapter;

  class DeepSeekAdapter extends Base {
    constructor() {
      super();
      this.name = 'DeepSeek';
      this.hostnames = ['chat.deepseek.com'];
    }

    /**
     * DeepSeek puts the conversation title in the header.
     * The selector you provided: .the-header div div
     */
    getTitle() {
      try {
        const el = document.querySelector('.the-header div div');
        if (el && el.textContent) {
          return el.textContent.trim() + ' - ' + this.name;
        }
      } catch (e) {}

      return "Chat History - " + this.name;
    }

    /**
     * The Table of Contents popover. If present, the conversation is long
     * enough that DeepSeek lazy-loads message content on demand.
     * 
     * document.querySelectorAll("div.ds-virtual-list-visible-items")[1].children
     */
    getTOC() {
      const tocs = document.querySelectorAll("div.ds-virtual-list-visible-items");
      return tocs.length > 1 ? tocs[1] : null;
    }

    /**
     * Get the list of TOC items that are clickable to navigate the viewport. 
     */
    getTocElements(toc) {
      if (!!toc) {
        return toc.children;
      }
    }

    /**
     * Find the main container of the Q&A messages
     */
    getMessageContainer() {
      const container = document.querySelector('.ds-virtual-list-visible-items');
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
      return Array.from(
        messageContainer.querySelectorAll(':scope > [data-virtual-list-item-key]'));
    }

    /**
     * Find the copy button within a message container.
     */
    findCopyButton(messageEl) {
      // Strategy 1: aria-label/title search
      const labeled = messageEl.querySelector(
        'button[aria-label*="Copy" i], button[title*="Copy" i], ' +
        '[role="button"][aria-label*="Copy" i], [role="button"][title*="Copy" i], ' +
        'button[aria-label*="复制"], button[title*="复制"], ' +
        '[role="button"][aria-label*="复制"], [role="button"][title*="复制"]'
      );
      if (labeled) return labeled;

      // Strategy 2: first ds-button in the action footer
      const footers = messageEl.querySelectorAll('.ds-flex');
      for (const footer of footers) {
        const dsButtons = Array.from(footer.querySelectorAll('[role="button"], button'))
          .filter((b) => (b.className || '').toString().includes('ds-button'));
        if (dsButtons.length > 0) return dsButtons[0];
      }

      // Strategy 3: last-resort — any button with an SVG
      const allButtons = messageEl.querySelectorAll('[role="button"], button');
      for (const btn of allButtons) {
        if (btn.querySelector('svg')) return btn;
      }
      return null;
    }

    sleep(ms) {
      return new Promise((r) => setTimeout(r, ms));
    }

    /**
     * Async collector that scrolls through the entire conversation first,
     * then resolves role for each message using index parity (no class-name sniffing).
     */
    async collectAllMessages() {
      const toc = this.getTOC();
      const tocItems = this.getTocElements(toc);
      const messageElements = this.getMessageElements();

      return this.getCopyButtonsThroughTOC(tocItems, messageElements);
    }

    /**
     * Sync fallback — for whatever's currently in the DOM.
     */
    getMessages() {
      const elements = this.getMessageElements();

      return elements
        .map((el, index) => {
          const copyButton = this.findCopyButton(el);
          const role = this.getMessageRole(el, index, elements);
          return copyButton ? { role: role, element: el, copyButton: copyButton } : null;
        })
        .filter(Boolean);
    }
  }

  global.AISnapperAdapters = global.AISnapperAdapters || {};
  global.AISnapperAdapters.deepseek = DeepSeekAdapter;
})(window);

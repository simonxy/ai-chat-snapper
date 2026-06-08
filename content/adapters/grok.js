// content/adapters/grok.js
// Grok (grok.com)

(function (global) {
  'use strict';

  const Base = global.AISnapperBaseAdapter;

  class GrokAdapter extends Base {
    constructor() {
      super();
      this.name = 'Grok';
      this.hostnames = ['grok.com'];
    }

    /**
     * Grok puts the conversation title in the header.
     * The selector you provided: .the-header div div
     */
    getTitle() {
      try {
        const el = document.querySelector('a.bg-button-ghost-hover.border-border-l1');
        if (el && el.textContent) {
          return el.textContent.trim() + ' - ' + this.name;
        }
      } catch (e) {}

      return "Chat History - " + this.name;
    }

    /**
     * The Table of Contents popover. If present, the conversation is long
     * enough that Grok lazy-loads message content on demand.
     * 
     * document.querySelectorAll("div.ds-virtual-list-visible-items")[1].children
     */
    getTOC() {
      const el = document.querySelector('button[aria-label="Navigate to previous message"]');
      if (!el)
        return null;

      return el.parentNode;
    }

    /**
     * Get the list of TOC items that are clickable to navigate the viewport. 
     * Grok has both User Prompt and AI Response in the TOC. To be backward
     * compatible with the interface, I filter the list to have only prompts.
     */
    getTocElements() {
      return Array.from(
          document.querySelectorAll('button[aria-label="Go to response"]')
        ).filter((_, index) => index % 2 === 0);
    }

    /**
     * Find the main container of the Q&A messages
     */
    getMessageContainer() {
      const container = document.querySelector('div[class*="@container/mainview"]');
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
        document.querySelectorAll('div[id^="response-"]'));
    }

    /**
     * Find the copy button within a message container.
     */
    findCopyButton(messageEl) {
      if (!messageEl)
        return null;

      return messageEl.querySelector('button[aria-label="Copy"]');
    }

    sleep(ms) {
      return new Promise((r) => setTimeout(r, ms));
    }

    /**
     * Async collector that scrolls through the entire conversation first,
     * then resolves role for each message using index parity (no class-name sniffing).
     */
    async collectAllMessages() {
      const tocItems = this.getTocElements();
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
  global.AISnapperAdapters.grok = GrokAdapter;
})(window);

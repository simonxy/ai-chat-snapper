// content/adapters/chatgpt.js
// ChatGPT (chat.openai.com / chatgpt.com)

(function (global) {
  'use strict';

  const Base = global.AISnapperBaseAdapter;

  class ChatGPTAdapter extends Base {
    constructor() {
      super();
      this.name = 'ChatGPT';
      this.hostnames = ['chat.openai.com', 'chatgpt.com'];
    }

    // ---------------------------------------------------------------------
    // Title
    // ---------------------------------------------------------------------

    getTitle() {
      try {
        const active = document.querySelector('[data-active] span');
        if (active && active.textContent) {
          return active.textContent.trim() + ' - ' + this.name;
        }
      } catch (e) {}
      return null;
    }

    // ---------------------------------------------------------------------
    // DOM accessors
    // ---------------------------------------------------------------------

    getMessageContainer() {
      return document.querySelector('[role="presentation"]');
    }

    getMessageElements() {
      return Array.from(document.querySelectorAll('div[data-turn-id-container]'));
    }

    /**
     * The Table of Contents popover. If present, the conversation is long
     * enough that ChatGPT lazy-loads message content on demand.
     */
    getTOC() {
      const tocs = document.getElementsByClassName('relative items-start');
      return tocs.length > 0 ? tocs[0] : null;
    }

    getTocElements(toc) {
      if (!toc) return [];
      return Array.from(toc.getElementsByTagName('button'));
    }

    // ---------------------------------------------------------------------
    // Sync message discovery (short conversations)
    // ---------------------------------------------------------------------

    /**
     * Simple Q&A without TOC, everything is in DOM
     */
    getMessages() {
      const containers = this.getMessageElements();

      return containers
        .map((el, index) => {
          const copyBtn = this.findCopyButton(el);
          if (!copyBtn) return null;
          const role = this.getMessageRole(el, index, containers);
          return { role: role, element: el, copyButton: copyBtn };
        })
        .filter(Boolean);
    }

    // ---------------------------------------------------------------------
    // Copy button discovery
    // ---------------------------------------------------------------------

    /**
     * User messages (even index): button[aria-label="Copy message"]
     * Assistant messages (odd index): button[aria-label="Copy response"]
     */
    findCopyButton(messageEl) {
      return messageEl
        .querySelector('[aria-label="Copy message"], [aria-label="Copy response"]');
    }

    // ---------------------------------------------------------------------
    // Role detection
    // ---------------------------------------------------------------------

    getMessageRole(element, index, allElements) {
      return index % 2 === 0 ? 'user' : 'assistant';
    }

    // ---------------------------------------------------------------------
    // Async full-conversation collector (long conversations with TOC)
    // ---------------------------------------------------------------------

    /**
     * For long ChatGPT conversations:
     *   1. The data-turn-id-container elements exist in the DOM from the start
     *      (they're just empty or have placeholder content).
     *   2. Clicking a TOC button populates the content into the existing
     *      containers — it does NOT create new DOM elements.
     *   3. We detect "populated" by checking for the presence of the copy
     *      button, which only exists when the message is fully rendered.
     *
     * Strategy:
     *   - Get all containers once (stable list).
     *   - Click each TOC button.
     *   - After each click, wait for the relevant containers to gain copy
     *     buttons (i.e., become populated).
     *   - At the end, build the message list from all containers.
     */
    async collectAllMessages(onProgress) {
      const tocButtons = this.getTocElements(this.getTOC());
      const allContainers = this.getMessageElements();
      console.log(
        `[AI Snapper] ChatGPT: ${allContainers.length} containers, ` +
        `${tocButtons.length} TOC buttons`
      );
      return this.getCopyButtonsThroughTOC(tocButtons, allContainers);
    }

    /**
     * Compile a list of container element placeholders with their correspoding
     * TOC elements into the format for final processing.
     */
    buildMessagesThroughTOC(containers, tocs) {
      return containers
        .map((el, index) => {
          // const copyBtn = this.findCopyButton(el, index);
          // if (!copyBtn) return null;
          const role = this.getMessageRole(el, index, containers);
          return { role: role, element: el, copyButton: null,  toc: tocs[Math.floor(index / 2)]};
        })
        .filter(Boolean);
    }

    // ---------------------------------------------------------------------
    // Utilities
    // ---------------------------------------------------------------------

    sleep(ms) {
      return new Promise((r) => setTimeout(r, ms));
    }
  }

  global.AISnapperAdapters = global.AISnapperAdapters || {};
  global.AISnapperAdapters.chatgpt = ChatGPTAdapter;
})(window);

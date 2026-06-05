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

    getMainArea() {
      return document.querySelector('[role="presentation"]');
    }

    getMessageContainers() {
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

    getTOCButtons() {
      const toc = this.getTOC();
      if (!toc) return [];
      return Array.from(toc.getElementsByTagName('button'));
    }

    // ---------------------------------------------------------------------
    // Sync message discovery (short conversations)
    // ---------------------------------------------------------------------

    getMessages() {
      const containers = this.getMessageContainers();
      return this.buildMessagesFromContainers(containers);
    }

    // ---------------------------------------------------------------------
    // Copy button discovery
    // ---------------------------------------------------------------------

    /**
     * User messages (even index): button[aria-label="Copy message"]
     * Assistant messages (odd index): button[aria-label="Copy response"]
     */
    findCopyButton(messageEl, index) {
      const isUser = index % 2 === 0;
      const ariaLabel = isUser ? 'Copy message' : 'Copy response';
      return messageEl.querySelector(`button[aria-label="${ariaLabel}"]`);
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
      const tocButtons = this.getTOCButtons();

      // Short conversation: everything's already loaded
      if (tocButtons.length === 0) {
        return this.getMessages();
      }

      const allContainers = this.getMessageContainers();
      console.log(
        `[AI Snapper] ChatGPT: ${allContainers.length} containers, ` +
        `${tocButtons.length} TOC buttons`
      );

      // Click each TOC button to trigger content population
      // for (let i = 0; i < tocButtons.length; i++) {
      //   if (onProgress) onProgress(i + 1, tocButtons.length);

      //   try {
      //     tocButtons[i].click();
      //   } catch (e) {
      //     console.warn('[AI Snapper] TOC button click failed at', i, e);
      //     continue;
      //   }

      //   // Wait for containers to be populated (signaled by copy button appearance)
      //   // this.waitForContainersToPopulate(allContainers[i], 2000);
      // }

      // Final wait for any trailing renders
      // await this.sleep(500);

      // Build the final message list
      return this.buildMessagesThroughTOC(allContainers, tocButtons);
    }

    /**
     * Wait until all (or most) containers have their copy buttons.
     * Polls every pollInterval ms. Exits early if all containers are ready.
     * Hard timeout at timeoutMs to prevent blocking.
     */
    // waitForContainersToPopulate(container, timeoutMs) {
    //   const pollInterval = 150;
    //   const startTime = Date.now();

    //   const countReady = () => {
    //     let ready = 0;
    //     for (let i = 0; i < containers.length; i++) {
    //       const btn = this.findCopyButton(containers[i], i);
    //       if (btn) ready++;
    //     }
    //     return ready;
    //   };

    //   // Quick first check
    //   if (countReady() === containers.length) return;

    //   // Poll until ready or timeout
    //   while (Date.now() - startTime < timeoutMs) {
    //     await this.sleep(pollInterval);
    //     if (countReady() === containers.length) return;
    //   }
    // }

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

    /**
     * Convert a list of container elements into the final message format.
     */
    buildMessagesFromContainers(containers) {
      return containers
        .map((el, index) => {
          const copyBtn = this.findCopyButton(el, index);
          if (!copyBtn) return null;
          const role = this.getMessageRole(el, index, containers);
          return { role: role, element: el, copyButton: copyBtn };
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

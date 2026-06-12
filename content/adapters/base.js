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
     * Locate the element that holds all the Q&A in the DOM
     * Returns DOM element if found, or null
     */
    getMessageContainer() {
      return null;
    }

    getMessageElements() {
      return [];
    }

    /**
     * The Table of Content (TOC) Element
     */
    getTOC() {
      return null;
    }

    /**
     * List of TOC items that are clickable
     */
    getTocElements() {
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
     * Locate the element that should be scrolled to force lazy chat content
     * to render. Many providers scroll the document; some use an inner pane.
     */
    getScrollContainer() {
      return null;
    }

    /**
     * Try to mimic the user scroll to load the messages from the top
     */
    async scrollToLoadEntireChat(scrollContainer) {
        let unchangedCount = 0;
        let lastHeight = 0;

        while (unchangedCount < 3) {
            scrollContainer.scrollTop = 0;

            await new Promise(r => setTimeout(r, 1000));

            const height = scrollContainer.scrollHeight;

            console.log({
                scrollHeight: height,
                delta: height - lastHeight
            });

            if (height === lastHeight) {
                unchangedCount++;
            } else {
                unchangedCount = 0;
            }

            lastHeight = height;
        }
    }

    /**
     * The JS generator to mimic the human interaction to click the items
     * in the TOC (if present) and fetch the data sequentially. I find 
     * this is the most reliable way to capture the content of the long conversation.
     * 
     * tocItems, Array of DOM Elements of button type
     * messageElements, DOM element that holds all the Q&A
     * 
     * *********
     * // Using the generator
     * const fetchGen = getCopyButtonsThroughTOC();
     * 
     * async function processData() {
     *     for await (const value of fetchGen) {
     *         console.log('Fetched data:', value);
     *     }
     * }
     * 
     * processData();
     * 
     */
    *getCopyButtonsThroughTOC(tocItems, messageElements) {
        const checkInterval = 100; // milliseconds

        const checkForCopyButton = async (el, resolve) => {
            let copyBtn = await this.findCopyButton(el);
            if (copyBtn) {
                resolve(copyBtn);
            } else {
                setTimeout(() => checkForCopyButton(el, resolve), checkInterval);
            }
        };

        // 1. Changed to a standard for loop with index
        for (let index = 0; index < tocItems.length; index++) {
            const btn = tocItems[index];
            btn.click();

            if (tocItems.length * 2 != messageElements.length) {
              messageElements = this.getMessageElements();
            }

            // Q&As are always in pairs
            // 2. Changed to a standard for...of loop
            const indices = [2 * index, 2 * index + 1];
            for (const midx of indices) {
                let el = messageElements[midx];

                // This now works perfectly because we are directly inside the generator!
                yield new Promise((resolve) => {
                    checkForCopyButton(el, resolve); // Start the checking process
                });
            }
        }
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

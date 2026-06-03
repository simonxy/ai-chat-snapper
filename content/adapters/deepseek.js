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
     * Find the scrollable container that holds the virtualized message list.
     */
    getScrollContainer() {
      const list = document.querySelector('.ds-virtual-list-visible-items');
      if (list) {
        let el = list;
        while (el && el !== document.body) {
          const style = window.getComputedStyle(el);
          const overflowY = style.overflowY;
          if ((overflowY === 'auto' || overflowY === 'scroll') && el.scrollHeight > el.clientHeight) {
            return el;
          }
          el = el.parentElement;
        }
        return list;
      }
      return null;
    }

    /**
     * Find all currently-rendered message containers.
     */
    getMessageElements() {
      const list = document.querySelector('.ds-virtual-list-visible-items');
      if (!list) return [];
      return Array.from(list.querySelectorAll(':scope > [data-virtual-list-item-key]'));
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

    /**
     * Scroll through the virtualized list, calling onBatch with newly-rendered message elements.
     */
    async scrollThroughConversation(onBatch) {
      const scrollEl = this.getScrollContainer();
      if (!scrollEl) {
        const all = this.getMessageElements();
        if (all.length > 0) await onBatch(all);
        return;
      }

      scrollEl.scrollTop = 0;
      await this.sleep(400);
      await onBatch(this.getMessageElements());

      const seenKeys = new Set();
      this.getMessageElements().forEach((el) => {
        const key = el.getAttribute('data-virtual-list-item-key');
        if (key) seenKeys.add(key);
      });

      const clientHeight = scrollEl.clientHeight || 600;
      const stepSize = Math.max(200, Math.floor(clientHeight * 0.6));
      const maxSteps = 200;
      let stagnantSteps = 0;

      for (let i = 0; i < maxSteps; i++) {
        scrollEl.scrollTop += stepSize;
        await this.sleep(250);

        const current = this.getMessageElements();
        const newOnes = current.filter((el) => {
          const key = el.getAttribute('data-virtual-list-item-key');
          return key && !seenKeys.has(key);
        });

        if (newOnes.length > 0) {
          newOnes.forEach((el) => {
            const key = el.getAttribute('data-virtual-list-item-key');
            if (key) seenKeys.add(key);
          });
          await onBatch(newOnes);
          stagnantSteps = 0;
        } else {
          stagnantSteps++;
        }

        if (scrollEl.scrollTop + scrollEl.clientHeight >= scrollEl.scrollHeight - 5) {
          await this.sleep(400);
          const finalNew = this.getMessageElements().filter((el) => {
            const key = el.getAttribute('data-virtual-list-item-key');
            return key && !seenKeys.has(key);
          });
          if (finalNew.length > 0) {
            finalNew.forEach((el) => {
              const key = el.getAttribute('data-virtual-list-item-key');
              if (key) seenKeys.add(key);
            });
            await onBatch(finalNew);
          }
          break;
        }

        if (stagnantSteps >= 5) break;
      }

      scrollEl.scrollTop = scrollEl.scrollHeight;
    }

    sleep(ms) {
      return new Promise((r) => setTimeout(r, ms));
    }

    /**
     * Async collector that scrolls through the entire conversation first,
     * then resolves role for each message using index parity (no class-name sniffing).
     */
    async collectAllMessages() {
      const allElements = [];
      const seenKeys = new Set();

      await this.scrollThroughConversation(async (batch) => {
        for (const el of batch) {
          const key = el.getAttribute('data-virtual-list-item-key');
          if (!key || seenKeys.has(key)) continue;
          seenKeys.add(key);
          allElements.push(el);
        }
      });

      // Sort by DOM order
      allElements.sort((a, b) => {
        const pos = a.compareDocumentPosition(b);
        if (pos & Node.DOCUMENT_POSITION_FOLLOWING) return -1;
        if (pos & Node.DOCUMENT_POSITION_PRECEDING) return 1;
        return 0;
      });

      // Now resolve copy button + role for each, using the base's index-parity role logic
      return allElements.map((el, index) => {
        const copyButton = this.findCopyButton(el);
        const role = this.getMessageRole(el, index, allElements);
        return { role, element: el, copyButton };
      });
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
          return copyButton ? { role, element: el, copyButton } : null;
        })
        .filter(Boolean);
    }
  }

  global.AISnapperAdapters = global.AISnapperAdapters || {};
  global.AISnapperAdapters.deepseek = DeepSeekAdapter;
})(window);

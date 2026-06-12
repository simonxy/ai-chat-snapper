// content/adapters/qwen.js
// Qwen (chat.qwen.ai), no TOC

(function (global) {
  'use strict';

  const Base = global.AISnapperBaseAdapter;

  class QwenAdapter extends Base {
    constructor() {
      super();
      this.name = 'Qwen';
      this.hostnames = ['chat.qwen.ai', 'qwenlm.ai'];
    }

    getTitle() {
      try {
        const el = document.querySelector('a.chat-item-drag-active');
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
      const container = document.querySelector('div#chat-message-container');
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
        messageContainer.getElementsByClassName('qwen-chat-message'));
    }

    getMessages() {
      // Qwen uses message bubbles with action buttons at the bottom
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
      return document.getElementById('chat-messages-scroll-container');
    }

    findCopyButton(messageEl) {
      if (!messageEl) {
        throw new Error('Cannot find copy button on non-exist chat element.');
      }

      return messageEl.querySelector('div.qwen-chat-package-comp-new-action-control-container-copy');
    }
  }

  global.AISnapperAdapters = global.AISnapperAdapters || {};
  global.AISnapperAdapters.qwen = QwenAdapter;
})(window);


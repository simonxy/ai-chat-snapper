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

    getMessages() {
      // ChatGPT uses [data-message-author-role] on message container
      const nodes = document.querySelectorAll('[data-message-author-role]');
      const messages = [];
      nodes.forEach((el) => {
        const role = el.getAttribute('data-message-author-role'); // "user" or "assistant"
        const copyBtn = this.findCopyButton(el);
        if (copyBtn) {
          messages.push({
            role: role === 'user' ? 'user' : 'assistant',
            element: el,
            copyButton: copyBtn,
          });
        }
      });
      return messages;
    }

    findCopyButton(messageEl) {
      // ChatGPT's copy button has data-testid="copy-turn-action-button"
      const testidBtn = messageEl.querySelector('[data-testid="copy-turn-action-button"]');
      if (testidBtn) return testidBtn;

      // Fallback: any button with copy-related aria-label
      const buttons = messageEl.querySelectorAll('button');
      for (const btn of buttons) {
        const aria = (btn.getAttribute('aria-label') || '').toLowerCase();
        if (aria.includes('copy')) return btn;
      }
      return null;
    }
  }

  global.AISnapperAdapters = global.AISnapperAdapters || {};
  global.AISnapperAdapters.chatgpt = ChatGPTAdapter;
})(window);


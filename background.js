// background/background.js

chrome.runtime.onInstalled.addListener(() => {
  console.log('[AI Chat Snapper] installed');
});

// Optional: keyboard shortcut to trigger snap
// Users can bind Ctrl+Shift+S in chrome://extensions/shortcuts
chrome.commands?.onCommand.addListener((command) => {
  if (command === 'snap-conversation') {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]) {
        chrome.tabs.sendMessage(tabs[0].id, { type: 'SNAP_NOW' });
      }
    });
  }
});

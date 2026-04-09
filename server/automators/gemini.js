const BaseAutomator = require('./base');

/**
 * Gemini Automator
 * Automates the Google Gemini web interface at gemini.google.com
 *
 * ── Selectors (update if site DOM changes) ───────────────────
 * Input:    .ql-editor | rich-textarea | [contenteditable]
 * Send:     button[aria-label*="Send"] | .send-button
 * Response: .model-response-text | .message-content
 */
class GeminiAutomator extends BaseAutomator {
  constructor(page) {
    super(page, {
      name: 'Gemini',
      url: 'https://gemini.google.com/app',
      color: '#8b5cf6',
      icon: '💎',
    });
  }

  async newChat() {
    await this.page.goto(this.url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await this.page.waitForTimeout(3000);
    await this.dismissModals();

    // Try to start a new chat if we're on an existing conversation
    try {
      const newChatBtn = await this.findElement([
        'button[aria-label*="New chat"]',
        'a[href*="/app"]',
        'button:has-text("New chat")',
      ], 2000);
      if (newChatBtn) {
        await newChatBtn.click();
        await this.page.waitForTimeout(2000);
      }
    } catch (e) { /* already on new chat */ }
  }

  async typePrompt(text) {
    const input = await this.findElement([
      '.ql-editor',
      'rich-textarea [contenteditable="true"]',
      '.input-area [contenteditable="true"]',
      '[contenteditable="true"]',
      '[role="textbox"]',
    ], 10000);

    if (!input) throw new Error('Could not find Gemini input field');
    await this.fillInput(input, text);
  }

  async send() {
    const sendBtn = await this.findElement([
      'button[aria-label*="Send message"]',
      'button[aria-label*="Send"]',
      '.send-button',
      'button.send',
      '[data-test-id="send-button"]',
    ], 5000);

    if (sendBtn) {
      await sendBtn.click();
    } else {
      await this.page.keyboard.press('Enter');
    }
  }

  async waitForResponse() {
    await this.page.waitForTimeout(3000);
    await this.waitForContentStable();
  }

  async extractResponse() {
    const text = await this.getLastElementText([
      '.model-response-text .markdown',
      '.response-container-content',
      '.message-content',
      'model-response .markdown-content',
      '.response-content',
      // Fallback: find any message-like container
      '[class*="model"] [class*="content"]',
      '[class*="response"] [class*="text"]',
    ]);

    if (!text) throw new Error('Could not extract Gemini response');
    return text;
  }
}

module.exports = GeminiAutomator;

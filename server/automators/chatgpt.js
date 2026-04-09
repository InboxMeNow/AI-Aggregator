const BaseAutomator = require('./base');

/**
 * ChatGPT Automator
 * Automates the ChatGPT web interface at chatgpt.com
 *
 * ── Selectors (update if site DOM changes) ───────────────────
 * Input:    #prompt-textarea | [contenteditable][data-placeholder]
 * Send:     [data-testid="send-button"]
 * Stop:     [data-testid="stop-button"]
 * Response: [data-message-author-role="assistant"] .markdown
 */
class ChatGPTAutomator extends BaseAutomator {
  constructor(page) {
    super(page, {
      name: 'ChatGPT',
      url: 'https://chatgpt.com',
      color: '#10a37f',
      icon: '🤖',
    });
  }

  async newChat() {
    await this.page.goto(this.url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await this.page.waitForTimeout(3000);
    await this.dismissModals();
  }

  async typePrompt(text) {
    const input = await this.findElement([
      '#prompt-textarea',
      'div[contenteditable="true"]',
      'textarea[placeholder]',
    ], 10000);

    if (!input) throw new Error('Could not find ChatGPT input field');
    await this.fillInput(input, text);
  }

  async send() {
    const sendBtn = await this.findElement([
      '[data-testid="send-button"]',
      'button[aria-label*="Send"]',
      'button[aria-label*="send"]',
    ], 5000);

    if (sendBtn) {
      await sendBtn.click();
    } else {
      // Fallback: press Enter
      await this.page.keyboard.press('Enter');
    }
  }

  async waitForResponse() {
    await this.page.waitForTimeout(3000);

    try {
      // Wait for stop button (= response is generating)
      const stopBtn = this.page.locator('[data-testid="stop-button"], button[aria-label*="Stop"]').first();
      await stopBtn.waitFor({ state: 'visible', timeout: 15000 });
      // Wait for stop button to disappear (= response complete)
      await stopBtn.waitFor({ state: 'hidden', timeout: this.timeout });
      await this.page.waitForTimeout(1000);
    } catch (e) {
      // Fallback: content stability
      await this.waitForContentStable();
    }
  }

  async extractResponse() {
    const text = await this.getLastElementText([
      '[data-message-author-role="assistant"] .markdown',
      '.agent-turn .markdown',
      '[data-testid*="conversation-turn"]:last-child .markdown',
      '.group\\/conversation-turn:last-child .markdown',
    ]);

    if (!text) throw new Error('Could not extract ChatGPT response');
    return text;
  }
}

module.exports = ChatGPTAutomator;

const BaseAutomator = require('./base');

/**
 * Grok Automator
 * Automates the Grok web interface at grok.com
 *
 * ── Selectors (update if site DOM changes) ───────────────────
 * Input:    textarea | [role="textbox"]
 * Send:     button with send icon
 * Response: response message container
 */
class GrokAutomator extends BaseAutomator {
  constructor(page) {
    super(page, {
      name: 'Grok',
      url: 'https://grok.com',
      color: '#ef4444',
      icon: '⚡',
    });
  }

  async newChat() {
    await this.page.goto(this.url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await this.page.waitForTimeout(3000);
    await this.dismissModals();

    // Try starting a new conversation
    try {
      const newBtn = await this.findElement([
        'a[href="/"]',
        'button:has-text("New")',
        'button:has-text("New conversation")',
        '[aria-label*="New chat"]',
      ], 2000);
      if (newBtn) {
        await newBtn.click();
        await this.page.waitForTimeout(2000);
      }
    } catch (e) { /* already on new chat */ }
  }

  async typePrompt(text) {
    const input = await this.findElement([
      'textarea',
      '[role="textbox"]',
      '[contenteditable="true"]',
      'input[type="text"]',
    ], 10000);

    if (!input) throw new Error('Could not find Grok input field');
    await this.fillInput(input, text);
  }

  async send() {
    const sendBtn = await this.findElement([
      'button[aria-label*="Send"]',
      'button[aria-label*="send"]',
      'button[aria-label*="Submit"]',
      'button[type="submit"]',
      // Grok's send button might be an icon button
      'button:has(svg)',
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
      '[class*="message"][class*="assistant"]',
      '[class*="response"] [class*="content"]',
      '[class*="answer"] [class*="text"]',
      '[data-testid*="response"]',
      // Fallback: try common patterns
      '.prose:last-of-type',
      '.markdown:last-of-type',
    ]);

    if (!text) throw new Error('Could not extract Grok response');
    return text;
  }
}

module.exports = GrokAutomator;

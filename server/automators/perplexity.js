const BaseAutomator = require('./base');

/**
 * Perplexity Automator
 * Automates the Perplexity web interface at perplexity.ai
 *
 * ── Selectors (update if site DOM changes) ───────────────────
 * Input:    textarea in the search/chat area
 * Send:     submit button or Enter key
 * Response: answer container with prose content
 */
class PerplexityAutomator extends BaseAutomator {
  constructor(page) {
    super(page, {
      name: 'Perplexity',
      url: 'https://www.perplexity.ai',
      color: '#06b6d4',
      icon: '🔍',
    });
  }

  async newChat() {
    await this.page.goto(this.url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await this.page.waitForTimeout(3000);
    await this.dismissModals();

    // Click "New Thread" if available
    try {
      const newBtn = await this.findElement([
        'a[href="/"]',
        'button:has-text("New")',
        'button:has-text("New Thread")',
        '[aria-label*="New"]',
      ], 2000);
      if (newBtn) {
        await newBtn.click();
        await this.page.waitForTimeout(2000);
      }
    } catch (e) { /* already on home */ }
  }

  async typePrompt(text) {
    const input = await this.findElement([
      'textarea[placeholder]',
      'textarea',
      '[role="textbox"]',
      '[contenteditable="true"]',
    ], 10000);

    if (!input) throw new Error('Could not find Perplexity input field');
    await this.fillInput(input, text);
  }

  async send() {
    const sendBtn = await this.findElement([
      'button[aria-label*="Submit"]',
      'button[aria-label*="Send"]',
      'button[aria-label*="Search"]',
      'button[type="submit"]',
      'button:has(svg[data-icon="arrow-right"])',
    ], 5000);

    if (sendBtn) {
      await sendBtn.click();
    } else {
      await this.page.keyboard.press('Enter');
    }
  }

  async waitForResponse() {
    await this.page.waitForTimeout(5000); // Perplexity searches sources first

    // Wait for "Searching..." or loading to complete
    try {
      const loading = this.page.locator('[class*="loading"], [class*="searching"], .animate-pulse').first();
      await loading.waitFor({ state: 'visible', timeout: 10000 });
      await loading.waitFor({ state: 'hidden', timeout: this.timeout });
      await this.page.waitForTimeout(2000);
    } catch (e) {
      // Fallback
      await this.waitForContentStable();
    }
  }

  async extractResponse() {
    const text = await this.getLastElementText([
      '.prose',
      '[class*="answer"] [class*="content"]',
      '[class*="response"]',
      '.markdown-content',
      // Perplexity-specific
      '[class*="AnswerText"]',
      '[class*="result-content"]',
    ]);

    if (!text) throw new Error('Could not extract Perplexity response');
    return text;
  }
}

module.exports = PerplexityAutomator;

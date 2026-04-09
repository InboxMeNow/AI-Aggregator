const BaseAutomator = require('./base');

/**
 * Claude Automator
 * Automates the Claude web interface at claude.ai
 *
 * ── Selectors (updated 2026-04) ──────────────────────────
 * Input:    div[aria-label="Write your prompt to Claude"] | .tiptap.ProseMirror
 * Send:     button[aria-label="Send message"]
 * Response: .font-claude-message | .prose
 */
class ClaudeAutomator extends BaseAutomator {
  constructor(page) {
    super(page, {
      name: 'Claude',
      url: 'https://claude.ai',
      color: '#f97316',
      icon: '🧠',
    });
  }

  async newChat() {
    await this.page.goto('https://claude.ai/new', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await this.page.waitForTimeout(3000);

    // Handle Cloudflare "Just a moment..." challenge
    await this.handleCloudflare();

    await this.dismissModals();
  }

  /**
   * Detect and wait for Cloudflare challenge.
   * The user must manually solve it once — after that, cookie is saved.
   */
  async handleCloudflare() {
    const maxWait = 60000; // Wait up to 60 seconds for manual solving
    const startTime = Date.now();

    while (Date.now() - startTime < maxWait) {
      const title = await this.page.title();
      const url = this.page.url();

      // Check if we're past Cloudflare
      if (!title.includes('Just a moment') &&
          !url.includes('challenge_redirect') &&
          !url.includes('challenges.cloudflare')) {
        return; // Cloudflare passed!
      }

      console.log(`    🛡️  ${this.name}: Cloudflare challenge — đợi người dùng xác nhận...`);

      // Try clicking the Cloudflare turnstile checkbox if it exists
      try {
        const turnstile = this.page.frameLocator('iframe[src*="challenges.cloudflare"]');
        const checkbox = turnstile.locator('input[type="checkbox"], .ctp-checkbox-label, label');
        if (await checkbox.isVisible({ timeout: 2000 })) {
          await checkbox.click().catch(() => {});
        }
      } catch (e) { /* iframe might not be accessible */ }

      await this.page.waitForTimeout(5000);
    }

    // After 60s, check one more time
    const title = await this.page.title();
    if (title.includes('Just a moment')) {
      throw new Error('Claude: Cloudflare challenge timeout — hãy mở tab Claude trong Chrome và verify thủ công');
    }
  }

  async typePrompt(text) {
    const input = await this.findElement([
      'div[aria-label="Write your prompt to Claude"]',
      '.tiptap.ProseMirror',
      '[contenteditable="true"].ProseMirror',
      'div[contenteditable="true"][role="textbox"]',
      'div[contenteditable="true"]',
      'fieldset [contenteditable="true"]',
      '[role="textbox"]',
    ], 15000);

    if (!input) throw new Error('Could not find Claude input field');

    // Click to focus
    await input.click();
    await this.page.waitForTimeout(300);

    // Use keyboard to type (most reliable for ProseMirror/TipTap editors)
    await this.page.keyboard.type(text, { delay: 10 });
    await this.page.waitForTimeout(500);
  }

  async send() {
    await this.page.waitForTimeout(500);

    const sendBtn = await this.findElement([
      'button[aria-label="Send message"]',
      'button[aria-label*="Send"]',
      'button[aria-label*="send"]',
      'button:has-text("Send")',
      'fieldset button[type="button"]:not([aria-label*="voice"])',
    ], 5000);

    if (sendBtn) {
      await sendBtn.click();
    } else {
      await this.page.keyboard.press('Enter');
    }
  }

  async waitForResponse() {
    await this.page.waitForTimeout(3000);

    try {
      // Claude shows a "Stop" button while generating
      const stopBtn = this.page.locator('button:has-text("Stop"), button[aria-label*="Stop"]').first();
      await stopBtn.waitFor({ state: 'visible', timeout: 15000 });
      await stopBtn.waitFor({ state: 'hidden', timeout: this.timeout });
      await this.page.waitForTimeout(1500);
    } catch (e) {
      await this.waitForContentStable();
    }
  }

  async extractResponse() {
    const text = await this.getLastElementText([
      '.font-claude-message',
      '[data-testid*="assistant-message"]',
      '[data-testid*="assistant"] .prose',
      '.prose:not([contenteditable])',
      '[class*="assistant"] [class*="markdown"]',
      '.grid-cols-1 > div:last-child .prose',
      '[class*="message"]:last-child [class*="content"]',
      '.response-content',
    ]);

    if (!text) throw new Error('Could not extract Claude response');
    return text;
  }
}

module.exports = ClaudeAutomator;

/**
 * BaseAutomator — Abstract base class for all AI chat automators.
 *
 * Each subclass implements service-specific logic for:
 *   - Finding the input field
 *   - Clicking send
 *   - Detecting when the response is complete
 *   - Extracting the response text
 */
class BaseAutomator {
  constructor(page, config) {
    this.page = page;
    this.name = config.name;
    this.url = config.url;
    this.color = config.color;
    this.icon = config.icon;
    this.timeout = config.timeout || 120000; // 2 minutes max per response
  }

  // ── Lifecycle methods (override in subclasses) ─────────────────

  /** Navigate to a fresh chat page */
  async newChat() {
    await this.page.goto(this.url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await this.dismissModals();
    await this.page.waitForTimeout(2000);
  }

  /** Dismiss any popups, modals, cookie banners */
  async dismissModals() {
    const dismissSelectors = [
      'button:has-text("Dismiss")',
      'button:has-text("Close")',
      'button:has-text("Got it")',
      'button:has-text("Accept")',
      '[aria-label="Close"]',
      '[aria-label="Dismiss"]',
    ];

    for (const sel of dismissSelectors) {
      try {
        const btn = this.page.locator(sel).first();
        if (await btn.isVisible({ timeout: 1000 })) {
          await btn.click();
          await this.page.waitForTimeout(500);
        }
      } catch (e) { /* no modal */ }
    }
  }

  /** Type the prompt into the input field */
  async typePrompt(text) {
    throw new Error(`${this.name}: typePrompt() not implemented`);
  }

  /** Click the send button */
  async send() {
    throw new Error(`${this.name}: send() not implemented`);
  }

  /** Wait for the AI to finish responding */
  async waitForResponse() {
    // Default: poll for content stability
    await this.page.waitForTimeout(3000);
    await this.waitForContentStable();
  }

  /** Extract the response text from the page */
  async extractResponse() {
    throw new Error(`${this.name}: extractResponse() not implemented`);
  }

  // ── Helper methods ─────────────────────────────────────────────

  /**
   * Type text into an input/contenteditable element.
   * Uses fill() for speed, falls back to clipboard paste,
   * then falls back to character-by-character typing.
   */
  async fillInput(locator, text) {
    await locator.click();
    await this.page.waitForTimeout(300);

    // Strategy 1: Playwright fill (works for input, textarea, contenteditable)
    try {
      await locator.fill(text);
      await this.page.waitForTimeout(300);
      return;
    } catch (e) { /* fill not supported, try next */ }

    // Strategy 2: Clear + execCommand insertText (fast, triggers React events)
    try {
      await this.page.keyboard.press('Control+A');
      await locator.evaluate((el, t) => {
        document.execCommand('insertText', false, t);
      }, text);
      await this.page.waitForTimeout(300);
      return;
    } catch (e) { /* try next */ }

    // Strategy 3: Character-by-character typing (slow but reliable)
    await this.page.keyboard.press('Control+A');
    await this.page.keyboard.press('Backspace');
    await this.page.keyboard.type(text, { delay: 5 });
  }

  /**
   * Wait until the extracted response text stops changing.
   * Considers the response "done" when text is stable for 6+ seconds.
   */
  async waitForContentStable(maxWait) {
    maxWait = maxWait || this.timeout;
    let lastText = '';
    let stableCount = 0;
    const startTime = Date.now();

    while (Date.now() - startTime < maxWait) {
      await this.page.waitForTimeout(2000);
      try {
        const currentText = await this.extractResponse();
        if (currentText && currentText.length > 0 && currentText === lastText) {
          stableCount++;
          if (stableCount >= 3) return; // Stable for ~6 seconds
        } else {
          stableCount = 0;
          lastText = currentText || '';
        }
      } catch (e) {
        stableCount = 0; // Response element not yet available
      }
    }

    if (!lastText) {
      throw new Error(`${this.name}: Timeout — no response detected`);
    }
    // If we have text but it's still changing, return what we have
  }

  /**
   * Try to find the first visible element matching one of the selectors.
   * Returns the Playwright locator.
   */
  async findElement(selectors, timeout = 5000) {
    for (const sel of selectors) {
      try {
        const locator = this.page.locator(sel).first();
        if (await locator.isVisible({ timeout })) {
          return locator;
        }
      } catch (e) { continue; }
    }
    return null;
  }

  /**
   * Get the last element matching any of the selectors.
   * Returns innerText of the last match.
   */
  async getLastElementText(selectors) {
    for (const sel of selectors) {
      try {
        const elements = this.page.locator(sel);
        const count = await elements.count();
        if (count > 0) {
          const text = await elements.last().innerText();
          if (text && text.trim().length > 0) return text.trim();
        }
      } catch (e) { continue; }
    }
    return null;
  }

  // ── Main query orchestrator ────────────────────────────────────

  /**
   * Full query lifecycle: open new chat → type → send → wait → extract.
   * Returns a standardized result object.
   *
   * @param {string} prompt - The prompt to send
   * @param {boolean} newChat - If true, opens a new chat first. If false, continues existing chat.
   */
  async query(prompt, newChat = true) {
    const startTime = Date.now();

    try {
      console.log(`  ⏳ ${this.icon} ${this.name}: Starting... (${newChat ? 'new chat' : 'continue'})`);

      if (newChat) {
        await this.newChat();
      }

      console.log(`  ✏️  ${this.icon} ${this.name}: Typing prompt...`);
      await this.typePrompt(prompt);

      console.log(`  📤 ${this.icon} ${this.name}: Sending...`);
      await this.send();

      console.log(`  ⏳ ${this.icon} ${this.name}: Waiting for response...`);
      await this.waitForResponse();

      const response = await this.extractResponse();
      const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
      console.log(`  ✅ ${this.icon} ${this.name}: Done (${elapsed}s)`);

      return {
        model: this.name,
        icon: this.icon,
        color: this.color,
        text: response,
        time: elapsed,
        status: 'success',
      };
    } catch (error) {
      const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
      console.error(`  ❌ ${this.icon} ${this.name}: ${error.message} (${elapsed}s)`);

      return {
        model: this.name,
        icon: this.icon,
        color: this.color,
        text: '',
        error: error.message,
        time: elapsed,
        status: 'error',
      };
    }
  }
}

module.exports = BaseAutomator;

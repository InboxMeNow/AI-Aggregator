const { chromium } = require('playwright');
const { spawn, execSync } = require('child_process');
const path = require('path');
const http = require('http');
const fs = require('fs');

/**
 * Tìm đường dẫn Google Chrome trên Windows
 */
function findChromePath() {
  const possiblePaths = [
    path.join(process.env['PROGRAMFILES'] || '', 'Google', 'Chrome', 'Application', 'chrome.exe'),
    path.join(process.env['PROGRAMFILES(X86)'] || '', 'Google', 'Chrome', 'Application', 'chrome.exe'),
    path.join(process.env.LOCALAPPDATA || '', 'Google', 'Chrome', 'Application', 'chrome.exe'),
  ];
  for (const p of possiblePaths) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

/**
 * Profile riêng biệt cho automation (tách khỏi Chrome cá nhân)
 */
function getProfileDir() {
  return path.resolve(__dirname, '..', 'browser-data');
}

/**
 * Đợi cổng debug mở
 */
function waitForDebugPort(port, timeout = 20000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const tryConnect = () => {
      if (Date.now() - start > timeout) {
        return reject(new Error('Debug port timeout'));
      }
      const req = http.get(`http://127.0.0.1:${port}/json/version`, (res) => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => resolve(JSON.parse(data)));
      });
      req.on('error', () => setTimeout(tryConnect, 500));
      req.setTimeout(2000, () => { req.destroy(); setTimeout(tryConnect, 500); });
    };
    tryConnect();
  });
}

const DEBUG_PORT = 9222;

class BrowserManager {
  constructor() {
    this.browser = null;
    this.context = null;
    this.pages = new Map();
    this.chromeProcess = null;
    this.headed = false;
  }

  async launch(headed = false) {
    this.headed = headed;
    await this._launchChrome();
  }

  async _launchChrome() {
    const chromePath = findChromePath();
    const profileDir = getProfileDir();

    if (!chromePath) {
      console.log('  ❌ Không tìm thấy Google Chrome!');
      process.exit(1);
    }

    // Tạo thư mục profile nếu chưa có
    if (!fs.existsSync(profileDir)) {
      fs.mkdirSync(profileDir, { recursive: true });
    }

    // Dọn lock files
    for (const lf of ['SingletonLock', 'SingletonSocket', 'SingletonCookie']) {
      try { fs.unlinkSync(path.join(profileDir, lf)); } catch (e) {}
    }

    console.log(`  🌐 Khởi chạy Google Chrome (CDP mode — profile riêng)`);
    console.log(`  📂 Profile: ${profileDir}`);

    const args = [
      `--user-data-dir=${profileDir}`,
      `--remote-debugging-port=${DEBUG_PORT}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-default-apps',
      '--disable-popup-blocking',
      '--disable-translate',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--disable-backgrounding-occluded-windows',
    ];

    if (!this.headed) {
      args.push('--headless=new');
    }

    this.chromeProcess = spawn(chromePath, args, {
      stdio: 'ignore',
      detached: false,
    });

    this.chromeProcess.on('exit', (code) => {
      console.log(`  ⚠️  Chrome process exited (code: ${code})`);
      this.chromeProcess = null;
    });

    console.log('  ⏳ Đang đợi Chrome khởi động...');
    await waitForDebugPort(DEBUG_PORT);

    this.browser = await chromium.connectOverCDP(`http://127.0.0.1:${DEBUG_PORT}`);
    this.context = this.browser.contexts()[0];

    console.log('  ✅ Chrome đã khởi động — 100% trình duyệt thật, không bị phát hiện bot');
  }

  async ensureContext() {
    if (!this.browser || !this.browser.isConnected()) {
      console.log('  🔄 Re-launching Chrome...');
      await this._launchChrome();
    }
  }

  async getPage(serviceName) {
    await this.ensureContext();

    if (this.pages.has(serviceName)) {
      const page = this.pages.get(serviceName);
      if (!page.isClosed()) return page;
      this.pages.delete(serviceName);
    }

    try {
      const page = await this.context.newPage();
      this.pages.set(serviceName, page);
      page.setDefaultTimeout(30000);
      return page;
    } catch (error) {
      console.log(`  ⚠️  Failed to create page: ${error.message}`);
      try {
        this.browser = await chromium.connectOverCDP(`http://127.0.0.1:${DEBUG_PORT}`);
        this.context = this.browser.contexts()[0];
      } catch (e) {
        await this._launchChrome();
      }
      const page = await this.context.newPage();
      this.pages.set(serviceName, page);
      page.setDefaultTimeout(30000);
      return page;
    }
  }

  async closePage(serviceName) {
    if (this.pages.has(serviceName)) {
      const page = this.pages.get(serviceName);
      if (!page.isClosed()) await page.close().catch(() => {});
      this.pages.delete(serviceName);
    }
  }

  async close() {
    if (this.browser) {
      await this.browser.close().catch(() => {});
      this.browser = null;
      this.context = null;
      this.pages.clear();
    }
    if (this.chromeProcess) {
      this.chromeProcess.kill();
      this.chromeProcess = null;
    }
  }
}

module.exports = BrowserManager;

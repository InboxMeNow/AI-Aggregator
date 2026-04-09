/**
 * Setup Script — Interactive login for AI services.
 *
 * Opens a headed browser and navigates to each AI service one by one.
 * The user logs in manually, then presses Enter in the terminal to proceed.
 * Login sessions are saved to browser-data/ for future use.
 *
 * Usage: npm run setup
 */

const readline = require('readline');
const BrowserManager = require('./browser-manager');

const SERVICES = [
  { name: 'ChatGPT', url: 'https://chatgpt.com', key: 'chatgpt' },
  { name: 'Gemini', url: 'https://gemini.google.com', key: 'gemini' },
  { name: 'Claude', url: 'https://claude.ai', key: 'claude' },
  { name: 'Grok', url: 'https://grok.com', key: 'grok' },
  { name: 'Perplexity', url: 'https://www.perplexity.ai', key: 'perplexity' },
];

function ask(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise(resolve => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim().toLowerCase());
    });
  });
}

async function main() {
  console.log('╔══════════════════════════════════════════════════════╗');
  console.log('║       🧠 Multi-AI Aggregator — Login Setup          ║');
  console.log('╠══════════════════════════════════════════════════════╣');
  console.log('║  A browser window will open for each AI service.    ║');
  console.log('║  Please log in manually, then return here and       ║');
  console.log('║  press Enter to proceed to the next service.        ║');
  console.log('║                                                     ║');
  console.log('║  Your login sessions will be saved automatically.   ║');
  console.log('╚══════════════════════════════════════════════════════╝');
  console.log();

  const browserManager = new BrowserManager();

  try {
    // Always launch headed for setup
    await browserManager.launch(true);

    for (let i = 0; i < SERVICES.length; i++) {
      const service = SERVICES[i];
      console.log(`\n── [${i + 1}/${SERVICES.length}] ${service.name} ──`);

      const skip = await ask(`  Open ${service.name}? (Y/n/skip): `);
      if (skip === 'n' || skip === 'skip') {
        console.log(`  ⏭️  Skipped ${service.name}`);
        continue;
      }

      const page = await browserManager.getPage(service.key);
      await page.goto(service.url, { waitUntil: 'domcontentloaded', timeout: 60000 });

      console.log(`  🌐 ${service.name} opened at: ${service.url}`);
      console.log(`  👉 Please log in to ${service.name} in the browser window.`);

      await ask(`  Press Enter when you're done logging in... `);
      console.log(`  ✅ ${service.name} session saved!`);
    }

    console.log('\n════════════════════════════════════════════════════');
    console.log('  🎉 Setup complete! All sessions have been saved.');
    console.log('  Run "npm run dev" to start the aggregator.');
    console.log('════════════════════════════════════════════════════\n');

  } catch (error) {
    console.error('\n❌ Setup error:', error.message);
  } finally {
    await browserManager.close();
    process.exit(0);
  }
}

main();

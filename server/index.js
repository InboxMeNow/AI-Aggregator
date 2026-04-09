const express = require('express');
const path = require('path');
const BrowserManager = require('./browser-manager');
const { dispatch } = require('./dispatcher');
const { synthesize } = require('./synthesizer');

const app = express();
const PORT = process.env.PORT || 3000;
const HEADED = process.argv.includes('--headed');

app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, '..', 'public')));

const browserManager = new BrowserManager();
let isReady = false;
let isBusy = false;

// ── Initialize ──────────────────────────────────────────────

async function init() {
  console.log();
  console.log('╔══════════════════════════════════════════════════════╗');
  console.log('║       🧠 Multi-AI Aggregator — Starting...          ║');
  console.log('╚══════════════════════════════════════════════════════╝');
  console.log();
  console.log(`  📺 Browser mode: ${HEADED ? 'Visible (debug)' : 'Headless'}`);

  try {
    await browserManager.launch(HEADED);
    isReady = true;
    console.log();
    console.log(`  🌐 Dashboard: http://localhost:${PORT}`);
    console.log(`  💡 Tip: Run with --headed flag to see browser actions`);
    console.log(`  💡 Tip: Run "npm run setup" first to log into AI services`);
    console.log();
  } catch (err) {
    console.error('  ❌ Failed to launch browser:', err.message);
    console.error('  💡 Try running: npx playwright install chromium');
    process.exit(1);
  }
}

// ── API Routes ──────────────────────────────────────────────

/** Health check */
app.get('/api/status', (req, res) => {
  res.json({ ready: isReady, busy: isBusy });
});

/**
 * Main query endpoint — SSE (Server-Sent Events).
 *
 * Accepts { prompt, services[], synthesizer } in the POST body.
 * Streams events back as each AI model responds.
 */
app.post('/api/query', async (req, res) => {
  if (!isReady) {
    return res.status(503).json({ error: 'Browser not ready yet' });
  }
  if (isBusy) {
    return res.status(429).json({ error: 'A query is already in progress. Please wait.' });
  }

  const { prompt, services, synthesizer, newChat } = req.body;

  if (!prompt || !prompt.trim()) {
    return res.status(400).json({ error: 'Prompt is required' });
  }

  // Set up SSE
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no',
  });

  const sendEvent = (event, data) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  isBusy = true;
  const startTime = Date.now();

  console.log(`\n${'═'.repeat(50)}`);
  console.log(`📝 ${newChat ? '🆕 New chat' : '💬 Continue'}: "${prompt.substring(0, 80)}${prompt.length > 80 ? '...' : ''}"`);
  console.log(`${'═'.repeat(50)}`);

  try {
    const enabledServices = services || ['chatgpt', 'gemini', 'claude', 'grok', 'perplexity'];

    // Phase 1: Dispatch to all services
    const responses = await dispatch(browserManager, prompt, enabledServices, sendEvent, newChat !== false);

    // Phase 2: Synthesize
    const successfulResponses = responses.filter(r => r.status === 'success');

    if (successfulResponses.length > 1) {
      const synthModel = synthesizer || 'chatgpt';
      sendEvent('synthesis_start', { synthesizer: synthModel });

      try {
        const synthesis = await synthesize(browserManager, prompt, successfulResponses, synthModel, newChat !== false);
        sendEvent('synthesis_done', synthesis);
      } catch (synthError) {
        console.error('  ❌ Synthesis failed:', synthError.message);
        sendEvent('synthesis_error', { error: synthError.message });
      }
    } else if (successfulResponses.length === 1) {
      // Only one response — use it directly as the "synthesis"
      sendEvent('synthesis_done', {
        ...successfulResponses[0],
        model: `Best answer from ${successfulResponses[0].model}`,
        isSynthesis: true,
      });
    } else {
      sendEvent('synthesis_error', { error: 'No successful responses to synthesize' });
    }

    const totalTime = ((Date.now() - startTime) / 1000).toFixed(1);
    console.log(`\n⏱️  Total time: ${totalTime}s`);

    sendEvent('done', { totalTime });
  } catch (error) {
    console.error('  ❌ Query error:', error.message);
    sendEvent('error', { message: error.message });
  } finally {
    isBusy = false;
    res.end();
  }
});

// ── Graceful Shutdown ───────────────────────────────────────

async function shutdown() {
  console.log('\n🛑 Shutting down...');
  await browserManager.close();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

// ── Start Server ────────────────────────────────────────────

init().then(() => {
  app.listen(PORT, () => {
    console.log(`  ✅ Server listening on port ${PORT}`);
  });
}).catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});

const ChatGPTAutomator = require('./automators/chatgpt');
const GeminiAutomator = require('./automators/gemini');
const ClaudeAutomator = require('./automators/claude');
const GrokAutomator = require('./automators/grok');
const PerplexityAutomator = require('./automators/perplexity');

/**
 * Map of service names to their automator classes.
 */
const AUTOMATOR_MAP = {
  chatgpt: ChatGPTAutomator,
  gemini: GeminiAutomator,
  claude: ClaudeAutomator,
  grok: GrokAutomator,
  perplexity: PerplexityAutomator,
};

/**
 * Dispatch a prompt to multiple AI services in parallel.
 *
 * @param {BrowserManager} browserManager
 * @param {string} prompt - The user's prompt
 * @param {string[]} services - List of service names to query
 * @param {function} sendEvent - SSE event emitter: (eventType, data) => void
 * @param {boolean} newChat - Whether to start a new conversation
 * @returns {Promise<Array>} Array of result objects from each service
 */
async function dispatch(browserManager, prompt, services, sendEvent, newChat = true) {
  const enabledServices = services.filter(s => AUTOMATOR_MAP[s]);

  console.log(`\n🔀 Dispatching to ${enabledServices.length} services: ${enabledServices.join(', ')} (${newChat ? 'new chat' : 'continue'})`);

  // Create automator instances
  const tasks = enabledServices.map(async (serviceName) => {
    sendEvent('model_start', { model: serviceName });

    try {
      const AutomatorClass = AUTOMATOR_MAP[serviceName];
      const page = await browserManager.getPage(serviceName);
      const automator = new AutomatorClass(page);

      const result = await automator.query(prompt, newChat);

      if (result.status === 'success') {
        sendEvent('model_done', result);
      } else {
        sendEvent('model_error', result);
      }

      return result;
    } catch (error) {
      const errorResult = {
        model: serviceName,
        text: '',
        error: error.message,
        status: 'error',
        time: '0',
      };
      sendEvent('model_error', errorResult);
      return errorResult;
    }
  });

  // Run all in parallel, wait for all to settle
  const results = await Promise.allSettled(tasks);

  return results.map(r => r.status === 'fulfilled' ? r.value : {
    model: 'unknown',
    text: '',
    error: r.reason?.message || 'Unknown error',
    status: 'error',
    time: '0',
  });
}

module.exports = { dispatch, AUTOMATOR_MAP };

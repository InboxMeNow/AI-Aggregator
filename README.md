# Multi-AI Aggregator Dashboard 🧠

A powerful, local web dashboard that automates parallel interactions with top-tier AI models (ChatGPT, Gemini, Claude, Grok, and Perplexity) using a persistent, real browser profile to entirely bypass bot detection.

## ✨ Features

- **Parallel AI Execution**: Send your prompt to Gemini, Grok, and Perplexity (and more) simultaneously.
- **Anti-Bot Detection**: Uses real browser profiles (Chrome/Edge CDP mode) instead of raw APIs to ensure reliable session persistence without getting blocked by Cloudflare.
- **Auto-Synthesize**: Automatically aggregates and synthesizes the best answers from all models into a single, comprehensive response (default using Grok).
- **Session Persistence**: Maintains conversation context for follow-up questions.
- **Modern Dashboard**: A beautiful, localized web interface running on `localhost:3000`.
- **Visible Debug Mode**: Watch the automation work in real-time.

## 🛠️ Tech Stack

- **Backend**: Node.js, Express
- **Automation**: Puppeteer (via Chrome DevTools Protocol)
- **Frontend**: HTML5, Vanilla JS, CSS
- **Local Browser Profile**: Configured to run locally and save sessions in `browser-data`.

## 🚀 Getting Started

### 1. Prerequisites
- [Node.js](https://nodejs.org/en) (v18 or higher recommended)
- Google Chrome or Microsoft Edge installed on your machine.

### 2. Installation
Clone the repository and install dependencies:
```bash
npm install
```

### 3. Account Setup
On the first run, you need to authenticate your AI accounts so the system can save your login states:
```bash
# Start the browser setup mode
npm run setup
```
*A browser window will open. Manually log into ChatGPT, Claude, Gemini, Grok, and Perplexity. Once logged in, close the browser. Your sessions are now stored securely in the `browser-data` folder.*

### 4. Running the App
To start the server and dashboard:
```bash
# Option 1: Using the provided bash file (Windows)
start.bat

# Option 2: Using NPM (Background mode)
npm start

# Option 3: Using NPM (Visible browser mode for debugging)
npm run dev:visible
```

Once started, open your browser and navigate to:
👉 **[http://localhost:3000](http://localhost:3000)**

## 📁 Project Structure

- `/public`: Frontend assets (HTML, CSS, JS) for the web dashboard.
- `/server`: Core backend logic.
  - `/server/automators/`: Individual browser automation scripts for each AI (ChatGPT, Gemini, etc).
  - `/server/browser-manager.js`: Handles browser initialization, CDP connection, and profile management.
  - `/server/dispatcher.js`: Dispatches the prompt to all active automators in parallel.
  - `/server/synthesizer.js`: Takes the combined output and prompts Grok to generate a synthesized summary.
- `/browser-data`: Auto-generated folder storing your browser's persistent login state. (Ignored by Git)

## ⚠️ Disclaimer
This project is intended for educational purposes and personal productivity. It interacts with third-party web interfaces which may change their DOM structures at any time, requiring periodic updates to the automator scripts.

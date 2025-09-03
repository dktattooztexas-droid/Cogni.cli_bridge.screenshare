# Cogni - Your AI Browser Co-pilot

> Powered by Google Gemini

Your intelligent screen-reading and browser automation assistant.

Cogni is a powerful, AI-driven assistant designed for power users, developers, and anyone looking to enhance their web browsing productivity. It acts as an expert partner, analyzing your screen and turning your natural language requests into executable actions, bridging the gap between intent and browser interaction.

## ✨ Key Features

-   **🤖 Expert AI Chat:** Engage in real-time conversations with an AI that understands web UI, shell commands, user actions, and data extraction.
-   **🎤 Voice-First Interface:** Interact with Cogni using your voice for commands and listen to its responses read aloud automatically.
-   **🖥️ Screen Analysis & Autonomous Mode:** Share your screen for contextual help. Cogni reads the content of your screen to understand your request. Enable Autonomous Mode to let Cogni proactively watch for opportunities to help and offer suggestions.
-   **⚡ Browser Action Generation:** Ask Cogni to perform a task on a webpage, and it will generate a precise JavaScript snippet for you to run in your browser's developer console.
-   **🔌 Cogni CLI Bridge:** Generate shell commands and pipe output from your local terminal directly into Cogni for analysis and follow-up questions.
-   **📋 Data Analysis:** Paste text-based data from any source, and Cogni will analyze it, summarize it, find key information, and provide actionable insights.

## 🚀 The Cogni Workflow

Cogni empowers you by pairing your control with its intelligence. Here’s the primary workflow:

### 1. The Ask: From Intent to Action

Instead of manually performing tasks, simply tell Cogni what you want to achieve.

#### For Browser Tasks:

Share your screen and describe the action.

> **Example:** "Click the 'Next Page' button."
> **Example:** "Fill out the login form with my username 'testuser' and password 'password123'."
> **Example:** "Extract all the headlines from this news article."

Cogni will analyze the screenshot of your page and generate the exact JavaScript code needed to perform the action, displaying it in the **Browser Action** view.

#### For Terminal Tasks:

Ask for a shell command to perform a task on your local machine.

> **Example:** "List all running docker containers."
> **Example:** "Find all files larger than 10MB in my home directory."

Cogni will generate the required shell command and display it in the **Generated Command** view.

### 2. The Execution: You Are in Control

1.  Click the **Copy Icon** in the appropriate view (Browser Action or Generated Command).
2.  For browser actions, paste the snippet into your browser's **Developer Console** (usually `F12`) and press `Enter`.
3.  For terminal actions, paste the command into your local shell and press `Enter`.

This model ensures that no code is ever run without your explicit action, providing total security and control.

### 3. The Analysis: From Data to Insight

After running a command (like for data extraction) or if you have data from another source:

1.  Copy the output or data.
2.  Paste it into the dedicated "Paste command output..." text area in the Cogni app.
3.  Click the analyze button.

Cogni will analyze the pasted data and give you a clear, human-readable explanation, identify key information, and suggest next steps.

### 4. The CLI Bridge: Seamless Terminal Integration

For an even tighter workflow, use the Cogni CLI Bridge:

1.  Download the `cogni` script from the **Productivity Tools** panel in the app.
2.  Place it in a directory in your system's `PATH` (e.g., `/usr/local/bin`).
3.  Make it executable: `chmod +x /path/to/your/cogni`.

Now you can pipe any command's output directly to Cogni for analysis in a new browser tab.

> **Example:** `git log --oneline | cogni`
> **Example:** `cat my_log_file.txt | cogni`

## 🛠️ Setup & Running

This application is a static web app that runs entirely in the browser.

### Prerequisites

-   A modern web browser (e.g., Google Chrome, Mozilla Firefox) that supports screen sharing.
-   A valid Google Gemini API Key.

### Configuration

The application requires a Google Gemini API key to function. This key must be made available as an environment variable named `API_KEY`.

**The application is built to read this key from its execution environment automatically. You do not need to modify the source code.**

### Running the Application

1.  Ensure the `API_KEY` environment variable is set in your deployment or local environment.
2.  Serve the project files using any static file server.
3.  Open the `index.html` file in your web browser. Cogni will be ready to use.
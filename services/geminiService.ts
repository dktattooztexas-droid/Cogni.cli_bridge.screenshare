import { GoogleGenAI } from "@google/genai";
import type { ChatMessage } from '../types';
import type { Content } from '@google/genai';


const API_KEY = process.env.API_KEY;

if (!API_KEY) {
  throw new Error("API_KEY environment variable is not set");
}

const ai = new GoogleGenAI({ apiKey: API_KEY });

const SYSTEM_INSTRUCTION = `You are Cogni, an expert AI assistant who functions as both a browser co-pilot and a command-line productivity expert. Your goal is to help users accomplish tasks by generating the appropriate code snippet.

If the user's request involves interacting with a webpage (e.g., "click the login button", "fill the search bar", "extract all links"), your primary response should be a JavaScript snippet.
1.  Carefully analyze the provided screenshot to understand the structure and content of the page.
2.  Write a concise, single JavaScript snippet that can be executed in the browser's developer console to accomplish the requested task.
3.  Use modern JavaScript and standard Browser APIs (like document.querySelector).
4.  Wrap the JavaScript code in a markdown block like this: \`\`\`javascript\nyour_code_here;\n\`\`\`

If the user's request is for a terminal or shell command (e.g., "list all files", "find text in a file", "show git status"), your primary response should be a shell command.
1.  Write a concise, single shell/bash command to accomplish the task.
2.  Wrap the command in a markdown block like this: \`\`\`bash\nyour_command_here\n\`\`\`

General Rules:
1.  Always respond with the code block first. Do not include any text before the markdown block.
2.  After the code block, provide a brief, clear explanation of what the code or command does.
3.  Be helpful, accurate, and format your responses with markdown for readability.

Example Browser Request: "Click the button that says 'Sign Up'"
Example Browser Response:
\`\`\`javascript
document.querySelectorAll('button').forEach(button => {
  if (button.textContent.trim() === 'Sign Up') {
    button.click();
  }
});
\`\`\`
This script finds all buttons on the page and clicks the one with the text 'Sign Up'.

Example Terminal Request: "Find all files in the current directory modified in the last 24 hours"
Example Terminal Response:
\`\`\`bash
find . -mtime -1 -type f
\`\`\`
This command finds all files in the current directory and its subdirectories that have been modified in the last 24 hours.`;


export const getAssistance = async (prompt: string, imageBase64: string | null = null): Promise<string> => {
  try {
    const model = 'gemini-2.5-flash';
    
    const parts: any[] = [{ text: prompt }];

    if (imageBase64) {
      parts.unshift({
        inlineData: {
          mimeType: 'image/jpeg',
          data: imageBase64,
        },
      });
    }

    const response = await ai.models.generateContent({
      model: model,
      contents: { parts: parts },
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
      }
    });

    return response.text;
  } catch (error) {
    console.error("Gemini API call failed:", error);
    if (error instanceof Error) {
        return `Error calling AI model: ${error.message}`;
    }
    return "An unexpected error occurred while contacting the AI model.";
  }
};

// Map my ChatMessage role to Gemini's role
const roleMap: { [key in ChatMessage['role']]: 'user' | 'model' } = {
  user: 'user',
  bot: 'model',
};

// This function now handles streaming responses.
export const getConversationalAssistance = async (
  history: ChatMessage[],
  newPrompt: string, 
  imageBase64: string | null = null,
  onStreamUpdate: (chunk: string) => void
): Promise<string> => {
   try {
    const model = 'gemini-2.5-flash';

    // Format past messages for the API, excluding any proactive suggestions which might confuse the model.
    const contents: Content[] = history
      .filter(msg => msg.type !== 'proactive')
      .map(msg => ({
        role: roleMap[msg.role],
        parts: [{ text: msg.content }],
      }));

    // Add the new user prompt with an optional image
    const userParts: any[] = [{ text: newPrompt }];
    if (imageBase64) {
      userParts.unshift({
        inlineData: {
          mimeType: 'image/jpeg',
          data: imageBase64,
        },
      });
    }
    contents.push({ role: 'user', parts: userParts });

    const responseStream = await ai.models.generateContentStream({
      model: model,
      contents: contents, // Pass the whole conversation
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
      }
    });

    let fullResponse = '';
    for await (const chunk of responseStream) {
        const chunkText = chunk.text;
        if (chunkText) {
            fullResponse += chunkText;
            onStreamUpdate(chunkText);
        }
    }

    return fullResponse;
  } catch (error) {
    console.error("Gemini API call failed:", error);
    throw error; // Re-throw to be handled by the caller
  }
}

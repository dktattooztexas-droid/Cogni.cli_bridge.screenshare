import React, { useState, useCallback, useEffect, useRef } from 'react';
import { Header } from './components/Header';
import { AssistantPanel } from './components/AssistantPanel';
import { ToolsPanel } from './components/ToolsPanel';
import { ScreenCaptureView } from './components/ScreenCaptureView';
import { TerminalView } from './components/TerminalView';
import { BrowserActionView } from './components/BrowserActionView';
import type { ChatMessage } from './types';
import { getAssistance, getConversationalAssistance } from './services/geminiService';

// FIX: Add type definition for the ImageCapture API which may not be present in default TypeScript typings.
declare class ImageCapture {
  constructor(track: MediaStreamTrack);
  grabFrame(): Promise<ImageBitmap>;
}

const AUTONOMOUS_ANALYSIS_INTERVAL = 20000; // 20 seconds
const COMMAND_HISTORY_KEY = 'cogni_command_history';

const App: React.FC = () => {
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([
    {
      role: 'bot',
      content: "Hello! I'm Cogni, your AI browser co-pilot. Share your screen, then ask me to help you navigate the web, fill forms, or extract information.",
    },
  ]);
  const [isLoading, setIsLoading] = useState(false);
  const [screenStream, setScreenStream] = useState<MediaStream | null>(null);
  const [aiAnalysis, setAiAnalysis] = useState<string | null>(null);
  const [isAutonomousMode, setIsAutonomousMode] = useState(false);
  const [suggestedCommand, setSuggestedCommand] = useState<string | null>(null);
  const [suggestedBrowserAction, setSuggestedBrowserAction] = useState<string | null>(null);
  const [commandHistory, setCommandHistory] = useState<string[]>([]);
  const [isTtsEnabled, setIsTtsEnabled] = useState(true);
  
  const autonomousIntervalRef = useRef<number | null>(null);

  const handleFileAnalysis = useCallback(async (fileContent: string) => {
    const prompt = `Please act as a productivity expert. Analyze the following data, which could be an exported browser history or another document, to provide a summary of my recent activities. Identify key themes, topics of interest, and suggest ways I could work more efficiently or learn more effectively based on this data. Format the output clearly.\n\nData:\n${fileContent}`;

    const userMessageForHistory = "I've uploaded a file for analysis. Here are the insights:";

    setIsLoading(true);
    setChatHistory(prev => [...prev, { role: 'user', content: "Analyzing uploaded file..." }]);

    try {
        const response = await getAssistance(prompt, null);
        setChatHistory(prev => {
            const newHistory = [...prev];
            const lastMessageIndex = newHistory.length - 1;
            if(newHistory[lastMessageIndex].role === 'user' && newHistory[lastMessageIndex].content.startsWith("Analyzing")) {
                newHistory.pop(); 
            }
            return [...newHistory, { role: 'user', content: userMessageForHistory }, { role: 'bot', content: response }];
        });
    } catch (error) {
        console.error("Error from Gemini API during file analysis:", error);
        const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
        setChatHistory(prev => [...prev, { role: 'bot', content: `Sorry, I ran into an issue during the file analysis: ${errorMessage}` }]);
    } finally {
        setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    try {
      const storedHistory = localStorage.getItem(COMMAND_HISTORY_KEY);
      if (storedHistory) {
        setCommandHistory(JSON.parse(storedHistory));
      }
    } catch (error) {
      console.error("Failed to load command history from localStorage:", error);
    }

    // When the component unmounts, cancel any lingering speech synthesis.
    return () => {
        window.speechSynthesis.cancel();
    }
  }, []);

  // Effect to handle CLI bridge URL parameter on initial load
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const analysisData = urlParams.get('analyze');

    if (analysisData) {
      try {
        // Decode Base64 and handle UTF-8 characters
        const decodedData = decodeURIComponent(atob(analysisData).split('').map(c => {
          return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
        }).join(''));
        
        handleFileAnalysis(decodedData);

        // Clean the URL to prevent re-triggering on refresh
        window.history.replaceState({}, document.title, window.location.pathname);
      } catch (e) {
        console.error("Failed to decode or process analysis data from URL:", e);
        setChatHistory(prev => [...prev, { role: 'bot', content: "Sorry, I failed to process the data from the CLI bridge. The data might be corrupted." }]);
        window.history.replaceState({}, document.title, window.location.pathname);
      }
    }
  }, [handleFileAnalysis]);

  // Effect to speak bot messages when TTS is enabled
  useEffect(() => {
    if (!isTtsEnabled || !chatHistory.length || isLoading) return;

    const lastMessage = chatHistory[chatHistory.length - 1];
    if (lastMessage.role === 'bot' && lastMessage.content) {
        window.speechSynthesis.cancel(); // Stop any previous speech
        // Clean up content for better speech flow (remove code blocks, html, etc.)
        const textToSpeak = lastMessage.content
            .replace(/```(bash|javascript)\n[\s\S]*?\n```/g, 'I have generated a code snippet for you.')
            .replace(/<br\s*\/?>/g, ' ')
            .replace(/<[^>]*>/g, '');
            
        const utterance = new SpeechSynthesisUtterance(textToSpeak);
        window.speechSynthesis.speak(utterance);
    }
  }, [chatHistory, isTtsEnabled, isLoading]);


  const takeScreenshot = useCallback(async (): Promise<string | null> => {
    if (!screenStream) return null;
    const videoTrack = screenStream.getVideoTracks()[0];
    if (!videoTrack || videoTrack.readyState !== 'live') {
        console.warn("Video track not available or not live.");
        return null;
    }

    try {
      const imageCapture = new ImageCapture(videoTrack);
      const bitmap = await imageCapture.grabFrame();
      
      const canvas = document.createElement('canvas');
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const context = canvas.getContext('2d');
      if (!context) return null;
      
      context.drawImage(bitmap, 0, 0);
      return canvas.toDataURL('image/jpeg').split(',')[1];
    } catch (error) {
      console.error("Error taking screenshot:", error);
      if (screenStream) {
        screenStream.getTracks().forEach(track => track.stop());
        setScreenStream(null);
      }
      return null;
    }
  }, [screenStream]);

  const handleSendMessage = useCallback(async (message: string, withScreenshot: boolean = false) => {
    if (isLoading || !message.trim()) return;
    
    window.speechSynthesis.cancel();
    setIsLoading(true);
    setSuggestedCommand(null);
    setSuggestedBrowserAction(null);

    // Add user message and a placeholder for the bot's streaming response
    setChatHistory(prev => [...prev, { role: 'user', content: message }, { role: 'bot', content: '' }]);

    let screenshotBase64: string | null = null;
    if (withScreenshot && screenStream) {
        screenshotBase64 = await takeScreenshot();
    }
    
    try {
      const streamHandler = (chunk: string) => {
        setChatHistory(prev => {
          const newHistory = [...prev];
          const lastMessage = newHistory[newHistory.length - 1];
          if (lastMessage && lastMessage.role === 'bot') {
            lastMessage.content += chunk;
          }
          return newHistory;
        });
      };
      
      const fullResponse = await getConversationalAssistance(chatHistory, message, screenshotBase64, streamHandler);
      
      const commandRegex = /```(bash|javascript)\n([\s\S]*?)\n```/;
      const match = fullResponse.match(commandRegex);
      const language = match ? match[1] : null;
      const command = match ? match[2].trim() : null;
      const cleanResponse = fullResponse.replace(commandRegex, '').trim();

      if (command) {
        if (language === 'bash') {
            setSuggestedCommand(command);
            setCommandHistory(prevHistory => {
                const newHistory = [command, ...prevHistory.filter(c => c !== command)].slice(0, 50);
                try {
                    localStorage.setItem(COMMAND_HISTORY_KEY, JSON.stringify(newHistory));
                } catch (error) {
                    console.error("Failed to save command history to localStorage:", error);
                }
                return newHistory;
            });
        } else if (language === 'javascript') {
            setSuggestedBrowserAction(command);
        }
      }
      
      // Update the final message content, removing the command block for a cleaner display
      setChatHistory(prev => {
        const newHistory = [...prev];
        const lastMessage = newHistory[newHistory.length - 1];
        if (lastMessage && lastMessage.role === 'bot') {
            if (cleanResponse) {
                lastMessage.content = cleanResponse;
            } else {
                // If there's no text other than the command, remove the bot message bubble
                return newHistory.slice(0, -1);
            }
        }
        return newHistory;
      });

      if(withScreenshot) {
        setAiAnalysis(cleanResponse || "I've analyzed the screen. See my response in the chat.");
      }
    } catch (error) {
      console.error("Error from Gemini API:", error);
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
      setChatHistory(prev => {
          const newHistory = [...prev];
          const lastMessage = newHistory[newHistory.length - 1];
          if (lastMessage && lastMessage.role === 'bot') {
            lastMessage.content = `Sorry, I ran into an issue: ${errorMessage}`;
          }
          return newHistory;
      });
    } finally {
      setIsLoading(false);
    }
  }, [isLoading, screenStream, chatHistory, takeScreenshot]);

  const handleStartScreenShare = async () => {
    if (screenStream) {
        handleStopScreenShare();
        return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      });
      stream.getVideoTracks()[0].addEventListener('ended', handleStopScreenShare);
      setScreenStream(stream);
      setAiAnalysis("Screen sharing started. Ask me a question about what you see!");
    } catch (error) {
      console.error("Error starting screen share:", error);
      setChatHistory(prev => [...prev, { role: 'bot', content: "Could not start screen sharing. Please ensure you've granted permission." }]);
    }
  };

  const handleStopScreenShare = useCallback(() => {
    if (screenStream) {
      screenStream.getTracks().forEach(track => {
        track.removeEventListener('ended', handleStopScreenShare);
        track.stop();
      });
      setScreenStream(null);
      setAiAnalysis(null);
      setIsAutonomousMode(false); // Also turn off autonomous mode when screen share stops
    }
  }, [screenStream]);


  const runProactiveAnalysis = useCallback(async () => {
    if (isLoading) return; 
    console.log("Running proactive analysis...");

    const screenshotBase64 = await takeScreenshot();
    if (!screenshotBase64) return;

    const prompt = `Analyze the attached screenshot of my screen. I have not asked for help, but I want you to be a proactive assistant. Identify if I might be stuck, making an error, or could be doing something more efficiently. If you have a clear, concise, and highly relevant suggestion, provide it. If not, respond with the exact string 'NO_SUGESTION'. Do not greet me.`;

    try {
      const response = await getAssistance(prompt, screenshotBase64);
      if (response && response.trim() !== 'NO_SUGGESTION') {
        setChatHistory(prev => [...prev, { role: 'bot', content: response, type: 'proactive' }]);
      }
    } catch (error) {
      console.error("Error during proactive analysis:", error);
    }
  }, [isLoading, takeScreenshot]);


  useEffect(() => {
    if (isAutonomousMode && screenStream) {
        if (autonomousIntervalRef.current) {
            clearInterval(autonomousIntervalRef.current);
        }
        autonomousIntervalRef.current = window.setInterval(runProactiveAnalysis, AUTONOMOUS_ANALYSIS_INTERVAL);
        
        setChatHistory(prev => [...prev, {role: 'bot', content: "Autonomous mode activated. I'll keep an eye on your screen and offer suggestions if I see something helpful.", type: 'proactive'}]);

    } else {
        if (autonomousIntervalRef.current) {
            clearInterval(autonomousIntervalRef.current);
            autonomousIntervalRef.current = null;
        }
    }

    return () => {
        if (autonomousIntervalRef.current) {
            clearInterval(autonomousIntervalRef.current);
        }
    };
  }, [isAutonomousMode, screenStream, runProactiveAnalysis]);


  const analyzeDay = useCallback(async () => {
      if (chatHistory.length < 2) {
          setChatHistory(prev => [...prev, {role: 'bot', content: "I need a bit more conversation to analyze your day. Ask me a few more questions or work with me on a task, then try again."}]);
          return;
      }
      const conversation = chatHistory
        .map(msg => `${msg.role === 'user' ? 'You' : 'Assistant'}: ${msg.content}`)
        .join('\n');

      const prompt = `Based on our conversation below, please provide a summary of my activities and suggest ways to improve my productivity. Analyze the topics I've asked about and the problems I've tried to solve to infer my workflow and challenges. Present it as a "Productivity Analysis" with key takeaways.\n\nConversation History:\n${conversation}`;
      
      const userMessageForHistory = "Can you analyze my day based on our conversation?";
      
      setIsLoading(true);
      setChatHistory(prev => [...prev, { role: 'user', content: userMessageForHistory }]);

      try {
        const response = await getAssistance(prompt, null);
        setChatHistory(prev => [...prev, { role: 'bot', content: response }]);
      } catch (error) {
        console.error("Error from Gemini API during analysis:", error);
        const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
        setChatHistory(prev => [...prev, { role: 'bot', content: `Sorry, I ran into an issue during the analysis: ${errorMessage}` }]);
      } finally {
        setIsLoading(false);
      }
  }, [chatHistory]);

  const toggleAutonomousMode = () => {
      if (!screenStream) {
        setChatHistory(prev => [...prev, { role: 'bot', content: "Please start screen sharing first to enable Autonomous Mode. The button will become active once sharing begins." }]);
        return;
      }
      setIsAutonomousMode(prev => !prev);
  }
  
  const toggleTts = () => {
    setIsTtsEnabled(prev => {
        if (prev) { // If it was on and is now turning off
            window.speechSynthesis.cancel();
        }
        return !prev;
    });
  }

  return (
    <div className="min-h-screen bg-gray-900 text-gray-200 font-sans">
      <Header 
        isAutonomousMode={isAutonomousMode}
        onToggleAutonomousMode={toggleAutonomousMode}
        isScreenSharing={!!screenStream}
        isTtsEnabled={isTtsEnabled}
        onToggleTts={toggleTts}
      />
      <main className="p-4 sm:p-6 lg:p-8 grid grid-cols-1 lg:grid-cols-3 gap-8 max-w-7xl mx-auto">
        <div className="lg:col-span-2 flex flex-col gap-8">
          <AssistantPanel
            chatHistory={chatHistory}
            isLoading={isLoading}
            onSendMessage={handleSendMessage}
            onStartScreenShare={handleStartScreenShare}
            isSharingScreen={!!screenStream}
            commandHistory={commandHistory}
          />
          {screenStream && (
            <ScreenCaptureView 
                stream={screenStream} 
                analysis={aiAnalysis}
                onStop={handleStopScreenShare}
            />
          )}
        </div>
        <div className="lg:col-span-1 flex flex-col gap-8">
          <ToolsPanel 
            onAnalyzeDay={analyzeDay} 
            isAnalysisDisabled={chatHistory.length < 2}
            onAnalyzeFile={handleFileAnalysis}
          />
          {suggestedCommand && <TerminalView command={suggestedCommand} />}
          {suggestedBrowserAction && <BrowserActionView action={suggestedBrowserAction} />}
        </div>
      </main>
    </div>
  );
};

export default App;

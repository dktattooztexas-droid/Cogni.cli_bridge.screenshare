import React, { useRef } from 'react';
import { SparklesIcon, FileUploadIcon, DownloadIcon } from './Icons';

interface AnalysisPanelProps {
  onAnalyzeDay: () => void;
  isAnalysisDisabled: boolean;
  onAnalyzeFile: (fileContent: string) => void;
}

const getCliScriptContent = () => {
    const url = window.location.origin;
    return `#!/bin/sh
# Cogni CLI Bridge v1.0
#
# This script sends piped command output directly to your Cogni web application for analysis.
#
# Usage:
#   1. Place this script in a directory in your PATH (e.g., /usr/local/bin or ~/bin).
#      For Termux, a good place is ../usr/bin
#   2. Make it executable: chmod +x cogni
#   3. Pipe any command's output to it: ls -la | cogni

# The URL of your Cogni application instance.
# This was automatically set during download.
COGN_URL="${url}"

# Read all input from stdin
input_data=$(cat)

# Check if there is any input
if [ -z "$input_data" ]; then
    echo "Usage: <command> | cogni"
    exit 1
fi

# Base64 encode the input.
# The '-w 0' flag for Linux base64 prevents line wrapping.
# macOS base64 doesn't wrap by default and does not have the -w flag.
if [ "$(uname)" = "Darwin" ]; then
    encoded_input=$(echo -n "$input_data" | base64)
else
    encoded_input=$(echo -n "$input_data" | base64 -w 0 2>/dev/null || echo -n "$input_data" | base64)
fi


# Construct the final URL
# Note: browsers have URL length limits, typically around 2MB. Large inputs may fail.
FULL_URL="$COGN_URL/?analyze=$encoded_input"

# Open the URL in the default browser/handler
echo "Sending output to Cogni for analysis..."
if command -v termux-open-url > /dev/null; then
    termux-open-url "$FULL_URL"
elif command -v xdg-open > /dev/null; then
    xdg-open "$FULL_URL"
elif command -v open > /dev/null; then
    open "$FULL_URL"
else
    echo "Could not find a command to open URL."
    echo "Please open this URL manually in your browser:"
    echo "$FULL_URL"
fi
`;
};


export const AnalysisPanel: React.FC<AnalysisPanelProps> = ({ onAnalyzeDay, isAnalysisDisabled, onAnalyzeFile }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileButtonClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target?.result as string;
      if (content) {
        onAnalyzeFile(content);
      }
    };
    reader.onerror = (e) => {
        console.error("Error reading file:", e);
    }
    reader.readAsText(file);
    // Reset file input to allow uploading the same file again
    event.target.value = '';
  };

  const handleDownloadScript = () => {
    const scriptContent = getCliScriptContent();
    const blob = new Blob([scriptContent], { type: 'text/x-shellscript' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'cogni'; // Download as 'cogni' for easy use in PATH
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="bg-gray-800 rounded-lg shadow-2xl p-6 h-full border border-gray-700 flex flex-col justify-start">
        <h2 className="text-lg font-bold text-gray-100 mb-4">Productivity Tools</h2>
        
        <div className="border-b border-gray-700 pb-6 mb-6">
            <h3 className="text-base font-semibold text-cyan-400 mb-2">Cogni CLI Bridge</h3>
            <p className="text-sm text-gray-400 mb-4">
                Pipe command output from your terminal directly into Cogni for analysis. Download the script, make it executable, and place it in your PATH.
            </p>
            <button 
                onClick={handleDownloadScript}
                title="Download the cogni helper script for your terminal"
                aria-label="Download the cogni helper script for your terminal"
                className="w-full flex items-center justify-center gap-2 bg-gray-600 text-white font-semibold py-3 px-4 rounded-md hover:bg-gray-500 transition-all duration-200">
                <DownloadIcon className="w-5 h-5" />
                Download `cogni` Script
            </button>
        </div>
        
        <div className="border-b border-gray-700 pb-6 mb-6">
            <p className="text-sm text-gray-400 mb-4">
            Review your current session's conversation to get a summary and personalized tips.
            </p>
            <button 
                onClick={onAnalyzeDay}
                disabled={isAnalysisDisabled}
                title={isAnalysisDisabled ? "Have a longer conversation for analysis" : "Analyze your session"}
                aria-label={isAnalysisDisabled ? "Have a longer conversation for analysis" : "Analyze your session"}
                className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-semibold py-3 px-4 rounded-md hover:opacity-90 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:opacity-50">
                <SparklesIcon className="w-5 h-5" />
                Analyze My Day
            </button>
        </div>

        <div>
            <p className="text-sm text-gray-400 mb-4">
                For a deeper analysis, upload exported data like browser history (JSON), logs (.txt), or other text-based files.
            </p>
            <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                className="hidden"
                accept=".json,.txt,.md,.csv"
            />
            <button 
                onClick={handleFileButtonClick}
                title="Upload a file for analysis"
                aria-label="Upload a file for analysis"
                className="w-full flex items-center justify-center gap-2 bg-gray-600 text-white font-semibold py-3 px-4 rounded-md hover:bg-gray-500 transition-all duration-200">
                <FileUploadIcon className="w-5 h-5" />
                Upload & Analyze File
            </button>
        </div>
    </div>
  );
};
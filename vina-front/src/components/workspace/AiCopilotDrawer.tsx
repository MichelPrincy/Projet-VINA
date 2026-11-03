import React from 'react';
import { Bot, X, Send } from 'lucide-react';

interface AiMessage {
  sender: 'user' | 'vina_ai';
  text: string;
  timestamp: string;
}

interface AiCopilotDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  messages: AiMessage[];
  isTyping: boolean;
  prompt: string;
  setPrompt: (val: string) => void;
  onSubmit: (e: React.FormEvent) => void;
}

export const AiCopilotDrawer: React.FC<AiCopilotDrawerProps> = ({
  isOpen,
  onClose,
  messages,
  isTyping,
  prompt,
  setPrompt,
  onSubmit,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-y-0 right-0 z-50 w-full sm:w-96 bg-white dark:bg-vina-surface border-l border-slate-200 dark:border-vina-border shadow-2xl flex flex-col justify-between animate-in slide-in-from-right duration-200">
      <div className="p-3.5 border-b border-slate-200 dark:border-vina-border flex items-center justify-between bg-slate-900 dark:bg-vina-canvas text-white">
        <div className="flex items-center gap-2">
          <Bot className="w-5 h-5 text-amber-400" />
          <div>
            <h3 className="font-bold text-sm">Vina IA Copilot</h3>
            <p className="text-[10px] text-slate-300">Assistant CDC, TDR & M&E</p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="p-1 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 p-4 overflow-y-auto space-y-3.5">
        {messages.map((m, idx) => (
          <div
            key={idx}
            className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[90%] rounded-2xl p-3 text-xs leading-relaxed whitespace-pre-line shadow-xs ${
                m.sender === 'user'
                  ? 'bg-blue-600 text-white rounded-br-xs'
                  : 'bg-slate-100 dark:bg-vina-raised text-slate-900 dark:text-vina-text border border-slate-200 dark:border-vina-border/60 rounded-bl-xs'
              }`}
            >
              {m.text}
            </div>
            <span className="text-[10px] text-slate-400 mt-1 px-1">{m.timestamp}</span>
          </div>
        ))}

        {isTyping && (
          <div className="flex items-center gap-2 p-3 rounded-2xl bg-slate-100 dark:bg-vina-raised border border-slate-200 dark:border-vina-border/60 text-xs text-slate-500 dark:text-vina-muted w-fit">
            <Bot className="w-3.5 h-3.5 animate-spin text-amber-500" />
            <span>Vina IA analyse les critères du CDC...</span>
          </div>
        )}
      </div>

      <div className="p-3 border-t border-slate-200 dark:border-vina-border bg-slate-50 dark:bg-vina-canvas">
        <form onSubmit={onSubmit} className="flex items-center gap-2">
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Poser une question à Vina IA..."
            className="flex-1 px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-vina-border bg-white dark:bg-vina-raised text-slate-900 dark:text-vina-text focus:outline-none focus:border-blue-600"
          />
          <button
            type="submit"
            className="p-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white transition-colors cursor-pointer"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};

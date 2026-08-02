import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Sparkles, Send, X, Bot, ChefHat, MessageSquare, RefreshCw, Mic, MicOff } from 'lucide-react';
import { askAiChef } from '../services/geminiService';
import { ChatMessage, Recipe } from '../types';

interface AICookingAssistantProps {
  currentRecipe?: Recipe | null;
  isOpen: boolean;
  onClose: () => void;
}

export const AICookingAssistant: React.FC<AICookingAssistantProps> = ({
  currentRecipe,
  isOpen,
  onClose
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'init-1',
      sender: 'assistant',
      text: `Hello! I am your Aqenix AI Master Chef. ${
        currentRecipe ? `How can I help you cook "${currentRecipe.title}" today?` : 'Ask me anything about recipes, cooking techniques, substitutions, or meal planning!'
      }`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const toggleVoiceInput = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setVoiceError('Speech recognition is not supported in this browser.');
      setTimeout(() => setVoiceError(null), 3500);
      return;
    }

    if (isListening) {
      setIsListening(false);
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = true;

      recognition.onstart = () => {
        setIsListening(true);
        setVoiceError(null);
      };

      recognition.onresult = (event: any) => {
        const transcript = Array.from(event.results)
          .map((res: any) => res[0])
          .map((res: any) => res.transcript)
          .join('');
        setInput(transcript);
      };

      recognition.onerror = (event: any) => {
        console.warn('Voice error:', event.error);
        setIsListening(false);
        if (event.error === 'not-allowed') {
          setVoiceError('🔒 Microphone blocked by browser. Click the lock/site settings icon in your URL bar to Allow Mic, or open in a new tab.');
        } else if (event.error !== 'no-speech') {
          setVoiceError('Could not process speech. Try again.');
        }
        setTimeout(() => setVoiceError(null), 8000);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognition.start();
    } catch (err) {
      console.error('Speech recognition error:', err);
      setIsListening(false);
      setVoiceError('Voice input error.');
      setTimeout(() => setVoiceError(null), 3500);
    }
  };

  if (!isOpen) return null;

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!input.trim() || loading) return;

    const userText = input.trim();
    setInput('');

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: userText,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);

    try {
      const reply = await askAiChef(userText, currentRecipe?.title);
      const botMsg: ChatMessage = {
        id: `bot-${Date.now()}`,
        sender: 'assistant',
        text: reply.text,
        imageUrl: reply.imageUrl,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setMessages((prev) => [...prev, botMsg]);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const quickPrompts = [
    'What are good substitute ingredients?',
    'How do I avoid overcooking this dish?',
    'What wine or drink pairs best with this?',
    'Can I make this in an Air Fryer or Instant Pot?'
  ];

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-end p-2 sm:p-6 bg-black/50 backdrop-blur-sm">
        <motion.div
          initial={{ opacity: 0, y: 30, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 30, scale: 0.95 }}
          className="w-full max-w-lg h-[85vh] sm:h-[650px] bg-stone-900 border border-stone-800 text-stone-100 rounded-3xl shadow-2xl flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="p-4 sm:p-5 bg-stone-950 border-b border-stone-800 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 shadow-md">
                <ChefHat className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-serif font-bold text-base text-white flex items-center gap-1.5">
                  Aqenix AI Master Chef <Sparkles className="w-4 h-4 text-amber-400 fill-amber-400" />
                </h3>
                <p className="text-xs text-stone-400">Powered by Gemini 3.6 Culinary Intelligence</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 text-stone-400 hover:text-white rounded-full hover:bg-stone-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Context bar */}
          {currentRecipe && (
            <div className="px-4 py-2 bg-stone-950/60 border-b border-stone-800/60 text-xs text-stone-400 flex items-center justify-between">
              <span className="truncate">Active Recipe: <strong className="text-stone-200">{currentRecipe.title}</strong></span>
              <span className="text-[10px] uppercase font-mono px-2 py-0.5 bg-stone-800 rounded-full text-amber-400">Context Active</span>
            </div>
          )}

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-sm ${
                    m.sender === 'user'
                      ? 'bg-amber-500 text-stone-950 font-medium rounded-br-none'
                      : 'bg-stone-800/90 text-stone-100 border border-stone-700/50 rounded-bl-none'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{m.text}</p>
                  {m.imageUrl && (
                    <div className="mt-3 rounded-xl overflow-hidden border border-amber-500/30 shadow-md">
                      <img
                        src={m.imageUrl}
                        alt="Recipe visual"
                        className="w-full h-40 object-cover"
                      />
                    </div>
                  )}
                  <span
                    className={`block text-[10px] mt-1.5 font-mono ${
                      m.sender === 'user' ? 'text-stone-900/70 text-right' : 'text-stone-400'
                    }`}
                  >
                    {m.timestamp}
                  </span>
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex justify-start">
                <div className="bg-stone-800 border border-stone-700/50 rounded-2xl rounded-bl-none px-4 py-3 text-stone-400 text-xs flex items-center gap-2">
                  <RefreshCw className="w-4 h-4 animate-spin text-amber-400" />
                  <span>AI Chef is formulating expert advice...</span>
                </div>
              </div>
            )}
          </div>

          {/* Quick Prompts */}
          <div className="p-3 bg-stone-950/80 border-t border-stone-800/80 overflow-x-auto flex gap-2">
            {quickPrompts.map((qp, idx) => (
              <button
                key={idx}
                onClick={() => {
                  setInput(qp);
                }}
                className="whitespace-nowrap px-3 py-1.5 bg-stone-800/80 hover:bg-stone-700 text-stone-300 text-xs rounded-xl border border-stone-700/40 transition-colors"
              >
                {qp}
              </button>
            ))}
          </div>

          {/* Listening / Voice Status Banner */}
          {isListening && (
            <div className="px-4 py-2 bg-amber-500/10 border-t border-amber-500/20 text-xs text-amber-400 flex items-center justify-between">
              <span className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
                Listening to your voice... Speak now!
              </span>
              <button
                type="button"
                onClick={toggleVoiceInput}
                className="text-stone-400 hover:text-white"
              >
                Cancel
              </button>
            </div>
          )}

          {voiceError && (
            <div className="px-4 py-1.5 bg-red-500/10 border-t border-red-500/20 text-xs text-red-400">
              {voiceError}
            </div>
          )}

          {/* Input */}
          <form onSubmit={handleSend} className="p-3 sm:p-4 bg-stone-950 border-t border-stone-800 flex items-center gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask for cooking tips, substitutes, wine pairings..."
              className="flex-1 bg-stone-900 border border-stone-800 rounded-2xl px-4 py-3 text-sm text-stone-100 placeholder-stone-500 focus:outline-none focus:border-amber-500"
            />
            <button
              type="button"
              onClick={toggleVoiceInput}
              className={`p-3 rounded-2xl border transition-all flex items-center justify-center ${
                isListening
                  ? 'bg-red-500/20 border-red-500 text-red-400 animate-pulse'
                  : 'bg-stone-900 border-stone-800 text-stone-400 hover:text-amber-400 hover:bg-stone-800'
              }`}
              title="Voice Input"
            >
              {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
            <button
              type="submit"
              disabled={!input.trim() || loading}
              className="p-3 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-stone-950 font-bold rounded-2xl transition-all shadow-md flex items-center justify-center"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

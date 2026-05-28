'use client';

import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Send, Loader2 } from 'lucide-react';
import { processConversation, ChatMessage, AgentResponse } from '@/actions/agent';
import MovieGrid from './MovieGrid';

export default function ChatInterface() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [recommendationData, setRecommendationData] = useState<AgentResponse | null>(null);
  
  const endOfMessagesRef = useRef<HTMLDivElement>(null);

  // Initial greeting
  useEffect(() => {
    setMessages([
      { role: 'assistant', content: 'Hi! I am your AI movie curator. What are you in the mood for today?' }
    ]);
  }, []);

  useEffect(() => {
    endOfMessagesRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, recommendationData]);

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!input.trim() || isLoading) return;

    const userMsg: ChatMessage = { role: 'user', content: input };
    const newHistory = [...messages, userMsg];
    
    setMessages(newHistory);
    setInput('');
    setIsLoading(true);
    setRecommendationData(null); // Clear previous recommendations if starting new

    try {
      const response = await processConversation(newHistory);
      
      if (response.type === 'question') {
        setMessages([...newHistory, { role: 'assistant', content: response.content }]);
      } else if (response.type === 'recommendation') {
        setMessages([...newHistory, { role: 'assistant', content: 'I have some perfect suggestions for you.' }]);
        setRecommendationData(response);
      }
    } catch (error) {
      console.error(error);
      setMessages([...newHistory, { role: 'assistant', content: 'Oops, something went wrong. Let\'s try again.' }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full max-w-4xl mx-auto p-4 flex flex-col min-h-[80vh]">
      
      {/* Chat History */}
      <div className="flex-1 space-y-6 mb-8 overflow-y-auto pr-2 pb-20">
        <AnimatePresence>
          {messages.map((msg, idx) => (
            <motion.div
              key={idx}
              initial={{ opacity: 0, y: 10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div 
                className={`max-w-[80%] rounded-2xl px-5 py-3 ${
                  msg.role === 'user' 
                    ? 'bg-[var(--neon-accent)] text-white shadow-[0_0_15px_rgba(139,92,246,0.3)]' 
                    : 'glass-panel text-gray-200'
                }`}
              >
                {msg.content}
              </div>
            </motion.div>
          ))}
          
          {isLoading && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex justify-start"
            >
              <div className="glass-panel text-gray-400 rounded-2xl px-5 py-3 flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                Thinking...
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Movie Grid (appears when recommendation is ready) */}
        {recommendationData && recommendationData.movies && (
          <MovieGrid 
            movies={recommendationData.movies} 
            explanation={recommendationData.content} 
          />
        )}
        <div ref={endOfMessagesRef} />
      </div>

      {/* Input Form */}
      <form onSubmit={handleSubmit} className="relative mt-auto">
        <div className="relative flex items-center">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Type your answer..."
            className="w-full bg-white/5 border border-white/10 rounded-full px-6 py-4 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-[var(--neon-accent)] focus:border-transparent transition-all backdrop-blur-md"
            disabled={isLoading}
          />
          <button
            type="submit"
            disabled={!input.trim() || isLoading}
            className="absolute right-2 p-3 rounded-full bg-[var(--neon-accent)] text-white hover:bg-violet-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <Send className="w-5 h-5" />
          </button>
        </div>
      </form>
    </div>
  );
}

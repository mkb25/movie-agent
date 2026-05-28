'use client';

import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Send, Loader2 } from 'lucide-react';
import { processConversation } from '@/actions/agent';
import type { AgentResponse, ChatMessage } from '@/actions/agent';
import MovieGrid from './MovieGrid';

const INITIAL_MESSAGES: ChatMessage[] = [
  {
    role: 'assistant',
    content: 'Welcome. Tell me what kind of feeling, question, or atmosphere you want to sit with tonight.',
  },
];

const RECOMMENDATION_READY_MESSAGE =
  'I found a few films that should meet that mood with some thoughtfulness.';
const ERROR_MESSAGE = "Oops, something went wrong. Let's try again.";

function assistantMessage(content: string): ChatMessage {
  return {
    role: 'assistant',
    content,
  };
}

function ChatBubble({ message }: { message: ChatMessage }) {
  const isUser = message.role === 'user';

  return (
    <motion.div
      initial={{ opacity: 0, y: 10, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
    >
      <div
        className={`message-bubble px-5 py-3 ${
          isUser ? 'message-bubble-user' : 'message-bubble-assistant glass-panel'
        }`}
      >
        {message.content}
      </div>
    </motion.div>
  );
}

function LoadingBubble() {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="flex justify-start"
    >
      <div className="message-bubble glass-panel text-[var(--accent)] px-5 py-3 flex items-center gap-2">
        <Loader2 className="w-4 h-4 animate-spin" />
        Thinking...
      </div>
    </motion.div>
  );
}

export default function ChatInterface() {
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [recommendationData, setRecommendationData] = useState<AgentResponse | null>(null);
  
  const endOfMessagesRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endOfMessagesRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, recommendationData]);

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmedInput = input.trim();

    if (!trimmedInput || isLoading) return;

    const userMsg: ChatMessage = { role: 'user', content: trimmedInput };
    const newHistory = [...messages, userMsg];
    
    setMessages(newHistory);
    setInput('');
    setIsLoading(true);
    setRecommendationData(null);

    try {
      const response = await processConversation(newHistory);
      
      if (response.type === 'question') {
        setMessages([...newHistory, assistantMessage(response.content)]);
      } else if (response.type === 'recommendation') {
        setMessages([...newHistory, assistantMessage(RECOMMENDATION_READY_MESSAGE)]);
        setRecommendationData(response);
      }
    } catch (error) {
      console.error(error);
      setMessages([...newHistory, assistantMessage(ERROR_MESSAGE)]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full max-w-4xl mx-auto px-4 pb-6 flex flex-col min-h-[80vh]">
      <div className="philosophy-quote text-center">
        &quot;The unexamined life is not worth living.&quot; - Socrates
      </div>

      <div className="flex-1 space-y-6 mb-8 overflow-y-auto pr-2 pb-20">
        <AnimatePresence>
          {messages.map((msg, idx) => (
            <ChatBubble key={`${msg.role}-${idx}-${msg.content}`} message={msg} />
          ))}
          
          {isLoading && <LoadingBubble />}
        </AnimatePresence>

        {recommendationData && recommendationData.movies && (
          <MovieGrid 
            movies={recommendationData.movies} 
            explanation={recommendationData.content} 
          />
        )}
        <div ref={endOfMessagesRef} />
      </div>

      <form onSubmit={handleSubmit} className="relative mt-auto">
        <div className="relative flex items-center">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Share the mood, question, or image..."
            className="chat-input px-6 py-4 pr-16 transition-all"
            disabled={isLoading}
          />
          <button
            type="submit"
            disabled={!input.trim() || isLoading}
            className="send-button absolute right-2 p-3 rounded-full disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            aria-label="Send message"
            title="Send"
          >
            <Send className="w-5 h-5" />
          </button>
        </div>
      </form>
    </div>
  );
}

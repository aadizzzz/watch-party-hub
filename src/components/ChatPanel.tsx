import { useState, useRef, useEffect } from 'react';
import { useRoom } from '@/context/RoomContext';
import { Send } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

function formatTime(ts: string) {
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function ChatPanel() {
  const { messages, sessionId, sendMessage } = useRoom();
  const [text, setText] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages.length]);

  const handleSend = async () => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setText('');
    await sendMessage(trimmed);
  };

  return (
    <div className="flex flex-col h-full relative">
      <div className="flex-1 overflow-y-auto p-4 space-y-4 scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
        <AnimatePresence initial={false}>
          {messages.map((msg) => {
            const isOwn = msg.session_id === sessionId;
            return (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, scale: 0.9, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                className={`flex flex-col ${isOwn ? 'items-end' : 'items-start'}`}
              >
                <div className="flex items-baseline gap-2 mb-1">
                  <span className={`text-[10px] font-bold ${isOwn ? 'text-primary' : 'text-white/60'}`}>
                    {msg.sender_name}
                  </span>
                  <span className="text-[10px] text-white/30">
                    {formatTime(msg.created_at)}
                  </span>
                </div>
                <div
                  className={`px-4 py-2.5 rounded-2xl text-sm max-w-[85%] backdrop-blur-sm shadow-sm ${isOwn
                      ? 'bg-primary/90 text-primary-foreground rounded-tr-sm'
                      : 'bg-white/10 text-white border border-white/5 rounded-tl-sm'
                    }`}
                >
                  {msg.text}
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-white/30 space-y-2">
            <div className="p-4 rounded-full bg-white/5 backdrop-blur-sm">
              <Send className="w-6 h-6 opacity-50" />
            </div>
            <p className="text-xs">No messages yet. Start the party!</p>
          </div>
        )}
      </div>

      <div className="p-4 pt-2">
        <label className="flex items-center gap-2 bg-black/40 backdrop-blur-md rounded-full px-4 py-2 border border-white/10 focus-within:border-primary/50 transition-colors shadow-lg">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder="Type a message..."
            className="flex-1 bg-transparent text-sm text-white placeholder:text-white/30 outline-none"
          />
          <button
            onClick={handleSend}
            disabled={!text.trim()}
            className="p-1.5 rounded-full bg-primary/20 text-primary hover:bg-primary hover:text-primary-foreground disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-primary transition-all"
            aria-label="Send message"
          >
            <Send className="w-4 h-4" />
          </button>
        </label>
      </div>
    </div>
  );
}

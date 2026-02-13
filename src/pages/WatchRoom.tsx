import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useRoom } from '@/context/RoomContext';
import VideoPlayer from '@/components/VideoPlayer';
import ChatPanel from '@/components/ChatPanel';
import ParticipantList from '@/components/ParticipantList';
import { LogOut, MessageSquare, Users } from 'lucide-react';
import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

export default function WatchRoom() {
  const navigate = useNavigate();
  const { room, leaveRoom } = useRoom();
  const [sidebarTab, setSidebarTab] = useState<'chat' | 'people'>('chat');
  const [sidebarOpen, setSidebarOpen] = useState(true);

  useEffect(() => {
    if (!room) navigate('/', { replace: true });
  }, [room, navigate]);

  if (!room) return null;

  const handleLeave = () => {
    leaveRoom();
    navigate('/');
  };

  return (
    <div className="h-screen flex flex-col bg-background overflow-hidden">
      {/* Top bar */}
      <header className="flex items-center justify-between px-4 py-2 border-b border-border glass">
        <div className="flex items-center gap-3">
          <h1 className="font-display font-bold text-foreground text-sm">
            Watch<span className="text-gradient">Party</span>
          </h1>
          <span className="text-xs text-muted-foreground hidden sm:inline">
            Room: <span className="font-mono text-primary">{room.roomCode}</span>
          </span>
        </div>
        <div className="flex items-center gap-2">
          {/* Mobile sidebar toggles */}
          <button
            onClick={() => { setSidebarTab('chat'); setSidebarOpen(!sidebarOpen || sidebarTab !== 'chat'); }}
            className={`p-2 rounded-lg transition-colors lg:hidden ${sidebarTab === 'chat' && sidebarOpen ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:text-foreground'}`}
            aria-label="Toggle chat"
          >
            <MessageSquare className="w-4 h-4" />
          </button>
          <button
            onClick={() => { setSidebarTab('people'); setSidebarOpen(!sidebarOpen || sidebarTab !== 'people'); }}
            className={`p-2 rounded-lg transition-colors lg:hidden ${sidebarTab === 'people' && sidebarOpen ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:text-foreground'}`}
            aria-label="Toggle participants"
          >
            <Users className="w-4 h-4" />
          </button>
          <button
            onClick={handleLeave}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm text-destructive bg-destructive/10 hover:bg-destructive/20 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Leave</span>
          </button>
        </div>
      </header>

      {/* Main content */}
      <div className="flex flex-1 overflow-hidden">
        {/* Video area */}
        <div className="flex-1 flex flex-col p-2">
          <VideoPlayer />
        </div>

        {/* Sidebar - desktop always visible, mobile toggleable */}
        <AnimatePresence>
          {sidebarOpen && (
            <motion.aside
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 320, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="border-l border-border bg-card flex flex-col overflow-hidden flex-shrink-0"
            >
              {/* Tab switcher (desktop) */}
              <div className="hidden lg:flex border-b border-border">
                <button
                  onClick={() => setSidebarTab('chat')}
                  className={`flex-1 py-2.5 text-xs font-medium transition-colors ${sidebarTab === 'chat' ? 'text-primary border-b-2 border-primary' : 'text-muted-foreground'}`}
                >
                  Chat
                </button>
                <button
                  onClick={() => setSidebarTab('people')}
                  className={`flex-1 py-2.5 text-xs font-medium transition-colors ${sidebarTab === 'people' ? 'text-primary border-b-2 border-primary' : 'text-muted-foreground'}`}
                >
                  People ({room.participants.length})
                </button>
              </div>

              <div className="flex-1 overflow-hidden">
                {sidebarTab === 'chat' ? <ChatPanel /> : <ParticipantList />}
              </div>
            </motion.aside>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

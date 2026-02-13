import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useRoom } from '@/context/RoomContext';
import VideoPlayer from '@/components/VideoPlayer';
import ChatPanel from '@/components/ChatPanel';
import ParticipantList from '@/components/ParticipantList';
import { LogOut, MessageSquare, Users } from 'lucide-react';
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

  const handleLeave = async () => {
    await leaveRoom();
    navigate('/');
  };

  return (
    <div className="h-screen flex flex-col bg-background overflow-hidden">
      <header className="flex items-center justify-between px-4 py-2 border-b border-border glass">
        <div className="flex items-center gap-3">
          <h1 className="font-display font-bold text-foreground text-sm">
            Watch<span className="text-gradient">Party</span>
          </h1>
          <span className="text-xs text-muted-foreground hidden sm:inline">
            Room: <span className="font-mono text-primary">{room.room_code}</span>
          </span>
        </div>
        <div className="flex items-center gap-2">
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

      <div className="flex flex-1 flex-col lg:flex-row overflow-hidden relative">
        <div className="flex-1 flex flex-col p-2 lg:p-4 overflow-hidden relative">
          <VideoPlayer />
        </div>

        <AnimatePresence mode="wait">
          {sidebarOpen && (
            <motion.aside
              initial={{ x: '100%', opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: '100%', opacity: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              className="fixed inset-y-0 right-0 z-50 w-full md:w-80 lg:relative lg:inset-auto lg:h-full lg:w-96 glass border-l-0 lg:border-l border-white/10 shadow-2xl lg:shadow-none flex flex-col"
            >
              {/* Mobile Close Handle / Header */}
              <div className="flex lg:hidden items-center justify-between p-4 border-b border-white/10">
                <h2 className="text-lg font-bold text-white">
                  {sidebarTab === 'chat' ? 'Live Chat' : 'Participants'}
                </h2>
                <button onClick={() => setSidebarOpen(false)} className="p-2 bg-white/10 rounded-full">
                  <LogOut className="w-4 h-4 rotate-180" />
                </button>
              </div>

              <div className="flex border-b border-white/5 bg-black/20">
                <button
                  onClick={() => setSidebarTab('chat')}
                  className={`flex-1 py-3 text-xs font-bold uppercase tracking-wider transition-all ${sidebarTab === 'chat' ? 'text-primary border-b-2 border-primary bg-white/5' : 'text-muted-foreground hover:bg-white/5'}`}
                >
                  Chat
                </button>
                <button
                  onClick={() => setSidebarTab('people')}
                  className={`flex-1 py-3 text-xs font-bold uppercase tracking-wider transition-all ${sidebarTab === 'people' ? 'text-primary border-b-2 border-primary bg-white/5' : 'text-muted-foreground hover:bg-white/5'}`}
                >
                  People
                </button>
              </div>
              <div className="flex-1 overflow-hidden relative">
                {sidebarTab === 'chat' ? <ChatPanel /> : <ParticipantList />}
              </div>
            </motion.aside>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

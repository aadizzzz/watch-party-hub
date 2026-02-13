import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useRoom } from '@/context/RoomContext';
import { motion } from 'framer-motion';
import { Play, Users, LogIn, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

export default function Landing() {
  const navigate = useNavigate();
  const { createNewRoom, joinRoom, loading } = useRoom();
  const [name, setName] = useState('');
  const [roomCode, setRoomCode] = useState('');
  const [mode, setMode] = useState<'idle' | 'create' | 'join'>('idle');

  // Check for room code in URL
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get('room');
    if (roomParam) {
      setRoomCode(roomParam.toUpperCase());
      setMode('join');
      toast.success('Room code auto-filled from link!');
    }
  }, []);

  const handleCreate = async () => {
    if (!name.trim()) { toast.error('Enter your name'); return; }
    const code = await createNewRoom(name.trim());
    if (code) {
      navigate('/room');
    } else {
      toast.error('Failed to create room');
    }
  };

  const handleJoin = async () => {
    if (!name.trim()) { toast.error('Enter your name'); return; }
    if (!roomCode.trim()) { toast.error('Enter a room code'); return; }
    const success = await joinRoom(roomCode.trim(), name.trim());
    if (success) {
      navigate('/room');
    } else {
      toast.error('Room not found or full');
    }
  };

  return (
    <div className="min-h-screen cinema-bg flex flex-col items-center justify-center p-6 relative overflow-hidden">
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-primary/5 rounded-full blur-[120px] pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="w-full max-w-md relative z-10"
      >
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-3 mb-4">
            <div className="w-12 h-12 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center glow-primary-sm">
              <Play className="w-6 h-6 text-primary ml-0.5" />
            </div>
          </div>
          <h1 className="text-4xl font-display font-bold text-foreground mb-2">
            Watch<span className="text-gradient">Party</span>
          </h1>
          <p className="text-muted-foreground text-sm">Watch together, anywhere. Real-time sync.</p>
        </div>

        <div className="mb-4">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your name"
            className="w-full px-4 py-3 rounded-lg bg-secondary text-foreground placeholder:text-muted-foreground border border-border focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all text-sm"
            maxLength={20}
          />
        </div>

        {mode === 'idle' && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-3">
            <button
              onClick={() => setMode('create')}
              className="w-full py-3.5 rounded-lg bg-primary text-primary-foreground font-semibold flex items-center justify-center gap-2 hover:glow-primary transition-all text-sm"
            >
              <Users className="w-4 h-4" />
              Create a Room
            </button>
            <button
              onClick={() => setMode('join')}
              className="w-full py-3.5 rounded-lg bg-secondary text-secondary-foreground font-medium flex items-center justify-center gap-2 hover:bg-secondary/80 transition-all border border-border text-sm"
            >
              <LogIn className="w-4 h-4" />
              Join a Room
            </button>
          </motion.div>
        )}

        {mode === 'create' && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
            <button
              onClick={handleCreate}
              disabled={loading}
              className="w-full py-3.5 rounded-lg bg-primary text-primary-foreground font-semibold flex items-center justify-center gap-2 hover:glow-primary transition-all text-sm disabled:opacity-50"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
              Start Watching
            </button>
            <button onClick={() => setMode('idle')} className="w-full py-2.5 text-muted-foreground text-sm hover:text-foreground transition-colors">
              Back
            </button>
          </motion.div>
        )}

        {mode === 'join' && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
            <input
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
              placeholder="Room code (e.g. ABC123)"
              className="w-full px-4 py-3 rounded-lg bg-secondary text-foreground placeholder:text-muted-foreground border border-border focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all text-sm font-mono tracking-widest text-center"
              maxLength={6}
            />
            <button
              onClick={handleJoin}
              disabled={loading}
              className="w-full py-3.5 rounded-lg bg-primary text-primary-foreground font-semibold flex items-center justify-center gap-2 hover:glow-primary transition-all text-sm disabled:opacity-50"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
              Join Room
            </button>
            <button onClick={() => setMode('idle')} className="w-full py-2.5 text-muted-foreground text-sm hover:text-foreground transition-colors">
              Back
            </button>
          </motion.div>
        )}
      </motion.div>
    </div>
  );
}

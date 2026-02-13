import { useRoom } from '@/context/RoomContext';
import { Mic, MicOff, Crown, Copy, Check } from 'lucide-react';
import { useState } from 'react';
import { motion } from 'framer-motion';

export default function ParticipantList() {
  const { room, currentUserId, toggleMute } = useRoom();
  const [copied, setCopied] = useState(false);
  const currentUser = room?.participants.find((p) => p.id === currentUserId);

  const copyInvite = () => {
    if (!room) return;
    navigator.clipboard.writeText(room.roomCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flex flex-col">
      {/* Room code */}
      <div className="px-4 py-3 border-b border-border">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Room Code</p>
            <p className="font-display font-bold text-primary tracking-widest">{room?.roomCode}</p>
          </div>
          <button
            onClick={copyInvite}
            className="p-2 rounded-lg bg-secondary text-secondary-foreground hover:bg-primary hover:text-primary-foreground transition-all"
            aria-label="Copy room code"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Participants */}
      <div className="px-4 py-3">
        <h3 className="font-display font-semibold text-foreground text-sm mb-3">
          Watching ({room?.participants.length ?? 0}/6)
        </h3>
        <div className="space-y-2">
          {room?.participants.map((p) => (
            <motion.div
              key={p.id}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              className="flex items-center gap-3 p-2 rounded-lg bg-secondary/50"
            >
              <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-xs font-semibold text-primary">
                {p.name.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-medium text-foreground truncate">{p.name}</span>
                  {p.isHost && <Crown className="w-3 h-3 text-primary flex-shrink-0" />}
                  {p.id === currentUserId && (
                    <span className="text-[10px] text-muted-foreground">(you)</span>
                  )}
                </div>
              </div>
              {p.id === currentUserId ? (
                <button
                  onClick={toggleMute}
                  className={`p-1.5 rounded-lg transition-colors ${
                    p.isMuted ? 'text-destructive bg-destructive/10' : 'text-success bg-success/10'
                  }`}
                  aria-label={p.isMuted ? 'Unmute' : 'Mute'}
                >
                  {p.isMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                </button>
              ) : (
                <span className={`p-1.5 ${p.isMuted ? 'text-destructive/50' : 'text-success/50'}`}>
                  {p.isMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                </span>
              )}
            </motion.div>
          ))}
        </div>
      </div>

      {/* Mute button (large, TV-friendly) */}
      {currentUser && (
        <div className="px-4 mt-auto pb-4">
          <button
            onClick={toggleMute}
            className={`w-full py-3 rounded-lg font-medium text-sm flex items-center justify-center gap-2 transition-all ${
              currentUser.isMuted
                ? 'bg-destructive/10 text-destructive border border-destructive/20'
                : 'bg-success/10 text-success border border-success/20'
            }`}
          >
            {currentUser.isMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            {currentUser.isMuted ? 'Unmute' : 'Mute'}
          </button>
        </div>
      )}
    </div>
  );
}

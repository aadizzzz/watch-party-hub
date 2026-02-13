import { useRoom } from '@/context/RoomContext';
import { Mic, MicOff, Crown, Copy, Check } from 'lucide-react';
import { useState } from 'react';
import { motion } from 'framer-motion';

export default function ParticipantList() {
  const { room, participants, sessionId, toggleMute } = useRoom();
  const [copied, setCopied] = useState(false);
  const currentUser = participants.find((p) => p.session_id === sessionId);

  const copyInvite = () => {
    if (!room) return;
    navigator.clipboard.writeText(room.room_code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flex flex-col">
      <div className="px-4 py-3 border-b border-border">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Room Code</p>
            <p className="font-display font-bold text-primary tracking-widest">{room?.room_code}</p>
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

      <div className="px-4 py-3">
        <h3 className="font-display font-semibold text-foreground text-sm mb-3">
          Watching ({participants.length}/6)
        </h3>
        <div className="space-y-2">
          {participants.map((p) => (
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
                  {p.is_host && <Crown className="w-3 h-3 text-primary flex-shrink-0" />}
                  {p.session_id === sessionId && (
                    <span className="text-[10px] text-muted-foreground">(you)</span>
                  )}
                </div>
              </div>
              {p.session_id === sessionId ? (
                <button
                  onClick={toggleMute}
                  className={`p-1.5 rounded-lg transition-colors ${
                    p.is_muted ? 'text-destructive bg-destructive/10' : 'text-success bg-success/10'
                  }`}
                  aria-label={p.is_muted ? 'Unmute' : 'Mute'}
                >
                  {p.is_muted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                </button>
              ) : (
                <span className={`p-1.5 ${p.is_muted ? 'text-destructive/50' : 'text-success/50'}`}>
                  {p.is_muted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                </span>
              )}
            </motion.div>
          ))}
        </div>
      </div>

      {currentUser && (
        <div className="px-4 mt-auto pb-4">
          <button
            onClick={toggleMute}
            className={`w-full py-3 rounded-lg font-medium text-sm flex items-center justify-center gap-2 transition-all ${
              currentUser.is_muted
                ? 'bg-destructive/10 text-destructive border border-destructive/20'
                : 'bg-success/10 text-success border border-success/20'
            }`}
          >
            {currentUser.is_muted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            {currentUser.is_muted ? 'Unmute' : 'Mute'}
          </button>
        </div>
      )}
    </div>
  );
}

import { useRoom } from '@/context/RoomContext';
import { Mic, MicOff, Crown, Copy, Check, Share2 } from 'lucide-react';
import { useState } from 'react';
import { motion } from 'framer-motion';

export default function ParticipantList() {
  const { room, participants, sessionId, toggleMute, joinVoice, isInVoice } = useRoom();
  const [copied, setCopied] = useState(false);
  // Find current user in participants list
  const currentUser = participants.find((p) => p.session_id === sessionId);

  // If currentUser is not found (rare race condition), we can still use voice controls
  // But for the "Unmute" text logic, we rely on local voice state if the participant record update lags.
  // Actually, let's rely on voice.isMicOn from useRoom for the button state if possible?
  // But this list renders all participants.
  // For the "Me" entry:

  const copyInvite = () => {
    if (!room) return;
    const url = `${window.location.origin}/?room=${room.room_code}`;
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    // toast.success('Invite link copied to clipboard!'); // Optional: toast feedback
  };

  const handleMicClick = () => {
    if (isInVoice) {
      toggleMute();
    } else {
      joinVoice();
    }
  };

  return (
    <div className="flex flex-col h-full bg-secondary/20">
      <div className="px-4 py-3 border-b border-white/10">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold">Room Code</p>
            <p className="font-mono font-bold text-foreground text-lg tracking-widest">{room?.room_code}</p>
          </div>
          <button
            onClick={copyInvite}
            className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-foreground transition-all border border-white/10"
            aria-label="Copy invite link"
            title="Copy Invite Link"
          >
            {copied ? <Check className="w-4 h-4 text-green-500" /> : <Share2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-3 custom-scrollbar">
        <h3 className="font-semibold text-foreground text-xs uppercase tracking-wider mb-3 opacity-70">
          Participants ({participants.length})
        </h3>
        <div className="space-y-2">
          {participants.map((p) => (
            <motion.div
              key={p.id}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              className={`flex items-center gap-3 p-2 rounded-lg transition-colors ${p.session_id === sessionId ? 'bg-primary/10 border border-primary/20' : 'bg-secondary/40 border border-transparent'
                }`}
            >
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary to-primary/50 flex items-center justify-center text-xs font-bold text-white shadow-sm">
                {p.name.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className={`text-sm font-medium truncate ${p.session_id === sessionId ? 'text-primary' : 'text-foreground'}`}>
                    {p.name}
                  </span>
                  {p.is_host && <Crown className="w-3 h-3 text-yellow-500 fill-yellow-500 flex-shrink-0" />}
                  {p.session_id === sessionId && (
                    <span className="text-[10px] text-muted-foreground">(you)</span>
                  )}
                </div>
              </div>

              {/* Mic Icon */}
              {p.session_id === sessionId ? (
                <button
                  onClick={handleMicClick}
                  className={`p-1.5 rounded-full transition-all ${!p.is_muted && isInVoice ? 'bg-primary text-white shadow-glow' : 'text-muted-foreground hover:text-foreground hover:bg-white/10'
                    }`}
                  title={isInVoice ? (p.is_muted ? "Unmute" : "Mute") : "Join Voice"}
                >
                  {/* If not in voice, always show MicOff (or Join icon?). If muted, MicOff. If unmuted, Mic. */}
                  {!p.is_muted && isInVoice ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                </button>
              ) : (
                <div className={`p-1.5 ${!p.is_muted ? 'text-primary animate-pulse-subtle' : 'text-muted-foreground/50'}`}>
                  {!p.is_muted ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                </div>
              )}
            </motion.div>
          ))}
        </div>
      </div>

      {currentUser && (
        <div className="p-4 border-t border-white/10">
          <button
            onClick={handleMicClick}
            className={`w-full py-3 rounded-xl font-medium text-sm flex items-center justify-center gap-2 transition-all shadow-lg ${!currentUser.is_muted && isInVoice
              ? 'bg-primary text-white hover:bg-primary/90' // Active state
              : 'bg-secondary text-secondary-foreground hover:bg-secondary/80' // Inactive/Muted state
              }`}
          >
            {!currentUser.is_muted && isInVoice ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
            {!currentUser.is_muted && isInVoice ? 'Mute Microphone' : (isInVoice ? 'Unmute Microphone' : 'Join Voice & Unmute')}
          </button>
        </div>
      )}
    </div>
  );
}

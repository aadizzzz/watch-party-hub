import React from 'react';
import { useRoom } from '@/context/RoomContext';
import { Volume2, VolumeX, User } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface VoiceSettingsPanelProps {
    isOpen: boolean;
    onClose: () => void;
    voice: {
        peers: Map<string, any>;
        setPeerVolume: (id: string, vol: number) => void;
        isMicOn: boolean;
        toggleMute: () => void;
    };
}

export default function VoiceSettingsPanel({ isOpen, onClose, voice }: VoiceSettingsPanelProps) {
    const { participants, sessionId } = useRoom();

    // Helper to get name
    const getName = (sid: string) => {
        const p = participants.find(p => p.session_id === sid);
        return p?.name || 'Unknown User';
    };

    // Helper to check if user is me
    const isMe = (sid: string) => sid === sessionId;

    return (
        <AnimatePresence>
            {isOpen && (
                <>
                    {/* Backdrop */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={onClose}
                        className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm"
                    />

                    {/* Panel */}
                    <motion.div
                        initial={{ opacity: 0, y: 10, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 10, scale: 0.95 }}
                        className="absolute bottom-20 left-4 right-4 md:left-auto md:right-20 md:w-80 bg-background/95 border border-white/10 rounded-xl p-4 shadow-2xl z-50 backdrop-blur-md"
                    >
                        <div className="flex items-center justify-between mb-4 border-b border-white/10 pb-2">
                            <h3 className="font-semibold text-foreground flex items-center gap-2">
                                <Volume2 size={16} />
                                Voice Settings
                            </h3>
                            <button onClick={onClose} className="text-xs text-muted-foreground hover:text-foreground">
                                Close
                            </button>
                        </div>

                        <div className="space-y-4 max-h-60 overflow-y-auto pr-2 custom-scrollbar">
                            {/* My Mic Status */}
                            <div className="flex items-center justify-between p-2 rounded bg-white/5">
                                <div className="flex items-center gap-2">
                                    <div className={`w-2 h-2 rounded-full ${voice.isMicOn ? 'bg-green-500' : 'bg-red-500'}`} />
                                    <span className="text-sm font-medium">My Microphone</span>
                                </div>
                                <button
                                    onClick={voice.toggleMute}
                                    className={`text-xs px-2 py-1 rounded ${voice.isMicOn ? 'bg-red-500/20 text-red-500' : 'bg-green-500/20 text-green-500'}`}
                                >
                                    {voice.isMicOn ? 'Mute' : 'Unmute'}
                                </button>
                            </div>

                            {/* Peer Volumes */}
                            {Array.from(voice.peers.keys()).length === 0 ? (
                                <div className="text-center py-4 text-muted-foreground text-sm">
                                    No one else is in voice chat.
                                </div>
                            ) : (
                                Array.from(voice.peers.entries()).map(([peerId, peer]) => (
                                    <div key={peerId} className="space-y-1">
                                        <div className="flex items-center justify-between text-xs">
                                            <span className="flex items-center gap-1.5 text-foreground/90 font-medium">
                                                <User size={12} className="opacity-70" />
                                                {getName(peerId)}
                                            </span>
                                            <span className="text-muted-foreground">
                                                {/* We don't track volume state in react for perf, assume 100% start or allow component state if needed.
                                                   For now, simple default. */}
                                            </span>
                                        </div>
                                        <input
                                            type="range"
                                            min="0"
                                            max="1"
                                            step="0.05"
                                            defaultValue="1"
                                            onChange={(e) => {
                                                const vol = parseFloat(e.target.value);
                                                voice.setPeerVolume(peerId, vol);
                                            }}
                                            className="w-full h-1.5 bg-secondary rounded-lg appearance-none cursor-pointer accent-primary"
                                        />
                                    </div>
                                ))
                            )}
                        </div>
                    </motion.div>
                </>
            )}
        </AnimatePresence>
    );
}

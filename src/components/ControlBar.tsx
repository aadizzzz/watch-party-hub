
import React, { useEffect, useState, useCallback, useRef } from 'react';
import { Play, Pause, Volume2, VolumeX, Maximize, Minimize, Settings, SkipBack, SkipForward, FolderOpen, Mic, MicOff } from 'lucide-react';
import { useRoom } from '@/context/RoomContext';
import { motion, AnimatePresence } from 'framer-motion';
import VoiceSettingsPanel from './VoiceSettingsPanel';

interface ControlBarProps {
    videoRef: React.RefObject<HTMLVideoElement>;
    containerRef: React.RefObject<HTMLDivElement>;
    isHost: boolean;
    togglePlayback: () => void;
    showControls: boolean;
    onSelectNewVideo?: () => void;
    voice: {
        startMic: () => Promise<MediaStream | null>;
        stopMic: () => void;
        toggleMute: () => void;
        isMicOn: boolean;
        isInVoice: boolean; // Derived from micStream != null
        volume: number; // 0-100
        setPeerVolume: (id: string, vol: number) => void;
        peers: Map<string, any>;
        joinVoice: () => void;
    };
}

export default function ControlBar({
    videoRef,
    containerRef,
    isHost,
    togglePlayback,
    showControls,
    onSelectNewVideo,
    voice
}: ControlBarProps) {
    // ... existing hook calls ...
    const { room, broadcastSync } = useRoom();
    const [isPlaying, setIsPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [localVolume, setLocalVolume] = useState(1); // renamed to avoid conflict
    const [isMuted, setIsMuted] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [isSeeking, setIsSeeking] = useState(false);
    const [showVoiceSettings, setShowVoiceSettings] = useState(false);

    // Sync state with video element
    useEffect(() => {
        const video = videoRef.current;
        if (!video) return;

        const updateState = () => {
            // ... existing ... 
            if (!isSeeking) setCurrentTime(video.currentTime);
            setDuration(video.duration || 0);
            setIsPlaying(!video.paused);
            setLocalVolume(video.volume);
            setIsMuted(video.muted);
        };

        const onPlay = () => setIsPlaying(true);
        const onPause = () => setIsPlaying(false);
        const onVolumeChange = () => {
            setLocalVolume(video.volume);
            setIsMuted(video.muted);
        };
        const onFullscreenChange = () => {
            setIsFullscreen(!!document.fullscreenElement);
        };

        video.addEventListener('timeupdate', updateState);
        video.addEventListener('loadedmetadata', updateState);
        video.addEventListener('play', onPlay);
        video.addEventListener('pause', onPause);
        video.addEventListener('volumechange', onVolumeChange);
        document.addEventListener('fullscreenchange', onFullscreenChange);

        return () => {
            video.removeEventListener('timeupdate', updateState);
            video.removeEventListener('loadedmetadata', updateState);
            video.removeEventListener('play', onPlay);
            video.removeEventListener('pause', onPause);
            video.removeEventListener('volumechange', onVolumeChange);
            document.removeEventListener('fullscreenchange', onFullscreenChange);
        };
    }, [videoRef, isSeeking]);

    // ... formatTime, handleSeek ... 

    const formatTime = (seconds: number) => {
        if (!seconds) return '0:00';
        const m = Math.floor(seconds / 60);
        const s = Math.floor(seconds % 60);
        return `${m}:${s.toString().padStart(2, '0')} `;
    };

    const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (!isHost || !videoRef.current) return;
        const time = parseFloat(e.target.value);
        setCurrentTime(time);
        videoRef.current.currentTime = time;
        broadcastSync(time, !videoRef.current.paused);
    };

    const handleSeekStart = () => setIsSeeking(true);
    const handleSeekEnd = (e: React.MouseEvent<HTMLInputElement> | React.TouchEvent<HTMLInputElement>) => {
        setIsSeeking(false);
        if (!isHost || !videoRef.current) return;
        const target = e.currentTarget as HTMLInputElement;
        const time = parseFloat(target.value);
        broadcastSync(time, !videoRef.current.paused);
    };

    const skip = (seconds: number) => {
        if (!isHost || !videoRef.current) return;
        const video = videoRef.current;
        video.currentTime += seconds;
        broadcastSync(video.currentTime, !video.paused);
    };

    const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (!videoRef.current) return;
        const val = parseFloat(e.target.value);
        videoRef.current.volume = val;
        videoRef.current.muted = val === 0;
    };

    const toggleMuteLocal = () => {
        if (!videoRef.current) return;
        videoRef.current.muted = !videoRef.current.muted;
    };

    const toggleFullscreen = () => {
        if (!containerRef.current) return;
        if (!document.fullscreenElement) {
            if (containerRef.current.requestFullscreen) {
                containerRef.current.requestFullscreen().catch(err => console.error("Fullscreen error:", err));
            } else if (videoRef.current && (videoRef.current as any).webkitEnterFullscreen) {
                (videoRef.current as any).webkitEnterFullscreen();
            }
        } else {
            if (document.exitFullscreen) document.exitFullscreen();
        }
    };

    return (
        <AnimatePresence>
            {showControls && (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-4 px-6 pt-12 pb-2 z-20 flex flex-col gap-2"
                >
                    {/* ... progress bar ... */}
                    <div className="w-full h-1 group relative flex items-center cursor-pointer">
                        <div className="absolute inset-0 bg-white/20 rounded-full" />
                        {isHost ? (
                            <input
                                type="range"
                                min={0}
                                max={duration}
                                value={currentTime}
                                onMouseDown={handleSeekStart}
                                onMouseUp={handleSeekEnd}
                                onTouchStart={handleSeekStart}
                                onTouchEnd={handleSeekEnd}
                                onChange={handleSeek}
                                className="absolute inset-0 w-full h-full opacity-0 hover:opacity-100 z-10 cursor-pointer"
                            />
                        ) : null}
                        <div
                            className="h-full bg-primary rounded-full relative"
                            style={{ width: `${(currentTime / (duration || 1)) * 100}% ` }}
                        >
                            {isHost && (
                                <div className="absolute right-0 top-1/2 -translate-y-1/2 w-3 h-3 bg-primary rounded-full shadow-lg opacity-0 group-hover:opacity-100 transition-opacity" />
                            )}
                        </div>
                    </div>


                    <div className="flex items-center justify-between text-white mt-2">

                        <div className="flex items-center gap-4">
                            {/* ... play/pause ... */}
                            {isHost && (
                                <>
                                    <button onClick={togglePlayback} className="hover:text-primary transition-colors">
                                        {isPlaying ? <Pause size={24} fill="currentColor" /> : <Play size={24} fill="currentColor" />}
                                    </button>

                                    <div className="flex items-center gap-2">
                                        <button onClick={() => skip(-10)} className="hover:text-white/80 active:scale-95 transition-all text-white/90">
                                            <SkipBack size={20} />
                                        </button>
                                        <button onClick={() => skip(10)} className="hover:text-white/80 active:scale-95 transition-all text-white/90">
                                            <SkipForward size={20} />
                                        </button>
                                    </div>
                                </>
                            )}


                            {/* Voice Chat Controls */}
                            <div className="relative group/voice">
                                {/* Visualizer Ring - Only when joined */}
                                {voice.isInVoice && (
                                    <motion.div
                                        className="absolute inset-0 bg-primary/50 rounded-full blur-md"
                                        animate={{
                                            scale: 1 + (voice.volume / 100) * 0.8,
                                            opacity: 0.5 + (voice.volume / 100) * 0.5
                                        }}
                                        transition={{ type: "spring", stiffness: 300, damping: 20 }}
                                    />
                                )}

                                <button
                                    onClick={voice.isInVoice ? voice.toggleMute : voice.joinVoice}
                                    className={`p-2 rounded-full transition-colors relative z-10 ${voice.isMicOn
                                            ? 'bg-primary text-white'
                                            : 'bg-red-500/20 text-red-500 hover:bg-red-500/30'
                                        }`}
                                    aria-label={voice.isMicOn ? "Mute Microphone" : "Unmute/Join Voice"}
                                >
                                    {voice.isMicOn ? <Mic size={20} /> : <MicOff size={20} />}
                                </button>

                                {/* Voice Settings Toggle - Only when joined or (optional: always? user said simple) */}
                                {/* Let's show settings only if joined, or maybe if they want to check volume before joining? 
                                    But peers list is empty if not joined (unless we sync peers via room data independently of voice).
                                    Use 'isInVoice' for now.
                                */}
                                {voice.isInVoice && (
                                    <>
                                        <button
                                            onClick={() => setShowVoiceSettings(!showVoiceSettings)}
                                            className={`absolute -top-10 left-1/2 -translate-x-1/2 p-1.5 rounded-full text-xs bg-black/80 text-white hover:bg-black transition-opacity ${showVoiceSettings ? 'opacity-100' : 'opacity-0 group-hover/voice:opacity-100'} whitespace-nowrap`}
                                        >
                                            <Settings size={14} />
                                        </button>

                                        <VoiceSettingsPanel
                                            isOpen={showVoiceSettings}
                                            onClose={() => setShowVoiceSettings(false)}
                                            voice={voice}
                                        />
                                    </>
                                )}
                            </div>

                            {/* ... volume ... */}
                            <div className="flex items-center gap-2 group/volume">
                                <button onClick={toggleMuteLocal} className="hover:text-white/80">
                                    {isMuted || localVolume === 0 ? <VolumeX size={20} /> : <Volume2 size={20} />}
                                </button>
                                <input
                                    type="range"
                                    min={0}
                                    max={1}
                                    step={0.05}
                                    value={isMuted ? 0 : localVolume}
                                    onChange={handleVolumeChange}
                                    className="w-0 overflow-hidden group-hover/vol:w-20 transition-all duration-300 h-1 bg-white/20 rounded-lg appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:rounded-full"
                                />
                            </div>

                            <div className="text-xs font-medium font-mono opacity-80 select-none">
                                {formatTime(currentTime)} / {formatTime(duration)}
                            </div>
                        </div>


                        {/* Right Controls */}
                        <div className="flex items-center gap-4">
                            {/* Change Video Button (Host Only) */}
                            {isHost && onSelectNewVideo && (
                                <button
                                    onClick={onSelectNewVideo}
                                    className="text-xs font-medium px-2 py-1 rounded bg-white/10 hover:bg-white/20 transition-colors border border-white/10"
                                >
                                    Change Video
                                </button>
                            )}

                            <span className="text-xs font-semibold px-2 py-0.5 rounded bg-white/10 border border-white/10 backdrop-blur-md">
                                {isHost ? 'HOST' : 'VIEWER'}
                            </span>

                            <button onClick={toggleFullscreen} className="hover:text-white/80 transition-colors">
                                {isFullscreen ? <Minimize size={20} /> : <Maximize size={20} />}
                            </button>
                        </div>
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}

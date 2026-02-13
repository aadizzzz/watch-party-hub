import { useRef, useCallback } from 'react';
import { useRoom } from '@/context/RoomContext';
import { Play, Pause, Upload, Film } from 'lucide-react';
import { motion } from 'framer-motion';

export default function VideoPlayer() {
  const { room, isHost, setPlaybackState, setVideoName } = useRoom();
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoUrlRef = useRef<string | null>(null);

  const hasVideo = !!videoUrlRef.current || !!room?.video_name;

  const handleFileUpload = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      // Video files stay local (too large for storage), synced via playback state
      const url = URL.createObjectURL(file);
      videoUrlRef.current = url;
      setVideoName(file.name);
      // Force re-render
      if (videoRef.current) {
        videoRef.current.src = url;
      }
    },
    [setVideoName]
  );

  const togglePlayback = useCallback(() => {
    if (!videoRef.current || !room) return;
    const video = videoRef.current;
    if (video.paused) {
      video.play();
      setPlaybackState(true, video.currentTime);
    } else {
      video.pause();
      setPlaybackState(false, video.currentTime);
    }
  }, [room, setPlaybackState]);

  return (
    <div className="relative flex-1 flex items-center justify-center bg-background overflow-hidden rounded-lg">
      {room?.video_name ? (
        <>
          <video
            ref={videoRef}
            src={videoUrlRef.current ?? undefined}
            className="w-full h-full object-contain max-h-[calc(100vh-10rem)]"
            onClick={isHost ? togglePlayback : undefined}
          />
          <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-background/90 to-transparent">
            <div className="flex items-center gap-3">
              {isHost && (
                <button
                  onClick={togglePlayback}
                  className="w-10 h-10 flex items-center justify-center rounded-full bg-primary text-primary-foreground hover:glow-primary transition-all"
                  aria-label={room.is_playing ? 'Pause' : 'Play'}
                >
                  {room.is_playing ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
                </button>
              )}
              <span className="text-sm text-muted-foreground truncate">{room.video_name}</span>
              {!isHost && !videoUrlRef.current && (
                <span className="text-xs text-primary animate-pulse-slow">Host is controlling playback</span>
              )}
            </div>
          </div>
        </>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col items-center gap-6 text-center p-8"
        >
          <div className="w-24 h-24 rounded-full bg-secondary flex items-center justify-center">
            <Film className="w-10 h-10 text-muted-foreground" />
          </div>
          {isHost ? (
            <>
              <div>
                <h3 className="text-lg font-display font-semibold text-foreground mb-1">Upload a Video</h3>
                <p className="text-sm text-muted-foreground">Choose a file to watch together</p>
              </div>
              <button
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-2 px-6 py-3 rounded-lg bg-primary text-primary-foreground font-medium hover:glow-primary transition-all"
              >
                <Upload className="w-4 h-4" />
                Choose File
              </button>
              <input ref={fileInputRef} type="file" accept="video/*" className="hidden" onChange={handleFileUpload} />
            </>
          ) : (
            <div>
              <h3 className="text-lg font-display font-semibold text-foreground mb-1">Waiting for host...</h3>
              <p className="text-sm text-muted-foreground">The host will upload a video to watch</p>
            </div>
          )}
        </motion.div>
      )}
    </div>
  );
}

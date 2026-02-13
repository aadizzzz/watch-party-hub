import { useRef, useCallback, useEffect, useState } from 'react';
import { useRoom } from '@/context/RoomContext';
import { Upload, Film, Loader2 } from 'lucide-react';
import { motion } from 'framer-motion';
import ControlBar from './ControlBar';
import { useVoiceChat } from '@/hooks/useVoiceChat';

export default function VideoPlayer() {
  const { room, isHost, setPlaybackState, setVideoName, setOutgoingStream, incomingStream, loading, rtcStatus, connectToStream, outgoingStream, broadcastSync, lastSync, toggleMute, joinVoice, isInVoice, isMicOn } = useRoom();
  // const voice = useVoiceChat(); // Removed
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isStreamReady, setIsStreamReady] = useState(false);

  // Use state for video URL to ensure re-renders
  const [localVideoUrl, setLocalVideoUrl] = useState<string | null>(null);
  const [videoError, setVideoError] = useState<string | null>(null);

  // Host: Handle file upload and stream capture
  const handleFileUpload = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      console.log('[VideoPlayer] Selected file:', file.name, file.type, file.size);

      setVideoError(null);
      const url = URL.createObjectURL(file);
      setLocalVideoUrl(url); // Triggers re-render
      setVideoName(file.name);
    },
    [setVideoName]
  );

  // Clean up URL object
  useEffect(() => {
    return () => {
      if (localVideoUrl) {
        console.log('[VideoPlayer] Revoking URL');
        URL.revokeObjectURL(localVideoUrl);
      }
    };
  }, [localVideoUrl]);

  // Host: Load and Play video when URL changes
  useEffect(() => {
    if (isHost && localVideoUrl && videoRef.current) {
      const video = videoRef.current;
      console.log('[VideoPlayer] Loading video from URL');

      video.src = localVideoUrl;
      video.load();

      const handleLoadedMetadata = () => {
        console.log('[VideoPlayer] Metadata loaded, attempting play');
        video.play()
          .then(() => {
            console.log('[VideoPlayer] Playback started');
            captureStream(video); // Un-commented
          })
          .catch(err => {
            console.error('[VideoPlayer] Playback error:', err);
            // Auto-play policy might block, but usually allowed for muted local video
          });
      };

      video.addEventListener('loadedmetadata', handleLoadedMetadata);
      return () => {
        video.removeEventListener('loadedmetadata', handleLoadedMetadata);
      };
    }
  }, [isHost, localVideoUrl, setOutgoingStream]);

  const captureStream = (videoElement: HTMLVideoElement) => {
    // @ts-ignore - captureStream is not yet in all TS definitions
    if (videoElement.captureStream) {
      // @ts-ignore
      const stream = videoElement.captureStream();
      console.log('[VideoPlayer] Captured tracks:', stream.getTracks());
      console.log('[VideoPlayer] Audio tracks:', stream.getAudioTracks());
      setOutgoingStream(stream);
      console.log('[VideoPlayer] Stream captured and set as outgoing');
    } else if ((videoElement as any).mozCaptureStream) {
      // @ts-ignore
      const stream = (videoElement as any).mozCaptureStream();
      console.log('[VideoPlayer] Captured tracks (Firefox):', stream.getTracks());
      console.log('[VideoPlayer] Audio tracks:', stream.getAudioTracks());
      setOutgoingStream(stream);
      console.log('[VideoPlayer] Stream captured (Firefox) and set as outgoing');
    } else {
      console.error('[VideoPlayer] captureStream not supported in this browser');
      setVideoError('Browser does not support stream capture.');
    }
  };


  // Participant: Attach incoming stream
  useEffect(() => {
    if (!isHost && incomingStream && videoRef.current) {
      console.log('[VideoPlayer] Attaching incoming stream');
      videoRef.current.srcObject = incomingStream;

      const handleStreamLoad = () => {
        console.log('[VideoPlayer] Stream data loaded, playing...');
        setIsStreamReady(true);
        videoRef.current?.play().catch(e => console.error("Autoplay failed:", e));
      };

      videoRef.current.addEventListener('loadeddata', handleStreamLoad);

      return () => {
        videoRef.current?.removeEventListener('loadeddata', handleStreamLoad);
      };
    }
  }, [incomingStream, isHost]);

  // Host: Broadcast Sync Heartbeat
  useEffect(() => {
    if (!isHost || !videoRef.current) return;

    const interval = setInterval(() => {
      const video = videoRef.current;
      if (video && !video.paused) {
        // Only broadcast if playing, or maybe heavily throttled if paused
        broadcastSync(video.currentTime, !video.paused);
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [isHost, broadcastSync]);

  // Participant: Handle Sync
  useEffect(() => {
    if (isHost || !incomingStream || !videoRef.current || !lastSync) return;

    const video = videoRef.current;
    const { currentTime, isPlaying, timestamp } = lastSync;

    // Calculate latency compensation (approximate)
    const timeSinceSync = (Date.now() - timestamp) / 1000;
    const targetTime = currentTime + timeSinceSync;

    const drift = Math.abs(video.currentTime - targetTime);

    // Sync if drift is significant (> 0.5s)
    if (drift > 0.5) {
      console.log(`[VideoPlayer] Syncing: drift ${drift.toFixed(3)}s`);
      video.currentTime = targetTime;
    }

    // Sync play/pause state
    if (isPlaying && video.paused) {
      video.play().catch(e => console.error("Sync play failed", e));
    } else if (!isPlaying && !video.paused) {
      video.pause();
    }

  }, [isHost, incomingStream, lastSync]);

  const togglePlayback = useCallback(() => {
    if (!videoRef.current || !room) return;
    const video = videoRef.current;
    if (video.paused) {
      video.play().catch(e => console.error("Play failed", e));
      if (isHost) broadcastSync(video.currentTime, true); // Only host broadcasts
    } else {
      video.pause();
      if (isHost) broadcastSync(video.currentTime, false);
    }
  }, [room, broadcastSync, isHost]);

  // Handle controls visibility
  const [showControls, setShowControls] = useState(true);
  const controlsTimeoutRef = useRef<NodeJS.Timeout>();

  const handleUserActivity = useCallback(() => {
    setShowControls(true);
    if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    controlsTimeoutRef.current = setTimeout(() => {
      setShowControls(false);
    }, 3000);
  }, []);

  const containerRef = useRef<HTMLDivElement>(null);

  // Clean up timeout
  useEffect(() => {
    return () => {
      if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    };
  }, []);

  // Render logic
  const showVideo = (isHost && !!localVideoUrl) || (!isHost && !!incomingStream);

  return (
    <div
      ref={containerRef}
      className="relative flex-1 flex items-center justify-center bg-background overflow-hidden rounded-lg group"
      onMouseMove={handleUserActivity}
      onTouchStart={handleUserActivity}
      onClick={handleUserActivity}
      onMouseLeave={() => setShowControls(false)}
    >
      {videoError && (
        <div className="absolute inset-0 flex items-center justify-center bg-background/90 z-50 text-destructive p-4 text-center">
          <div>
            <h3 className="text-xl font-bold mb-2">Video Error</h3>
            <p>{videoError}</p>
            <button onClick={() => setVideoError(null)} className="mt-4 px-4 py-2 bg-secondary text-secondary-foreground rounded">Close</button>
          </div>
        </div>
      )}

      {/* Host File Input (Always rendered if host, but hidden) */}
      {isHost && (
        <input
          ref={fileInputRef}
          type="file"
          accept="video/*"
          className="hidden"
          onChange={handleFileUpload}
        />
      )}

      {(showVideo || isStreamReady) ? (
        <>
          <video
            ref={videoRef}
            src={isHost ? (localVideoUrl || undefined) : undefined}
            className="w-full h-full object-contain max-h-[calc(100vh-10rem)]"
            onClick={togglePlayback} // Allow click for everyone (Local play/pause for participants)
            playsInline
            muted={false} // Allow audio for everyone. Warning: Muting this player usually mutes the stream too!
            onError={(e) => {
              const err = e.currentTarget.error;
              console.error('[VideoPlayer] Video Error:', err);
              let msg = 'Unknown error';
              if (err?.code === 1) msg = 'Aborted';
              if (err?.code === 2) msg = 'Network Error';
              if (err?.code === 3) msg = 'Decode Error';
              if (err?.code === 4) msg = 'Format Not Supported (Try MP4/H.264)';
              setVideoError(`Playback Failed: ${msg} (${err?.message})`);
            }}
            onLoadedMetadata={() => console.log('[VideoPlayer] Metadata loaded')}
          />

          {/* Custom Control Bar */}
          <ControlBar
            videoRef={videoRef}
            containerRef={containerRef}
            isHost={isHost}
            togglePlayback={togglePlayback}
            showControls={showControls}
            onSelectNewVideo={() => fileInputRef.current?.click()}
            voice={{
              isInVoice,
              isMicOn,
              toggleMute: () => toggleMute(),
              joinVoice: () => joinVoice(),
              startMic: async () => null, // Mock or fetch if needed
              stopMic: () => { },
              volume: 0,
              setPeerVolume: () => { },
              peers: new Map()
            }}
          />
        </>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col items-center gap-6 text-center p-8"
        >
          <div className="w-24 h-24 rounded-full bg-secondary flex items-center justify-center">
            {loading || (!isHost && room?.video_name) ? (
              <Loader2 className="w-10 h-10 text-primary animate-spin" />
            ) : (
              <Film className="w-10 h-10 text-muted-foreground" />
            )}
          </div>

          {isHost && !localVideoUrl && (
            <>
              <div>
                <h3 className="text-lg font-display font-semibold text-foreground mb-1">Upload a Video</h3>
                <p className="text-sm text-muted-foreground">Your video will be streamed to everyone</p>
              </div>
              <button
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-2 px-6 py-3 rounded-lg bg-primary text-primary-foreground font-medium hover:glow-primary transition-all"
              >
                <Upload className="w-4 h-4" />
                Choose File
              </button>
            </>
          )}

          {!isHost && !incomingStream && (
            <div>
              <h3 className="text-lg font-display font-semibold text-foreground mb-1">
                {room?.video_name ? 'Connecting to Stream...' : 'Waiting for Host...'}
              </h3>
              <p className="text-sm text-muted-foreground mb-4">
                {room?.video_name ? `Status: ${rtcStatus}` : 'The host will stream a video'}
              </p>

              {room?.video_name && (
                <button
                  onClick={connectToStream}
                  className="px-4 py-2 rounded-md bg-secondary text-secondary-foreground text-sm hover:bg-secondary/80 transition-colors"
                >
                  Retry Connection
                </button>
              )}
            </div>
          )}
        </motion.div>
      )}
    </div>
  );
}

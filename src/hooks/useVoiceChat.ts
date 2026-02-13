import { useState, useEffect, useRef, useCallback } from 'react';
import { RealtimeChannel } from '@supabase/supabase-js';

export interface VoicePeer {
    id: string; // session_id of the peer
    connection: RTCPeerConnection;
    audioElement: HTMLAudioElement;
}

interface UseVoiceChatProps {
    sessionId: string;
    roomChannel: RealtimeChannel | null;
}

export function useVoiceChat({ sessionId, roomChannel }: UseVoiceChatProps) {
    // const { room, sessionId, roomChannel } = useRoom(); // REMOVED to avoid circular dependency
    const [micStream, setMicStream] = useState<MediaStream | null>(null);
    const [isMicOn, setIsMicOn] = useState(false);
    const [peers, setPeers] = useState<Map<string, VoicePeer>>(new Map());

    // Refs for stable access in callbacks
    const peersRef = useRef<Map<string, VoicePeer>>(new Map());
    const micStreamRef = useRef<MediaStream | null>(null);

    // Update both ref and state for peers
    const updatePeers = (newPeers: Map<string, VoicePeer>) => {
        peersRef.current = newPeers;
        setPeers(new Map(newPeers));
    };

    // Update mic stream ref
    useEffect(() => {
        micStreamRef.current = micStream;
    }, [micStream]);

    // Audio Visualizer State
    const [volume, setVolume] = useState(0);
    const audioContextRef = useRef<AudioContext | null>(null);
    const analyserRef = useRef<AnalyserNode | null>(null);
    const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
    const animationFrameRef = useRef<number>();

    const startVisualizer = (stream: MediaStream) => {
        if (!audioContextRef.current) {
            audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
        }
        const ctx = audioContextRef.current;
        if (ctx.state === 'suspended') {
            ctx.resume();
        }
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        const source = ctx.createMediaStreamSource(stream);
        source.connect(analyser);

        analyserRef.current = analyser;
        sourceRef.current = source;

        const bufferLength = analyser.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);

        const updateVolume = () => {
            if (!analyserRef.current) return;
            analyser.getByteFrequencyData(dataArray);
            let sum = 0;
            for (let i = 0; i < bufferLength; i++) {
                sum += dataArray[i];
            }
            const average = sum / bufferLength;
            setVolume(Math.min(100, (average / 128) * 100));
            animationFrameRef.current = requestAnimationFrame(updateVolume);
        };
        updateVolume();
    };

    const stopVisualizer = () => {
        if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
        if (sourceRef.current) {
            sourceRef.current.disconnect();
            sourceRef.current = null;
        }
        setVolume(0);
    };

    const startMic = useCallback(async () => {
        console.log("[Voice] Requesting mic permission...");
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true,
                },
            });
            console.log("[Voice] Mic permission granted, tracks:", stream.getTracks().length);
            setMicStream(stream);
            setIsMicOn(true);
            startVisualizer(stream);
            return stream;
        } catch (err) {
            console.error("[Voice] Error accessing microphone:", err);
            return null;
        }
    }, []);

    const stopMic = useCallback(() => {
        if (micStream) {
            micStream.getTracks().forEach(track => track.stop());
            setMicStream(null);
            setIsMicOn(false);
            stopVisualizer();
        }
    }, [micStream]);

    const toggleMute = useCallback(() => {
        if (micStream) {
            const audioTrack = micStream.getAudioTracks()[0];
            if (audioTrack) {
                audioTrack.enabled = !audioTrack.enabled;
                setIsMicOn(audioTrack.enabled);
            }
        }
    }, [micStream]);

    const sendVoiceSignal = useCallback(async (type: string, payload: any) => {
        if (!roomChannel) return;
        await roomChannel.send({
            type: 'broadcast',
            event: 'voice-signal',
            payload: { type, sender: sessionId, ...payload }
        });
    }, [roomChannel, sessionId]);

    const createPeerConnection = useCallback((targetId: string, initiator: boolean, stream: MediaStream | null) => {
        const pc = new RTCPeerConnection({
            iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
        });

        // Add local tracks if available
        if (stream) {
            stream.getTracks().forEach(track => pc.addTrack(track, stream));
        }

        // Handle incoming tracks
        pc.ontrack = (event) => {
            const remoteStream = event.streams[0];
            const audio = new Audio();
            audio.srcObject = remoteStream;
            audio.play().catch(e => console.error("Error playing auth:", e));

            const currentPeers = peersRef.current;
            const peer = currentPeers.get(targetId);
            if (peer) {
                peer.audioElement = audio;
                updatePeers(new Map(currentPeers));
            }
        };

        // Handle ICE candidates
        pc.onicecandidate = (event) => {
            if (event.candidate) {
                sendVoiceSignal('candidate', { target: targetId, candidate: event.candidate });
            }
        };

        const peer: VoicePeer = { id: targetId, connection: pc, audioElement: new Audio() };
        const newPeers = new Map(peersRef.current);
        newPeers.set(targetId, peer);
        updatePeers(newPeers);

        return pc;

    }, [sendVoiceSignal]);

    // Handle incoming voice signals
    useEffect(() => {
        if (!roomChannel) return;

        // We use a ref for the listener to avoid re-attaching it constantly
        // But supabase `.on` returns a ref that we can't easily remove without `unsubscribe`.
        // Since `roomChannel` is stable (mostly), we can attach once.
        // We use refs (micStreamRef, peersRef) inside the callback to access latest state.

        const handleVoiceSignal = async (payload: any) => {
            const { type, sender, target, sdp, candidate } = payload.payload;

            if (sender === sessionId) return;

            const currentMicStream = micStreamRef.current;
            // Remove check: if (!currentMicStream && type !== 'join-voice') return;
            // We want to handle offers/signals even if we haven't joined with mic yet (Receive Only)

            // If it's a join-request and we are in voice, we initiate
            if (type === 'join-voice' && currentMicStream) {
                console.log(`[Voice] User ${sender} joined voice. Initiating connection...`);
                // Check if we already have a connection?
                if (peersRef.current.has(sender)) return;

                const pc = createPeerConnection(sender, true, currentMicStream);
                const offer = await pc.createOffer();
                await pc.setLocalDescription(offer);
                sendVoiceSignal('offer', { target: sender, sdp: offer });
            }
            else if (target === sessionId) {
                let pc = peersRef.current.get(sender)?.connection;

                if (type === 'offer') {
                    // Receiver side
                    // Accept offer even if no mic (`currentMicStream` is null)

                    if (!pc) pc = createPeerConnection(sender, false, currentMicStream);
                    await pc.setRemoteDescription(new RTCSessionDescription(sdp));
                    const answer = await pc.createAnswer();
                    await pc.setLocalDescription(answer);
                    sendVoiceSignal('answer', { target: sender, sdp: answer });
                } else if (type === 'answer') {
                    if (pc) await pc.setRemoteDescription(new RTCSessionDescription(sdp));
                } else if (type === 'candidate') {
                    if (pc) await pc.addIceCandidate(new RTCIceCandidate(candidate));
                }
            }
        };

        const subscription = roomChannel.on('broadcast', { event: 'voice-signal' }, handleVoiceSignal);

        // We do NOT return a cleanup that unsubscribes the channel, because RoomContext owns it.
        // We rely on supabase-js handling multiple listeners if we just add one.
        // Ideally we should remove THIS listener on unmount.
        // Supabase v2 RealtimeChannel doesn't expose `off` for specific callbacks easily.
        // Proceeding with the assumption that this effect runs once per room connection.

    }, [roomChannel, sessionId, createPeerConnection, sendVoiceSignal]);
    // Removed micStream from dependency to avoid re-subscription loop. Used Ref instead.

    const joinVoice = useCallback(async () => {
        console.log("[Voice] Join button clicked");

        // Check ref to see if already in voice
        if (micStreamRef.current) {
            console.log("[Voice] Already in voice (ref check)");
            return;
        }

        const stream = await startMic();

        if (stream) {
            console.log("[Voice] Mic started successfully, sending join-voice signal");
            sendVoiceSignal('join-voice', {});
        } else {
            console.error("[Voice] Failed to start mic");
        }
    }, [startMic, sendVoiceSignal]);

    const setPeerVolume = useCallback((peerId: string, volume: number) => {
        const peer = peersRef.current.get(peerId);
        if (peer && peer.audioElement) {
            peer.audioElement.volume = volume;
            // Force update to keep UI in sync if needed, though local state in UI component is usually enough
            // For now, we just rely on the ref update
        }
    }, []);

    return {
        startMic,
        stopMic,
        toggleMute,
        isMicOn,
        joinVoice,
        peers,
        isInVoice: !!micStream,
        volume,
        setPeerVolume
    };
}

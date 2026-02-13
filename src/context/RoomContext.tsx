import React, { createContext, useContext, useState, useCallback, useEffect, useRef, type ReactNode } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { RealtimeChannel } from '@supabase/supabase-js';

import { useVoiceChat } from '@/hooks/useVoiceChat';
import { RTC_CONFIGURATION, BITRATE_CONFIG } from '@/config/webrtcConfig';

export interface Participant {
  id: string;
  session_id: string;
  name: string;
  is_host: boolean;
  is_muted: boolean;
  joined_at: string;
}

export interface ChatMessage {
  id: string;
  session_id: string;
  sender_name: string;
  text: string;
  created_at: string;
}

export interface RoomData {
  id: string;
  room_code: string;
  host_session_id: string;
  video_name: string | null;
  is_playing: boolean;
  current_time_seconds: number;
  last_sync_at: string;
}

interface RoomContextValue {
  room: RoomData | null;
  participants: Participant[];
  messages: ChatMessage[];
  sessionId: string;
  isHost: boolean;
  loading: boolean;
  outgoingStream: MediaStream | null; // For host
  incomingStream: MediaStream | null; // For participant
  rtcStatus: string;
  setOutgoingStream: (stream: MediaStream | null) => void;
  connectToStream: () => void;
  createNewRoom: (hostName: string) => Promise<string | null>;
  joinRoom: (roomCode: string, name: string) => Promise<boolean>;
  leaveRoom: () => Promise<void>;
  sendMessage: (text: string) => Promise<void>;
  toggleMute: () => Promise<void>;
  joinVoice: () => Promise<void>;
  isInVoice: boolean;
  isMicOn: boolean;
  setPlaybackState: (isPlaying: boolean, currentTime: number) => Promise<void>;
  setVideoName: (name: string) => Promise<void>;
  // Sync
  lastSync: { currentTime: number; isPlaying: boolean; timestamp: number } | null;
  broadcastSync: (currentTime: number, isPlaying: boolean) => Promise<void>;
  roomChannel: RealtimeChannel | null;
}

const RoomContext = createContext<RoomContextValue | null>(null);

// Helper to generate UUIDs even in non-secure contexts
function generateUUID(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  // Fallback for non-secure contexts (http://IP:PORT)
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
    var r = Math.random() * 16 | 0, v = c == 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

// Persistent session ID per browser tab
function getSessionId(): string {
  let sid = sessionStorage.getItem('wp_session_id');
  if (!sid) {
    sid = generateUUID();
    sessionStorage.setItem('wp_session_id', sid);
  }
  return sid;
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

export function RoomProvider({ children }: { children: ReactNode }) {
  const sessionId = useRef(getSessionId()).current;
  const [room, setRoom] = useState<RoomData | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [roomChannel, setRoomChannel] = useState<RealtimeChannel | null>(null); // State for channel

  // Voice Chat Hook - Pass dependencies
  const voice = useVoiceChat({ sessionId, roomChannel });

  // WebRTC State
  const [outgoingStream, setOutgoingStream] = useState<MediaStream | null>(null);
  const outgoingStreamRef = useRef<MediaStream | null>(null); // Ref for access in stable callbacks
  const [incomingStream, setIncomingStream] = useState<MediaStream | null>(null);
  // Sync State
  const [lastSync, setLastSync] = useState<{ currentTime: number; isPlaying: boolean; timestamp: number } | null>(null);

  const [rtcStatus, setRtcStatus] = useState<string>('Idle');
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const hostPeerRef = useRef<RTCPeerConnection | null>(null); // For participants to connect to host

  const isHost = room?.host_session_id === sessionId;

  // Restore session on mount
  useEffect(() => {
    const checkSession = async () => {
      const savedRoomCode = sessionStorage.getItem('wp_active_room');
      if (savedRoomCode && !room) {
        console.log('[Room] Found active session, attempting rejoin:', savedRoomCode);
        setLoading(true);

        const { data: roomData, error } = await supabase
          .from('rooms')
          .select('*')
          .eq('room_code', savedRoomCode)
          .single();

        if (roomData && !error) {
          // Check if we are still a participant?
          const { data: participant } = await supabase
            .from('participants')
            .select('*')
            .eq('room_id', roomData.id)
            .eq('session_id', sessionId)
            .single();

          if (participant) {
            console.log('[Room] Rejoined successfully as', participant.name);
            setRoom(roomData as RoomData);
          } else {
            // We were kicked or session expired?
            // Option: Auto-rejoin as "returned user" or just clear session
            console.log('[Room] Session found but participant entry missing. Clearing session.');
            sessionStorage.removeItem('wp_active_room');
          }
        } else {
          sessionStorage.removeItem('wp_active_room');
        }
        setLoading(false);
      }
    };
    checkSession();
  }, []);

  // Sync ref with state
  useEffect(() => {
    outgoingStreamRef.current = outgoingStream;
  }, [outgoingStream]);

  // WebRTC Config
  const rtcConfig = RTC_CONFIGURATION;



  // Broadcast signaling (Offer, Answer, ICE, New Peer)
  const channelRef = useRef<RealtimeChannel | null>(null);

  // Keep ref in sync with state for event handlers if needed, 
  // though we mostly use state now. But broadcastSignal uses ref.
  useEffect(() => {
    channelRef.current = roomChannel;
  }, [roomChannel]);

  const broadcastSignal = async (payload: any) => {
    if (!channelRef.current) {
      console.error('[Realtime] No active channel to send signal');
      return;
    }
    // ... rest of function using channelRef.current
    console.log(`[Realtime] Sending signal: ${payload.type} to ${payload.target || 'ALL'}`);
    const resp = await channelRef.current.send({
      type: 'broadcast',
      event: 'signal',
      payload: { ...payload, sender: sessionId },
    });
    if (resp !== 'ok') console.error('[Realtime] Broadcast failed:', resp);
  };

  const broadcastSync = async (currentTime: number, isPlaying: boolean) => {
    if (!channelRef.current) return;
    // Use efficient fire-and-forget for sync
    await channelRef.current.send({
      type: 'broadcast',
      event: 'signal',
      payload: { type: 'sync', currentTime, isPlaying, sender: sessionId },
    });
  };

  // Initialize WebRTC for Host (when a participant asks to join stream)
  const handleJoinRequest = async (participantId: string) => {
    const stream = outgoingStreamRef.current;
    if (!stream) {
      console.warn('[WebRTC] Join request received but no outgoing stream ready.');
      return;
    }
    console.log('[WebRTC] Handling join request from:', participantId);

    // Close existing connection if any
    if (peersRef.current.has(participantId)) {
      peersRef.current.get(participantId)?.close();
    }

    const pc = new RTCPeerConnection(rtcConfig);
    peersRef.current.set(participantId, pc);

    // Add local stream tracks with bitrate limits if possible
    stream.getTracks().forEach(track => {
      const sender = pc.addTrack(track, stream);
      if (track.kind === 'video') {
        // Apply bitrate limit
        const params = sender.getParameters();
        if (!params.encodings) params.encodings = [{}];
        params.encodings[0].maxBitrate = BITRATE_CONFIG.maxBitrate;
        sender.setParameters(params).catch(e => console.warn('[WebRTC] Failed to set bitrate parms:', e));
      }
    });

    // ICE Candidates
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        broadcastSignal({ type: 'ice-candidate', candidate: event.candidate, target: participantId });
      }
    };

    pc.onconnectionstatechange = () => {
      console.log(`[WebRTC] Host connection to ${participantId}: ${pc.connectionState}`);
      if (pc.connectionState === 'failed') {
        console.warn('[WebRTC] Connection failed, attempting ICE restart...');
        pc.restartIce();
      }
    };
    pc.oniceconnectionstatechange = () => {
      console.log(`[WebRTC] Host ICE connection to ${participantId}: ${pc.iceConnectionState}`);
      if (pc.iceConnectionState === 'failed' || pc.iceConnectionState === 'disconnected') {
        console.warn(`[WebRTC] ICE ${pc.iceConnectionState}, attempting restart...`);
        pc.restartIce();
      }
    };

    // Create Offer
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    broadcastSignal({ type: 'offer', sdp: offer, target: participantId });
  };

  // Initialize WebRTC for Participant (when receiving an offer)
  const handleOffer = async (sdp: RTCSessionDescriptionInit, senderId: string) => {
    setRtcStatus('Received Offer');
    console.log('[WebRTC] Received offer from host');

    if (hostPeerRef.current) {
      hostPeerRef.current.close();
    }

    const pc = new RTCPeerConnection(rtcConfig);
    hostPeerRef.current = pc;

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        broadcastSignal({ type: 'ice-candidate', candidate: event.candidate, target: senderId });
      }
    };

    pc.ontrack = (event) => {
      console.log('[WebRTC] Received track:', event.streams[0]);
      setIncomingStream(event.streams[0]);
      setRtcStatus('Stream Received');
    };

    pc.onconnectionstatechange = () => {
      setRtcStatus(`Connection: ${pc.connectionState}`);
    };
    pc.oniceconnectionstatechange = () => {
      console.log(`[WebRTC] Participant ICE connection: ${pc.iceConnectionState}`);
      setRtcStatus(`ICE: ${pc.iceConnectionState}`);
    };

    await pc.setRemoteDescription(new RTCSessionDescription(sdp));
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    broadcastSignal({ type: 'answer', sdp: answer, target: senderId });
    setRtcStatus('Sent Answer');
  };

  const handleAnswer = async (sdp: RTCSessionDescriptionInit, senderId: string) => {
    const pc = peersRef.current.get(senderId);
    if (pc) {
      await pc.setRemoteDescription(new RTCSessionDescription(sdp));
    }
  };

  const handleIceCandidate = async (candidate: RTCIceCandidateInit, senderId: string) => {
    if (isHost) {
      const pc = peersRef.current.get(senderId);
      if (pc) await pc.addIceCandidate(new RTCIceCandidate(candidate));
    } else {
      if (hostPeerRef.current) await hostPeerRef.current.addIceCandidate(new RTCIceCandidate(candidate));
    }
  };

  // Subscribe to realtime changes when in a room
  useEffect(() => {
    if (!room) return;
    const roomId = room.id;

    console.log('[Realtime] Subscribing to room channel:', roomId);

    // Fetch initial participants & messages
    const fetchInitial = async () => {
      const [pRes, mRes] = await Promise.all([
        supabase.from('participants').select('*').eq('room_id', roomId).order('joined_at'),
        supabase.from('messages').select('*').eq('room_id', roomId).order('created_at').limit(200),
      ]);
      if (pRes.data) setParticipants(pRes.data as Participant[]);
      if (mRes.data) setMessages(mRes.data as ChatMessage[]);
    };
    fetchInitial();

    // Realtime subscriptions
    const channel = supabase
      .channel(`room-${roomId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'participants', filter: `room_id=eq.${roomId}` }, (payload) => {
        if (payload.eventType === 'INSERT') {
          setParticipants((prev) => [...prev, payload.new as Participant]);
        } else if (payload.eventType === 'UPDATE') {
          setParticipants((prev) => prev.map((p) => (p.id === (payload.new as Participant).id ? (payload.new as Participant) : p)));
        } else if (payload.eventType === 'DELETE') {
          setParticipants((prev) => prev.filter((p) => p.id !== (payload.old as any).id));
        }
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `room_id=eq.${roomId}` }, (payload) => {
        setMessages((prev) => [...prev, payload.new as ChatMessage]);
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'rooms', filter: `id=eq.${roomId}` }, (payload) => {
        setRoom((prev) => (prev ? { ...prev, ...(payload.new as RoomData) } : prev));
      })
      .on('broadcast', { event: 'signal' }, (payload) => {
        // console.log('[Realtime] Signal received:', payload.payload.type, 'from', payload.payload.sender);
        const { type, target, sender, sdp, candidate, currentTime, isPlaying } = payload.payload;

        if (sender === sessionId) return; // Ignore own signals

        if (type === 'sync') {
          // Only participants listen to host sync
          if (!isHost && sender === room?.host_session_id) {
            setLastSync({ currentTime, isPlaying, timestamp: Date.now() });
          }
        }
        else if (target === sessionId || (type === 'join-request' && isHost)) {
          if (type === 'join-request' && isHost) handleJoinRequest(sender);
          else if (type === 'offer' && !isHost) handleOffer(sdp, sender);
          else if (type === 'answer' && isHost) handleAnswer(sdp, sender);
          else if (type === 'ice-candidate') handleIceCandidate(candidate, sender);
        } else {
          // console.log('[Realtime] Ignoring signal (not for me)');
        }
      })
      .subscribe((status, err) => {
        console.log(`[Realtime] Subscription status for room-${roomId}:`, status);
        if (status === 'SUBSCRIBED') {
          // console.log('[Realtime] Subscribed to signaling channel');
        }
        if (err) console.error('[Realtime] Subscription error:', err);
      });



    channelRef.current = channel;
    setRoomChannel(channel);

    return () => {
      console.log('[Realtime] Unsubscribing channel');
      supabase.removeChannel(channel);
      channelRef.current = null;
      // Cleanup WebRTC
      peersRef.current.forEach(pc => pc.close());
      peersRef.current.clear();
      if (hostPeerRef.current) hostPeerRef.current.close();
    };
  }, [room?.id, isHost]); // REMOVED outgoingStream!

  // Trigger stream request when video changes
  useEffect(() => {
    if (!isHost && room?.video_name) {
      console.log('[WebRTC] Video available, requesting stream...');
      setRtcStatus('Requesting Stream...');
      // Small delay to ensure host is ready
      const timer = setTimeout(() => {
        if (channelRef.current) {
          channelRef.current.send({
            type: 'broadcast',
            event: 'signal',
            payload: { type: 'join-request', sender: sessionId },
          });
          setRtcStatus('Sent Join Request');
        }
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [room?.video_name, isHost, sessionId]);

  const connectToStream = useCallback(() => {
    if (!channelRef.current) {
      console.warn('[Realtime] Cannot request stream: No active channel');
      return;
    }
    setRtcStatus('Manually Requesting...');
    channelRef.current.send({
      type: 'broadcast',
      event: 'signal',
      payload: { type: 'join-request', sender: sessionId },
    });
  }, [sessionId]);


  const createNewRoom = useCallback(async (hostName: string): Promise<string | null> => {
    setLoading(true);
    const roomCode = generateRoomCode();
    const { data: roomData, error: roomErr } = await supabase
      .from('rooms')
      .insert({ room_code: roomCode, host_session_id: sessionId })
      .select()
      .single();

    if (roomErr || !roomData) { setLoading(false); return null; }

    await supabase.from('participants').insert({
      room_id: roomData.id,
      session_id: sessionId,
      name: hostName,
      is_host: true,
      is_muted: false,
    });

    setRoom(roomData as RoomData);
    sessionStorage.setItem('wp_active_room', roomCode);
    setLoading(false);
    return roomCode;
  }, [sessionId]);

  const joinRoom = useCallback(async (roomCode: string, name: string): Promise<boolean> => {
    setLoading(true);
    const { data: roomData, error } = await supabase
      .from('rooms')
      .select('*')
      .eq('room_code', roomCode.toUpperCase())
      .single();

    if (error || !roomData) { setLoading(false); return false; }

    // Check participant count
    const { count } = await supabase
      .from('participants')
      .select('*', { count: 'exact', head: true })
      .eq('room_id', roomData.id);

    if ((count ?? 0) >= 6) { setLoading(false); return false; }

    await supabase.from('participants').insert({
      room_id: roomData.id,
      session_id: sessionId,
      name,
      is_host: false,
      is_muted: true,
    });

    setRoom(roomData as RoomData);
    sessionStorage.setItem('wp_active_room', roomData.room_code);
    setLoading(false);
    return true;
  }, [sessionId]);

  const leaveRoom = useCallback(async () => {
    if (!room) return;
    await supabase.from('participants').delete().eq('room_id', room.id).eq('session_id', sessionId);

    // If host leaves, clean up room
    if (isHost) {
      await supabase.from('messages').delete().eq('room_id', room.id);
      await supabase.from('participants').delete().eq('room_id', room.id);
      await supabase.from('rooms').delete().eq('id', room.id);
    }

    setRoom(null);
    setParticipants([]);
    setMessages([]);
    setIncomingStream(null);
    setOutgoingStream(null);
    setLastSync(null);
    sessionStorage.removeItem('wp_active_room');
  }, [room, sessionId, isHost]);

  const sendMessage = useCallback(async (text: string) => {
    if (!room) return;
    const me = participants.find((p) => p.session_id === sessionId);
    await supabase.from('messages').insert({
      room_id: room.id,
      session_id: sessionId,
      sender_name: me?.name ?? 'Unknown',
      text,
    });
  }, [room, sessionId, participants]);

  const toggleMuteDB = useCallback(async () => {
    if (!room) return;
    const me = participants.find((p) => p.session_id === sessionId);
    if (!me) return;
    await supabase.from('participants').update({ is_muted: !me.is_muted }).eq('id', me.id);
  }, [room, sessionId, participants]);

  const setPlaybackState = useCallback(async (isPlaying: boolean, currentTime: number) => {
    if (!room) return;
    await supabase.from('rooms').update({
      is_playing: isPlaying,
      current_time_seconds: currentTime,
      last_sync_at: new Date().toISOString(),
    }).eq('id', room.id);
  }, [room]);

  const setVideoName = useCallback(async (name: string) => {
    if (!room) return;
    await supabase.from('rooms').update({ video_name: name }).eq('id', room.id);
  }, [room]);

  // Combined toggle mute
  const handleToggleMute = async () => {
    voice.toggleMute();
    await toggleMuteDB();
  };

  // Combined join voice (ensures DB state reflects unmuted if needed, though default might be unmuted)
  const handleJoinVoice = async () => {
    await voice.joinVoice();
    // Also ensure we are unmuted in DB?
    const me = participants.find((p) => p.session_id === sessionId);
    if (me && me.is_muted) {
      await toggleMuteDB();
    }
  };

  return (
    <RoomContext.Provider
      value={{
        room,
        participants,
        messages,
        sessionId,
        isHost,
        loading,
        outgoingStream,
        incomingStream,
        rtcStatus,
        setOutgoingStream,
        connectToStream,
        createNewRoom,
        joinRoom,
        leaveRoom,
        sendMessage,
        setPlaybackState,
        setVideoName,
        lastSync,
        broadcastSync,
        roomChannel,
        ...voice,
        toggleMute: handleToggleMute, // Override voice.toggleMute
        joinVoice: handleJoinVoice, // Override voice.joinVoice
        isInVoice: voice.isInVoice // Explicitly add specific properties if spread doesn't handle them for some reason, though spread should work if they are enumerable.
        // Actually, explicit overrides after spread ensure we use our wrapper.
      }}
    >
      {children}
    </RoomContext.Provider>
  );
}

export function useRoom() {
  const ctx = useContext(RoomContext);
  if (!ctx) throw new Error('useRoom must be used within RoomProvider');
  return ctx;
}

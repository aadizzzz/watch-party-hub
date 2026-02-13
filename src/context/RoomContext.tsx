import React, { createContext, useContext, useState, useCallback, useEffect, useRef, type ReactNode } from 'react';
import { supabase } from '@/integrations/supabase/client';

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
  createNewRoom: (hostName: string) => Promise<string | null>;
  joinRoom: (roomCode: string, name: string) => Promise<boolean>;
  leaveRoom: () => Promise<void>;
  sendMessage: (text: string) => Promise<void>;
  toggleMute: () => Promise<void>;
  setPlaybackState: (isPlaying: boolean, currentTime: number) => Promise<void>;
  setVideoName: (name: string) => Promise<void>;
}

const RoomContext = createContext<RoomContextValue | null>(null);

// Persistent session ID per browser tab
function getSessionId(): string {
  let sid = sessionStorage.getItem('wp_session_id');
  if (!sid) {
    sid = crypto.randomUUID();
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

  const isHost = room?.host_session_id === sessionId;

  // Subscribe to realtime changes when in a room
  useEffect(() => {
    if (!room) return;
    const roomId = room.id;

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
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [room?.id]);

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

  const toggleMute = useCallback(async () => {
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

  return (
    <RoomContext.Provider
      value={{
        room,
        participants,
        messages,
        sessionId,
        isHost,
        loading,
        createNewRoom,
        joinRoom,
        leaveRoom,
        sendMessage,
        toggleMute,
        setPlaybackState,
        setVideoName,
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

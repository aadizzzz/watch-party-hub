import React, { createContext, useContext, useReducer, useCallback, type ReactNode } from 'react';
import {
  type RoomState,
  type ChatMessage,
  createRoom,
  addParticipant,
  removeParticipant,
  createMessage,
} from '@/services/roomService';

interface RoomContextValue {
  room: RoomState | null;
  currentUserId: string | null;
  createNewRoom: (hostName: string) => void;
  joinRoom: (roomCode: string, name: string) => boolean;
  leaveRoom: () => void;
  sendMessage: (text: string) => void;
  toggleMute: () => void;
  setPlaybackState: (isPlaying: boolean, currentTime: number) => void;
  setVideoFile: (url: string, name: string) => void;
}

type RoomAction =
  | { type: 'SET_ROOM'; room: RoomState; userId: string }
  | { type: 'CLEAR_ROOM' }
  | { type: 'ADD_MESSAGE'; message: ChatMessage }
  | { type: 'TOGGLE_MUTE'; userId: string }
  | { type: 'SET_PLAYBACK'; isPlaying: boolean; currentTime: number }
  | { type: 'SET_VIDEO'; url: string; name: string }
  | { type: 'ADD_PARTICIPANT'; room: RoomState }
  | { type: 'REMOVE_PARTICIPANT'; room: RoomState };

interface State {
  room: RoomState | null;
  currentUserId: string | null;
}

function reducer(state: State, action: RoomAction): State {
  switch (action.type) {
    case 'SET_ROOM':
      return { room: action.room, currentUserId: action.userId };
    case 'CLEAR_ROOM':
      return { room: null, currentUserId: null };
    case 'ADD_MESSAGE':
      return state.room
        ? { ...state, room: { ...state.room, messages: [...state.room.messages, action.message] } }
        : state;
    case 'TOGGLE_MUTE':
      return state.room
        ? {
            ...state,
            room: {
              ...state.room,
              participants: state.room.participants.map((p) =>
                p.id === action.userId ? { ...p, isMuted: !p.isMuted } : p
              ),
            },
          }
        : state;
    case 'SET_PLAYBACK':
      return state.room
        ? {
            ...state,
            room: {
              ...state.room,
              playbackState: { isPlaying: action.isPlaying, currentTime: action.currentTime, lastSyncAt: Date.now() },
            },
          }
        : state;
    case 'SET_VIDEO':
      return state.room
        ? { ...state, room: { ...state.room, videoFile: action.url, videoName: action.name } }
        : state;
    case 'ADD_PARTICIPANT':
    case 'REMOVE_PARTICIPANT':
      return { ...state, room: action.room };
    default:
      return state;
  }
}

const RoomContext = createContext<RoomContextValue | null>(null);

// Store rooms in memory for demo (simulates server)
const roomStore = new Map<string, RoomState>();

export function RoomProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, { room: null, currentUserId: null });

  const createNewRoom = useCallback((hostName: string) => {
    const room = createRoom(hostName);
    roomStore.set(room.roomCode, room);
    dispatch({ type: 'SET_ROOM', room, userId: room.participants[0].id });
  }, []);

  const joinRoom = useCallback((roomCode: string, name: string): boolean => {
    const existing = roomStore.get(roomCode.toUpperCase());
    if (!existing) return false;
    if (existing.participants.length >= 6) return false;
    const { room, participantId } = addParticipant(existing, name);
    roomStore.set(roomCode.toUpperCase(), room);
    dispatch({ type: 'SET_ROOM', room, userId: participantId });
    return true;
  }, []);

  const leaveRoom = useCallback(() => {
    if (state.room && state.currentUserId) {
      const updated = removeParticipant(state.room, state.currentUserId);
      if (updated.participants.length === 0) {
        roomStore.delete(state.room.roomCode);
      } else {
        roomStore.set(state.room.roomCode, updated);
      }
    }
    dispatch({ type: 'CLEAR_ROOM' });
  }, [state.room, state.currentUserId]);

  const sendMessage = useCallback(
    (text: string) => {
      if (!state.room || !state.currentUserId) return;
      const sender = state.room.participants.find((p) => p.id === state.currentUserId);
      if (!sender) return;
      const message = createMessage(state.currentUserId, sender.name, text);
      dispatch({ type: 'ADD_MESSAGE', message });
    },
    [state.room, state.currentUserId]
  );

  const toggleMute = useCallback(() => {
    if (state.currentUserId) {
      dispatch({ type: 'TOGGLE_MUTE', userId: state.currentUserId });
    }
  }, [state.currentUserId]);

  const setPlaybackState = useCallback((isPlaying: boolean, currentTime: number) => {
    dispatch({ type: 'SET_PLAYBACK', isPlaying, currentTime });
  }, []);

  const setVideoFile = useCallback((url: string, name: string) => {
    dispatch({ type: 'SET_VIDEO', url, name });
  }, []);

  return (
    <RoomContext.Provider
      value={{
        room: state.room,
        currentUserId: state.currentUserId,
        createNewRoom,
        joinRoom,
        leaveRoom,
        sendMessage,
        toggleMute,
        setPlaybackState,
        setVideoFile,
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

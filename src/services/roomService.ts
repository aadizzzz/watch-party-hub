/**
 * Room Service - Manages room state in-memory (client-side mock).
 * Will be replaced with Socket.io + backend calls when Cloud is enabled.
 */

export interface Participant {
  id: string;
  name: string;
  isHost: boolean;
  isMuted: boolean;
  joinedAt: number;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: number;
}

export interface RoomState {
  roomId: string;
  roomCode: string;
  participants: Participant[];
  messages: ChatMessage[];
  playbackState: {
    isPlaying: boolean;
    currentTime: number;
    lastSyncAt: number;
  };
  videoFile: string | null;
  videoName: string | null;
}

/** Generate a short room code */
export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

/** Generate a unique ID */
export function generateId(): string {
  return Math.random().toString(36).substring(2, 11);
}

/** Create initial room state */
export function createRoom(hostName: string): RoomState {
  const hostId = generateId();
  return {
    roomId: generateId(),
    roomCode: generateRoomCode(),
    participants: [
      {
        id: hostId,
        name: hostName,
        isHost: true,
        isMuted: false,
        joinedAt: Date.now(),
      },
    ],
    messages: [],
    playbackState: {
      isPlaying: false,
      currentTime: 0,
      lastSyncAt: Date.now(),
    },
    videoFile: null,
    videoName: null,
  };
}

/** Add a participant to the room */
export function addParticipant(room: RoomState, name: string): { room: RoomState; participantId: string } {
  const participantId = generateId();
  const newParticipant: Participant = {
    id: participantId,
    name,
    isHost: false,
    isMuted: true,
    joinedAt: Date.now(),
  };
  return {
    room: { ...room, participants: [...room.participants, newParticipant] },
    participantId,
  };
}

/** Remove a participant */
export function removeParticipant(room: RoomState, participantId: string): RoomState {
  return {
    ...room,
    participants: room.participants.filter((p) => p.id !== participantId),
  };
}

/** Create a chat message */
export function createMessage(senderId: string, senderName: string, text: string): ChatMessage {
  return {
    id: generateId(),
    senderId,
    senderName,
    text,
    timestamp: Date.now(),
  };
}

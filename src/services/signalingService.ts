/**
 * Signaling Service - WebRTC signaling placeholder.
 * Will use Socket.io for offer/answer/ICE candidate exchange.
 * 
 * Architecture:
 * - Each peer creates RTCPeerConnection
 * - Offers/answers exchanged via signaling (Socket.io)
 * - ICE candidates trickled through signaling
 * 
 * STUN/TURN config hooks for production deployment.
 */

export interface SignalingConfig {
  stunServers: string[];
  turnServers: {
    urls: string;
    username?: string;
    credential?: string;
  }[];
}

/** Default STUN/TURN configuration - replace with production servers */
export const defaultSignalingConfig: SignalingConfig = {
  stunServers: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'],
  turnServers: [
    // Add TURN servers for production:
    // { urls: 'turn:your-turn-server.com:3478', username: 'user', credential: 'pass' }
  ],
};

/** Get ICE server configuration for RTCPeerConnection */
export function getIceServers(config: SignalingConfig = defaultSignalingConfig): RTCIceServer[] {
  const servers: RTCIceServer[] = config.stunServers.map((url) => ({ urls: url }));
  config.turnServers.forEach((turn) => {
    servers.push({
      urls: turn.urls,
      username: turn.username,
      credential: turn.credential,
    });
  });
  return servers;
}

/**
 * Placeholder signaling events for Socket.io integration:
 * - 'webrtc:offer' - SDP offer from initiator
 * - 'webrtc:answer' - SDP answer from responder
 * - 'webrtc:ice-candidate' - ICE candidate trickle
 * - 'webrtc:peer-joined' - New peer ready for connection
 * - 'webrtc:peer-left' - Peer disconnected
 */
export const SIGNALING_EVENTS = {
  OFFER: 'webrtc:offer',
  ANSWER: 'webrtc:answer',
  ICE_CANDIDATE: 'webrtc:ice-candidate',
  PEER_JOINED: 'webrtc:peer-joined',
  PEER_LEFT: 'webrtc:peer-left',
} as const;

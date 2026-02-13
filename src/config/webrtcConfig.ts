export const RTC_CONFIGURATION: RTCConfiguration = {
    iceServers: [
        {
            urls: 'stun:stun.l.google.com:19302',
        },
        {
            urls: 'turn:openrelay.metered.ca:80',
            username: 'openrelayproject',
            credential: 'openrelayproject',
        },
    ],
    iceCandidatePoolSize: 2,
};

export const VIDEO_CONSTRAINTS = {
    width: { ideal: 1920, max: 1920 },
    height: { ideal: 1080, max: 1080 },
    frameRate: { ideal: 30, max: 30 },
};

// Bitrate limits in bits per second
export const BITRATE_CONFIG = {
    startBitrate: 2500000, // 2.5 Mbps start
    maxBitrate: 6000000,   // 6.0 Mbps max (Targeting 1080p)
    minBitrate: 500000,    // 500 Kbps min fallback
};

export const DEBUG_FLAGS = {
    logConnectionState: true,
    logIceState: true,
};

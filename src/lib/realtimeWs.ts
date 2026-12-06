type WsPacketHandler = (packet: Record<string, unknown>) => void;

let socket: WebSocket | null = null;
let currentToken: string | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let pingTimer: ReturnType<typeof setInterval> | null = null;
let intentionalClose = false;
const listeners = new Set<WsPacketHandler>();

let sharedAudioCtx: AudioContext | null = null;

export function getSharedAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state !== 'running') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function unlockSharedAudioContext(): void {
  const ctx = getSharedAudioContext();
  if (ctx && ctx.state !== 'running') {
    ctx.resume().catch(() => {});
  }
}

export function connectRealtimeWs(token: string | null): void {
  if (typeof window === 'undefined' || !token) return;
  if (socket && currentToken === token && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) {
    return;
  }

  disconnectRealtimeWs();
  intentionalClose = false;
  currentToken = token;

  const openSocket = () => {
    if (intentionalClose || !currentToken) return;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws?token=${encodeURIComponent(currentToken)}`;
    try {
      const ws = new WebSocket(url);
      socket = ws;

      ws.onopen = () => {
        if (pingTimer) clearInterval(pingTimer);
        pingTimer = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'ping' }));
          }
        }, 20000);
      };

      ws.onmessage = (ev) => {
        try {
          const parsed = JSON.parse(String(ev.data)) as Record<string, unknown>;
          listeners.forEach((fn) => fn(parsed));
        } catch {
          // ignore malformed packet
        }
      };

      ws.onclose = () => {
        if (pingTimer) {
          clearInterval(pingTimer);
          pingTimer = null;
        }
        if (socket === ws) socket = null;
        if (!intentionalClose) {
          if (reconnectTimer) clearTimeout(reconnectTimer);
          reconnectTimer = setTimeout(openSocket, 1800);
        }
      };

      ws.onerror = () => {
        // onclose handles reconnect
      };
    } catch {
      if (!intentionalClose) {
        reconnectTimer = setTimeout(openSocket, 2500);
      }
    }
  };

  openSocket();
}

export function disconnectRealtimeWs(): void {
  intentionalClose = true;
  currentToken = null;
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  if (pingTimer) {
    clearInterval(pingTimer);
    pingTimer = null;
  }
  if (socket) {
    try {
      socket.close();
    } catch {
      // ignore
    }
    socket = null;
  }
}

export function subscribeRealtimeWs(handler: WsPacketHandler): () => void {
  listeners.add(handler);
  return () => {
    listeners.delete(handler);
  };
}

export function sendWsPacket(packet: Record<string, unknown>): boolean {
  if (socket && socket.readyState === WebSocket.OPEN) {
    try {
      socket.send(JSON.stringify(packet));
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

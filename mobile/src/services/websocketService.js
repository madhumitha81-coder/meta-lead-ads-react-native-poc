// WebSocket Singleton Service
// Using a singleton pattern ensures a single WebSocket connection is maintained
// for the entire app lifetime, regardless of component mount/unmount cycles.
// This prevents duplicate connections and memory leaks.

const HEARTBEAT_INTERVAL_MS = 25000; // Send a ping every 25 seconds to keep mobile connections alive

class WebSocketService {
  constructor() {
    this.socket = null;
    this.listeners = [];
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 10;
    this.maxReconnectDelay = 30000; // 30 seconds
    this.heartbeatTimer = null;
    this.isIntentionallyClosed = false;
    this.url = null;
  }

  /**
   * Connects to the WebSocket server at the given URL.
   * Safe to call multiple times — will not open a duplicate connection
   * if already connected.
   *
   * @param {string} url - The WebSocket URL, e.g. ws://10.0.2.2:3000
   */
  connect(url) {
    this.url = url;
    this.isIntentionallyClosed = false;

    // Avoid opening a duplicate connection
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      console.log('[WS] Already connected, skipping reconnect.');
      return;
    }

    console.log(`[WS] Connecting to ${url}...`);
    this.socket = new WebSocket(url);

    this.socket.onopen = () => {
      console.log('[WS] Connection established ✅');
      this.reconnectAttempts = 0;
      this._notifyListeners({ type: 'CONNECTION_STATUS', connected: true });
      this._startHeartbeat();
    };

    this.socket.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);

        // Filter out internal PONG responses — no need to bubble these up
        if (data.type === 'PONG') return;

        console.log('[WS] Message received:', data.type);
        this._notifyListeners(data);
      } catch (err) {
        console.error('[WS] Failed to parse message:', err);
      }
    };

    this.socket.onclose = (event) => {
      console.log(`[WS] Connection closed (code: ${event.code})`);
      this._stopHeartbeat();
      this._notifyListeners({ type: 'CONNECTION_STATUS', connected: false });

      if (!this.isIntentionallyClosed) {
        this._scheduleReconnect();
      }
    };

    this.socket.onerror = (error) => {
      console.error('[WS] Error:', error.message || error);
      // onclose will be called automatically after an error — reconnect is handled there
    };
  }

  /**
   * Intentionally closes the WebSocket connection and stops reconnection.
   * Call this when the user logs out or the app is fully unmounted.
   */
  disconnect() {
    this.isIntentionallyClosed = true;
    this._stopHeartbeat();
    if (this.socket) {
      this.socket.close();
      this.socket = null;
    }
    console.log('[WS] Disconnected intentionally.');
  }

  /**
   * Registers a callback to be called whenever a message arrives.
   * @param {function} callback - Function receiving the parsed message object.
   */
  addListener(callback) {
    this.listeners.push(callback);
  }

  /**
   * Removes a previously registered callback.
   * Always call this in your component's cleanup (useEffect return) to avoid leaks.
   * @param {function} callback - The same function reference passed to addListener.
   */
  removeListener(callback) {
    this.listeners = this.listeners.filter((cb) => cb !== callback);
  }

  // ── Private helpers ──────────────────────────────────────────────────────────

  _notifyListeners(data) {
    this.listeners.forEach((cb) => cb(data));
  }

  _scheduleReconnect() {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.warn('[WS] Max reconnect attempts reached. Giving up.');
      return;
    }

    // Exponential backoff: 1s, 2s, 4s, 8s, 16s ... capped at maxReconnectDelay
    const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), this.maxReconnectDelay);
    this.reconnectAttempts++;

    console.log(`[WS] Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts})...`);
    setTimeout(() => {
      if (!this.isIntentionallyClosed) {
        this.connect(this.url);
      }
    }, delay);
  }

  _startHeartbeat() {
    this._stopHeartbeat();
    this.heartbeatTimer = setInterval(() => {
      if (this.socket && this.socket.readyState === WebSocket.OPEN) {
        this.socket.send(JSON.stringify({ type: 'PING' }));
      }
    }, HEARTBEAT_INTERVAL_MS);
  }

  _stopHeartbeat() {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }
}

// Export a single shared instance for the whole app
const wsService = new WebSocketService();
export default wsService;

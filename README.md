# meta-lead-ads-react-native-poc

Real-time Proof of Concept (PoC) that captures **Meta Lead Ads** form submissions via a Meta Webhook, retrieves the full lead details from the **Meta Graph API**, and pushes them instantaneously over **WebSockets** to a **React Native (Expo)** mobile app.

---

## Architecture & How It Works

```text
Meta Lead Ad Form (or Meta Lead Ads Testing Tool)
        │
        │  1. POST /webhook  (lightweight payload with leadgen_id)
        ▼
Backend Server (Node.js + Express)  ──►  2. Responds immediately: 200 "EVENT_RECEIVED"
        │
        │  3. GET https://graph.facebook.com/{GRAPH_API_VERSION}/{leadgen_id}?access_token=...
        ▼
Meta Graph API
        │
        │  4. Returns full lead field_data (full_name, email, phone_number, created_time)
        ▼
WebSocket Server (ws on same HTTP server)
        │
        │  5. Broadcasts { type: "NEW_LEAD", lead: { ... } }
        ▼
React Native App (Expo — LeadsScreen)
        └─ Updates live FlatList in real time with slide/fade animation & "NEW" badge
```

### Key Components

#### Backend (`backend/`)
- **`server.js`**: Starts an HTTP server wrapping Express and attaches a `ws` WebSocket server to the same port (`3000` by default). Exposes `/webhook` and `/health`.
- **`routes/webhook.js`**:
  - `GET /webhook`: Handles Meta Webhook subscription verification (`hub.mode === 'subscribe'` and `hub.verify_token === VERIFY_TOKEN`, returning `hub.challenge`).
  - `POST /webhook`: Validates `body.object === 'page'`, immediately responds with `EVENT_RECEIVED` (so Meta does not time out and retry), iterates through `leadgen` changes, fetches full lead details via `fetchLead(leadgenId)`, and broadcasts `{ type: 'NEW_LEAD', lead }` to all connected WebSocket clients.
- **`services/graphApi.js`**: Calls `GET https://graph.facebook.com/{GRAPH_API_VERSION}/{leadgenId}` with `PAGE_ACCESS_TOKEN`, flattens Meta's `field_data` array (`[{ name, values }]`) into a normalized `{ id, createdTime, name, email, phone, rawFields }` object.
- **`services/websocket.js`**: Initializes `WebSocket.Server`, sends `{ type: 'CONNECTED' }` upon client connection, responds to `{ type: 'PING' }` heartbeats with `{ type: 'PONG' }`, and provides `broadcast(data)`.

#### Mobile App (`mobile/`)
- **`App.js`**: Root entry rendering `LeadsScreen`.
- **`src/services/websocketService.js`**: Singleton WebSocket client managing connection lifecycle, `25s` `PING` heartbeat keep-alive, listener registration/cleanup, and exponential-backoff reconnection (1s up to 30s, max 10 attempts).
- **`src/screens/LeadsScreen.js`**: Subscribes to `wsService`, listens for `AppState` changes to reconnect when returning to the foreground, displays live connection status (`Live` / `Connecting…`), and prepends incoming `NEW_LEAD` events to a `FlatList` with a 5-second `NEW` highlight.
- **`src/components/LeadCard.js`**: Renders each lead with avatar initials, name, email, phone, timestamp, and an `Animated` slide-in + fade-in entrance when `isNew` is true.

---

## Project Structure

```text
.
├── backend/
│   ├── routes/
│   │   └── webhook.js          # GET verification & POST leadgen webhook handler
│   ├── services/
│   │   ├── graphApi.js         # Meta Graph API lead retrieval & normalization
│   │   └── websocket.js        # WebSocket server & broadcast helper
│   ├── .env.example            # Required environment variables template
│   ├── package.json
│   └── server.js               # Express + WebSocket server entry point
└── mobile/
    ├── src/
    │   ├── components/
    │   │   └── LeadCard.js     # Animated lead card UI component
    │   ├── screens/
    │   │   └── LeadsScreen.js  # Live leads list & WebSocket lifecycle
    │   └── services/
    │       └── websocketService.js # Singleton WS client + heartbeat + reconnect
    ├── App.js
    ├── app.json
    └── package.json
```

---

## How to Run

### Prerequisites
- **Node.js** (v18+ recommended) & **npm**
- **ngrok** (or another HTTPS tunnel) to expose the local webhook to Meta
- A **Meta Developer App** with Webhooks enabled, a Facebook Page, and a **Page Access Token** with `pages_manage_metadata` and `leads_retrieval` permissions
- **Android Emulator**, **iOS Simulator**, or **Expo Go** on a physical device

### 1. Start the Backend

```bash
cd backend
npm install
cp .env.example .env
```

Edit `backend/.env` and fill in your credentials:

```env
PORT=3000
VERIFY_TOKEN=my_secret_verify_token
PAGE_ACCESS_TOKEN=YOUR_PAGE_ACCESS_TOKEN_HERE
GRAPH_API_VERSION=v21.0
```

Start the server:

```bash
npm start
# or for auto-reload:
npm run dev
```

Verify it is running:
- Health check: `GET http://localhost:3000/health`

### 2. Expose the Webhook & Configure Meta

1. Expose port `3000` over HTTPS using ngrok:
   ```bash
   ngrok http 3000
   ```
2. In the **Meta App Dashboard** -> **Webhooks** -> **Page**:
   - **Callback URL**: `https://<your-ngrok-domain>/webhook`
   - **Verify Token**: must match `VERIFY_TOKEN` in `backend/.env`
   - Subscribe to the **`leadgen`** field.
3. Subscribe your Meta App to your Facebook Page (e.g., via Graph API Explorer or Page Webhooks setup).

### 3. Configure & Start the Mobile App

Open `mobile/src/screens/LeadsScreen.js` and verify `WS_URL` matches your target runtime:
- **Android Emulator** (default): `ws://10.0.2.2:3000`
- **iOS Simulator**: `ws://localhost:3000`
- **Physical Device (Expo Go)**: `ws://<YOUR_LOCAL_LAN_IP>:3000`

Install dependencies and launch Expo:

```bash
cd mobile
npm install
npx expo start
```

Press `a` for Android Emulator, `i` for iOS Simulator, or scan the QR code with Expo Go.

### 4. Test End-to-End

1. Confirm the mobile app header shows **`Live`** (green dot).
2. Open Meta's **Lead Ads Testing Tool** (`https://developers.facebook.com/tools/lead-ads-testing/`), select your Page and Lead Form, and click **Create Lead**.
3. The backend receives the `POST /webhook` event, fetches the lead fields from the Meta Graph API, and broadcasts `NEW_LEAD` over WebSocket.
4. The new lead immediately slides into the top of the **Live Leads** list in the mobile app with a `NEW` badge.

---

## Assumptions Made

1. **Emulator-First Networking**: `WS_URL` in `mobile/src/screens/LeadsScreen.js` defaults to `ws://10.0.2.2:3000` (Android Emulator's host loopback alias). Running on iOS Simulator or a physical device requires updating `WS_URL` to `localhost` or the machine's LAN IP.
2. **In-Memory / Live-Session Only**: Leads are held in React component state (`LeadsScreen`) for real-time demonstration purposes; there is no database or historical lead backfill on reconnect.
3. **PoC Webhook Security**: `POST /webhook` checks `body.object === 'page'` and relies on `VERIFY_TOKEN` for the `GET` challenge, omitting `X-Hub-Signature-256` HMAC verification to keep the PoC lightweight (recommended before production use).
4. **Standard Lead Form Field Keys**: `graphApi.js` normalizes `full_name` / `name`, `email`, and `phone_number` / `phone` from `field_data`, while preserving all other custom fields in `rawFields`.
5. **Single-Tenant / Single-Page Token**: The backend uses a single `PAGE_ACCESS_TOKEN` and `GRAPH_API_VERSION` configured via environment variables rather than multi-tenant OAuth token storage.
6. **Public Tunnel for Local Testing**: Meta requires a publicly reachable HTTPS endpoint for webhooks, so `ngrok` (or equivalent) is assumed during local development.

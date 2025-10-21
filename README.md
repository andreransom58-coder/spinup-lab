# XRP Ledger Monitor

A real-time web application for monitoring XRP Ledger transactions and tracking your personal XRP account activity.

## Features

- **Real-time Transaction Monitoring**: Watch live transactions on the XRP Ledger as they happen
- **Personal Account Tracking**: Monitor your specific XRP address for incoming and outgoing transactions
- **Live Statistics Dashboard**: View current ledger index, total transactions, XRP volume, and uptime
- **WebSocket Updates**: Instant notifications for new transactions without page refresh
- **Beautiful UI**: Clean, responsive interface with animated transaction cards
- **Auto-Reconnect**: Automatically reconnects to XRP Ledger if connection is lost

## Installation

1. Install dependencies:
```bash
npm install
```

2. Start the server:
```bash
npm start
```

3. Open your browser and navigate to:
```
http://localhost:3000
```

## Usage

### Monitoring General XRP Ledger Traffic

The application automatically connects to the XRP Ledger and displays recent transactions in real-time. You'll see:
- Transaction type (Payment, OfferCreate, OfferCancel, TrustSet, etc.)
- Amount transferred
- Sender and recipient addresses
- Transaction fees
- Ledger index
- Transaction hash

### Tracking Your Personal Account

1. Enter your XRP address in the input field (addresses start with 'r')
2. Click "Track Account" button
3. Your personal transactions will appear in the left panel with highlighted notifications

Example XRP address format: `rN7n7otQDd6FczFgLdlqtyMVrn3NnrcVXN`

## Architecture

### Backend (Node.js)
- **Express.js**: Web server for serving static files and API endpoints
- **xrpl.js**: Official XRP Ledger JavaScript library for connecting to the ledger
- **WebSocket (ws)**: Real-time bidirectional communication with frontend

### Frontend
- **Vanilla JavaScript**: Client-side logic for WebSocket handling and UI updates
- **CSS3**: Modern, responsive design with animations
- **HTML5**: Semantic markup structure

### Data Flow
1. Backend connects to XRP Ledger via WebSocket
2. Backend subscribes to ledger and transaction streams
3. Incoming transactions are processed and formatted
4. Data is broadcast to all connected web clients
5. Frontend updates UI in real-time

## API Endpoints

### POST /api/set-account
Set the XRP address to track for personal transactions.

**Request Body:**
```json
{
  "account": "rN7n7otQDd6FczFgLdlqtyMVrn3NnrcVXN"
}
```

**Response:**
```json
{
  "success": true,
  "account": "rN7n7otQDd6FczFgLdlqtyMVrn3NnrcVXN"
}
```

### GET /api/get-account
Get the currently tracked XRP address.

**Response:**
```json
{
  "account": "rN7n7otQDd6FczFgLdlqtyMVrn3NnrcVXN"
}
```

### GET /api/transactions
Get recent transactions and statistics.

**Response:**
```json
{
  "recent": [...],
  "personal": [...],
  "stats": {
    "currentLedgerIndex": 12345678,
    "totalTransactions": 1234,
    "xrpVolume": 56789.12,
    "startTime": 1234567890
  }
}
```

## WebSocket Messages

### Client Receives

**init**: Initial data when connecting
```json
{
  "type": "init",
  "data": {
    "recent": [...],
    "personal": [...],
    "stats": {...},
    "watchedAccount": "rN7n7otQDd6FczFgLdlqtyMVrn3NnrcVXN"
  }
}
```

**transaction**: New transaction on the ledger
```json
{
  "type": "transaction",
  "data": {
    "hash": "ABC123...",
    "type": "Payment",
    "from": "rN7n7...",
    "to": "rP4X2...",
    "amount": "100",
    "fee": "0.00001",
    "timestamp": "2024-01-01T12:00:00.000Z",
    "ledgerIndex": 12345678
  }
}
```

**personal_transaction**: Transaction involving tracked account
```json
{
  "type": "personal_transaction",
  "data": {...}
}
```

**ledger**: New ledger closed
```json
{
  "type": "ledger",
  "data": {
    "index": 12345678,
    "hash": "ABC123...",
    "time": 123456789
  }
}
```

**stats**: Updated statistics
```json
{
  "type": "stats",
  "data": {
    "currentLedgerIndex": 12345678,
    "totalTransactions": 1234,
    "xrpVolume": 56789.12
  }
}
```

## Configuration

### Port
The server runs on port 3000 by default. You can change this by setting the `PORT` environment variable:

```bash
PORT=8080 npm start
```

### XRP Ledger Network
By default, the application connects to the XRP Ledger mainnet via `wss://xrplcluster.com/`. You can modify this in `server.js` line 89 to connect to testnet or other networks:

```javascript
// For testnet:
const client = new xrpl.Client('wss://s.altnet.rippletest.net:51233/');

// For devnet:
const client = new xrpl.Client('wss://s.devnet.rippletest.net:51233/');
```

## Technologies Used

- Node.js
- Express.js
- xrpl.js (XRP Ledger JavaScript Library)
- WebSocket (ws)
- HTML5/CSS3/JavaScript

## License

MIT
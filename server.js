const express = require('express');
const xrpl = require('xrpl');
const WebSocket = require('ws');
const path = require('path');
const http = require('http');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

const PORT = process.env.PORT || 3000;

// Store recent transactions
let recentTransactions = [];
let personalTransactions = [];
let ledgerStats = {
  currentLedgerIndex: 0,
  totalTransactions: 0,
  xrpVolume: 0,
  startTime: Date.now()
};

// Track personal account (can be set via config)
let watchedAccount = null;

// Serve static files
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());

// API endpoint to set watched account
app.post('/api/set-account', (req, res) => {
  const { account } = req.body;
  if (account && account.startsWith('r')) {
    watchedAccount = account;
    res.json({ success: true, account: watchedAccount });
  } else {
    res.status(400).json({ success: false, message: 'Invalid XRP address' });
  }
});

// API endpoint to get current account
app.get('/api/get-account', (req, res) => {
  res.json({ account: watchedAccount });
});

// API endpoint to get recent transactions
app.get('/api/transactions', (req, res) => {
  res.json({
    recent: recentTransactions,
    personal: personalTransactions,
    stats: ledgerStats
  });
});

// WebSocket connection handler
wss.on('connection', (ws) => {
  console.log('Client connected');

  // Send current data to new client
  ws.send(JSON.stringify({
    type: 'init',
    data: {
      recent: recentTransactions,
      personal: personalTransactions,
      stats: ledgerStats,
      watchedAccount: watchedAccount
    }
  }));

  ws.on('close', () => {
    console.log('Client disconnected');
  });
});

// Broadcast to all connected clients
function broadcast(data) {
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(JSON.stringify(data));
    }
  });
}

// Connect to XRP Ledger and monitor transactions
async function monitorXRPLedger() {
  console.log('Connecting to XRP Ledger...');
  const client = new xrpl.Client('wss://xrplcluster.com/');

  try {
    await client.connect();
    console.log('Connected to XRP Ledger!');

    // Subscribe to ledger stream
    await client.request({
      command: 'subscribe',
      streams: ['ledger', 'transactions']
    });

    // Handle ledger events
    client.on('ledgerClosed', (ledger) => {
      ledgerStats.currentLedgerIndex = ledger.ledger_index;

      broadcast({
        type: 'ledger',
        data: {
          index: ledger.ledger_index,
          hash: ledger.ledger_hash,
          time: ledger.ledger_time
        }
      });
    });

    // Handle transaction events
    client.on('transaction', (tx) => {
      try {
        if (tx.validated && tx.transaction) {
          const transaction = tx.transaction;

          // Process transaction
          const txData = {
            hash: transaction.hash,
            type: transaction.TransactionType,
            from: transaction.Account,
            to: transaction.Destination || 'N/A',
            amount: formatAmount(transaction.Amount),
            fee: transaction.Fee ? xrpl.dropsToXrp(transaction.Fee) : '0',
            timestamp: new Date().toISOString(),
            ledgerIndex: tx.ledger_index
          };

          // Update stats
          ledgerStats.totalTransactions++;
          if (txData.amount && !isNaN(parseFloat(txData.amount))) {
            ledgerStats.xrpVolume += parseFloat(txData.amount);
          }

          // Add to recent transactions (keep last 50)
          recentTransactions.unshift(txData);
          if (recentTransactions.length > 50) {
            recentTransactions.pop();
          }

          // Check if this is a personal transaction
          if (watchedAccount &&
              (transaction.Account === watchedAccount ||
               transaction.Destination === watchedAccount)) {
            personalTransactions.unshift(txData);
            if (personalTransactions.length > 100) {
              personalTransactions.pop();
            }

            broadcast({
              type: 'personal_transaction',
              data: txData
            });
          }

          // Broadcast transaction to all clients
          broadcast({
            type: 'transaction',
            data: txData
          });

          // Broadcast updated stats
          broadcast({
            type: 'stats',
            data: ledgerStats
          });
        }
      } catch (error) {
        console.error('Error processing transaction:', error.message);
      }
    });

    // Handle connection errors
    client.on('error', (error) => {
      console.error('XRP Ledger connection error:', error);
    });

    client.on('disconnected', (code) => {
      console.log('Disconnected from XRP Ledger:', code);
      // Attempt to reconnect after 5 seconds
      setTimeout(() => {
        console.log('Attempting to reconnect...');
        monitorXRPLedger();
      }, 5000);
    });

  } catch (error) {
    console.error('Error connecting to XRP Ledger:', error);
    // Retry connection after 5 seconds
    setTimeout(monitorXRPLedger, 5000);
  }
}

// Helper function to format amount
function formatAmount(amount) {
  if (typeof amount === 'string') {
    // Amount in drops (1 XRP = 1,000,000 drops)
    return xrpl.dropsToXrp(amount);
  } else if (typeof amount === 'object') {
    // IOU (Issued Currency)
    return `${amount.value} ${amount.currency}`;
  }
  return 'N/A';
}

// Start server
server.listen(PORT, () => {
  console.log(`XRP Ledger Monitor running on http://localhost:${PORT}`);
  monitorXRPLedger();
});

let ws = null;
let reconnectTimeout = null;
let startTime = Date.now();

// Connect to WebSocket server
function connectWebSocket() {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}`;

    ws = new WebSocket(wsUrl);

    ws.onopen = () => {
        console.log('Connected to server');
        updateConnectionStatus(true);
        clearTimeout(reconnectTimeout);
    };

    ws.onmessage = (event) => {
        const message = JSON.parse(event.data);
        handleMessage(message);
    };

    ws.onerror = (error) => {
        console.error('WebSocket error:', error);
        updateConnectionStatus(false);
    };

    ws.onclose = () => {
        console.log('Disconnected from server');
        updateConnectionStatus(false);

        // Attempt to reconnect after 3 seconds
        reconnectTimeout = setTimeout(() => {
            console.log('Attempting to reconnect...');
            connectWebSocket();
        }, 3000);
    };
}

// Handle incoming messages
function handleMessage(message) {
    switch (message.type) {
        case 'init':
            handleInit(message.data);
            break;
        case 'transaction':
            addTransaction(message.data, 'recent');
            break;
        case 'personal_transaction':
            addTransaction(message.data, 'personal');
            break;
        case 'ledger':
            updateLedgerInfo(message.data);
            break;
        case 'stats':
            updateStats(message.data);
            break;
    }
}

// Handle initial data
function handleInit(data) {
    if (data.watchedAccount) {
        displayCurrentAccount(data.watchedAccount);
        document.getElementById('account-input').value = data.watchedAccount;
    }

    if (data.recent && data.recent.length > 0) {
        const recentList = document.getElementById('recent-transactions');
        recentList.innerHTML = '';
        data.recent.forEach(tx => addTransaction(tx, 'recent', false));
    }

    if (data.personal && data.personal.length > 0) {
        const personalList = document.getElementById('personal-transactions');
        personalList.innerHTML = '';
        data.personal.forEach(tx => addTransaction(tx, 'personal', false));
    }

    if (data.stats) {
        updateStats(data.stats);
        startTime = data.stats.startTime;
    }
}

// Update connection status
function updateConnectionStatus(connected) {
    const statusDot = document.getElementById('status-dot');
    const statusText = document.getElementById('status-text');

    if (connected) {
        statusDot.className = 'status-dot connected';
        statusText.textContent = 'Connected';
    } else {
        statusDot.className = 'status-dot disconnected';
        statusText.textContent = 'Disconnected';
    }
}

// Add transaction to list
function addTransaction(tx, listType, animate = true) {
    const listId = listType === 'personal' ? 'personal-transactions' : 'recent-transactions';
    const list = document.getElementById(listId);

    // Remove empty state if present
    const emptyState = list.querySelector('.empty-state');
    if (emptyState) {
        list.innerHTML = '';
    }

    // Create transaction element
    const txElement = document.createElement('div');
    txElement.className = 'transaction-item';
    if (listType === 'personal' && animate) {
        txElement.classList.add('highlight');
        setTimeout(() => txElement.classList.remove('highlight'), 2000);
    }

    const timestamp = new Date(tx.timestamp).toLocaleTimeString();

    txElement.innerHTML = `
        <div class="tx-header">
            <span class="tx-type ${tx.type}">${tx.type}</span>
            <span class="tx-amount">${tx.amount} XRP</span>
        </div>
        <div class="tx-accounts">
            <span class="tx-account"><strong>From:</strong> ${tx.from}</span>
            <span class="tx-account"><strong>To:</strong> ${tx.to}</span>
        </div>
        <div class="tx-details">
            <strong>Fee:</strong> ${tx.fee} XRP |
            <strong>Ledger:</strong> ${tx.ledgerIndex}
        </div>
        <div class="tx-timestamp">${timestamp}</div>
        <div class="tx-hash">Hash: ${tx.hash}</div>
    `;

    // Add to top of list
    list.insertBefore(txElement, list.firstChild);

    // Keep only last 50 transactions
    while (list.children.length > 50) {
        list.removeChild(list.lastChild);
    }
}

// Update ledger info
function updateLedgerInfo(data) {
    document.getElementById('current-ledger').textContent = data.index;
}

// Update statistics
function updateStats(stats) {
    document.getElementById('current-ledger').textContent = stats.currentLedgerIndex;
    document.getElementById('total-transactions').textContent = stats.totalTransactions.toLocaleString();

    const volume = typeof stats.xrpVolume === 'number' ? stats.xrpVolume.toFixed(2) : '0.00';
    document.getElementById('xrp-volume').textContent = `${volume} XRP`;
}

// Update uptime display
function updateUptime() {
    const uptime = Math.floor((Date.now() - startTime) / 1000);
    const hours = Math.floor(uptime / 3600);
    const minutes = Math.floor((uptime % 3600) / 60);
    const seconds = uptime % 60;

    let uptimeText = '';
    if (hours > 0) uptimeText += `${hours}h `;
    if (minutes > 0 || hours > 0) uptimeText += `${minutes}m `;
    uptimeText += `${seconds}s`;

    document.getElementById('uptime').textContent = uptimeText;
}

// Set watched account
async function setWatchedAccount() {
    const accountInput = document.getElementById('account-input');
    const account = accountInput.value.trim();

    if (!account) {
        alert('Please enter an XRP address');
        return;
    }

    if (!account.startsWith('r')) {
        alert('Invalid XRP address. XRP addresses start with "r"');
        return;
    }

    try {
        const response = await fetch('/api/set-account', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ account })
        });

        const result = await response.json();

        if (result.success) {
            displayCurrentAccount(result.account);
            // Clear personal transactions list
            const personalList = document.getElementById('personal-transactions');
            personalList.innerHTML = '<div class="empty-state">Watching for transactions...</div>';
        } else {
            alert('Error: ' + result.message);
        }
    } catch (error) {
        console.error('Error setting account:', error);
        alert('Failed to set account. Please try again.');
    }
}

// Display current watched account
function displayCurrentAccount(account) {
    const currentAccountDiv = document.getElementById('current-account');
    currentAccountDiv.textContent = `Currently tracking: ${account}`;
    currentAccountDiv.className = 'current-account active';
}

// Load current account on page load
async function loadCurrentAccount() {
    try {
        const response = await fetch('/api/get-account');
        const result = await response.json();

        if (result.account) {
            displayCurrentAccount(result.account);
            document.getElementById('account-input').value = result.account;
        }
    } catch (error) {
        console.error('Error loading account:', error);
    }
}

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    connectWebSocket();
    loadCurrentAccount();

    // Update uptime every second
    setInterval(updateUptime, 1000);

    // Allow Enter key to set account
    document.getElementById('account-input').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            setWatchedAccount();
        }
    });
});

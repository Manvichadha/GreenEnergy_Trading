// API Configuration
const API_BASE = ''; // Use relative URLs to avoid CORS issues

// Authentication state
let currentUser = null;

// Check authentication status
async function checkAuth() {
    try {
        const response = await fetch('/api/auth/session', {
        credentials: 'include' // Include cookies in the request
    });
        if (response.ok) {
            const data = await response.json();
            if (data.authenticated) {
                currentUser = {
                    user_id: data.user_id,
                    email: data.email,
                    first_name: data.first_name,
                    last_name: data.last_name
                };
                updateUIForAuthenticatedUser();
                // Fetch session wallet and show in trading page
                try {
                    const w = await fetch('/api/wallet/session', { credentials: 'include' });
                    if (w.ok) {
                        const wjson = await w.json();
                        const el = document.getElementById('sessionWalletAddress');
                        if (el && wjson.address) el.textContent = wjson.address;
                        // Also fetch token balance
                        refreshTokenBalance();
                    }
                } catch (e) {
                    console.warn('Wallet fetch failed', e);
                }
                return true;
            } else {
                // Redirect to login if not authenticated
                window.location.href = '/login';
                return false;
            }
        } else {
            // Redirect to login if not authenticated
            window.location.href = '/login';
            return false;
        }
    } catch (error) {
        console.error('Auth check failed:', error);
        window.location.href = '/login';
        return false;
    }
}

// Update UI for authenticated user
function updateUIForAuthenticatedUser() {
    if (currentUser) {
        // Update profile section
        const profileName = document.querySelector('#profile .card-header');
        if (profileName) {
            profileName.textContent = `Welcome, ${currentUser.first_name || currentUser.email}`;
        }
        
        // Update user info in profile page
        const userEmail = document.querySelector('#profile .card:nth-child(2) div div');
        if (userEmail) {
            userEmail.textContent = currentUser.email;
        }
        
        // Update profile page with actual user data
        const profileUserName = document.getElementById('profileUserName');
        const profileUserEmail = document.getElementById('profileUserEmail');
        const profileUserRole = document.getElementById('profileUserRole');
        const profileMemberSince = document.getElementById('profileMemberSince');
        
        if (profileUserName) {
            profileUserName.textContent = currentUser.first_name && currentUser.last_name 
                ? `${currentUser.first_name} ${currentUser.last_name}` 
                : (currentUser.first_name || currentUser.email.split('@')[0]);
        }
        
        if (profileUserEmail) {
            profileUserEmail.textContent = currentUser.email;
        }
        
        if (profileUserRole) {
            profileUserRole.textContent = 'Smart Grid Participant';
        }
        
        if (profileMemberSince) {
            // Get member since date from session or use current date as fallback
            const memberSince = new Date().toLocaleDateString('en-US', { 
                month: 'long', 
                year: 'numeric' 
            });
            profileMemberSince.textContent = memberSince;
        }
        
        // Add logout button
        addLogoutButton();
    }
}

// Add logout button
function addLogoutButton() {
    const sidebar = document.querySelector('.sidebar');
    if (sidebar && !document.querySelector('.logout-btn')) {
        const logoutBtn = document.createElement('button');
        logoutBtn.className = 'logout-btn';
        logoutBtn.innerHTML = '<i>🚪</i> Logout';
        logoutBtn.style.cssText = `
            background: rgba(239, 68, 68, 0.1);
            border: 1px solid rgba(239, 68, 68, 0.3);
            color: #ef4444;
            padding: 10px 15px;
            border-radius: 8px;
            cursor: pointer;
            margin: 20px;
            width: calc(100% - 40px);
            transition: all 0.3s ease;
        `;
        logoutBtn.addEventListener('mouseenter', () => {
            logoutBtn.style.background = 'rgba(239, 68, 68, 0.2)';
        });
        logoutBtn.addEventListener('mouseleave', () => {
            logoutBtn.style.background = 'rgba(239, 68, 68, 0.1)';
        });
        logoutBtn.addEventListener('click', logout);
        sidebar.appendChild(logoutBtn);
    }
}

// Logout function
async function logout() {
    try {
        const response = await fetch('/api/auth/logout', { 
            method: 'POST',
            credentials: 'include' // Include cookies in the request
        });
        if (response.ok) {
            currentUser = null;
            window.location.href = '/login';
        }
    } catch (error) {
        console.error('Logout failed:', error);
        window.location.href = '/login';
    }
}

// Navigation functionality
document.addEventListener('DOMContentLoaded', async function() {
    // Check authentication first
    const isAuthenticated = await checkAuth();
    if (!isAuthenticated) {
        return; // Stop execution if not authenticated
    }
    const navItems = document.querySelectorAll('.nav-item');
    const pages = document.querySelectorAll('.page');

    navItems.forEach(item => {
        item.addEventListener('click', function() {
            const targetPage = this.getAttribute('data-page');

            // Remove active class from all nav items and pages
            navItems.forEach(nav => nav.classList.remove('active'));
            pages.forEach(page => page.classList.remove('active'));

            // Add active class to clicked nav item and corresponding page
            this.classList.add('active');
            document.getElementById(targetPage).classList.add('active');
        });
    });

    // Date filter functionality
    const filterButtons = document.querySelectorAll('.filter-btn');
    filterButtons.forEach(btn => {
        btn.addEventListener('click', function() {
            filterButtons.forEach(b => b.classList.remove('active'));
            this.classList.add('active');
            
            // Update date display based on selection
            const currentDate = document.querySelector('.current-date');
            const buttonText = this.textContent;
            
            switch(buttonText) {
                case 'TODAY':
                    currentDate.textContent = 'August 9, 2025';
                    break;
                case 'MONTH':
                    currentDate.textContent = 'August 2025';
                    break;
                case 'YEAR':
                    currentDate.textContent = '2025';
                    break;
            }
        });
    });

    // Market info and Trade form functionality
    let conversionRate = null; // kWh per token
    let pricePerTokenWei = null;
    let pricePerKwhWei = null;

    async function fetchMarketInfo() {
        try {
            const res = await fetch('/api/trading/market', { credentials: 'include' });
            const data = await res.json();
            if (data && data.success) {
                conversionRate = data.conversion_rate_kwh_per_token;
                pricePerTokenWei = data.price_per_token_wei;
                pricePerKwhWei = data.price_per_kwh_wei;
                const convEl = document.getElementById('marketConversionRate');
                const priceEl = document.getElementById('marketPricePerToken');
                if (convEl) convEl.textContent = `1 Token = ${conversionRate} kWh`;
                if (priceEl) priceEl.textContent = String(pricePerTokenWei);
                updateEstimates();
            }
        } catch (e) {}
    }

    function updateEstimates() {
        const amtEl = document.getElementById('energyAmount');
        if (!amtEl) return;
        const val = parseFloat(amtEl.value || '0');
        const estTokensEl = document.getElementById('estimatedTokens');
        const estTotalEl = document.getElementById('estimatedTotalWei');
        if (!estTokensEl || !estTotalEl) return;
        if (conversionRate && pricePerKwhWei && val > 0) {
            const tokens = Math.floor(val / conversionRate);
            const totalWei = Math.round(val * pricePerKwhWei);
            estTokensEl.textContent = String(tokens);
            estTotalEl.textContent = String(totalWei);
        } else {
            estTokensEl.textContent = '0';
            estTotalEl.textContent = '0';
        }
    }

    const tradeForm = document.getElementById('tradeForm');
    if (tradeForm) {
        const amtInput = document.getElementById('energyAmount');
        if (amtInput) amtInput.addEventListener('input', updateEstimates);
        fetchMarketInfo();
        tradeForm.addEventListener('submit', function(e) {
            e.preventDefault();
            const tradeType = document.getElementById('tradeType').value;
            const energyAmount = document.getElementById('energyAmount').value;
            if (energyAmount) {
                const resultEl = document.getElementById('settlementResult');
                if (resultEl) resultEl.textContent = 'Posting trade...';
                fetch('/api/trading/orders', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    credentials: 'include',
                    body: JSON.stringify({
                        tradeType,
                        energyAmount: parseFloat(energyAmount)
                    })
                })
                .then(r => r.json())
                .then(data => {
                    if (data.success) {
                        fetchOrders();
                        tradeForm.reset();
                        updateEstimates();
                        if (resultEl) resultEl.textContent = '✅ Trade posted';
                    } else {
                        if (resultEl) resultEl.textContent = `❌ ${data.error || 'Failed to post'}`;
                    }
                })
                .catch(() => {
                    if (resultEl) resultEl.textContent = '❌ Network error';
                });
            }
        });
    }

    // Orders rendering and buying
    async function fetchOrders() {
        try {
            const res = await fetch('/api/trading/orders', { credentials: 'include' });
            const data = await res.json();
            if (data.success) renderOrders(data.orders);
        } catch (e) {}
    }

    function renderOrders(orders) {
        const container = document.getElementById('availableTrades');
        if (!container) return;
        container.innerHTML = '';
        
        // Get current user's wallet address
        const currentWalletAddr = document.getElementById('sessionWalletAddress')?.textContent || '';
        
        orders.forEach(o => {
            const item = document.createElement('div');
            item.className = 'trade-item';
            const tradeTypeClass = o.type === 'buy' ? 'trade-buy' : 'trade-sell';
            const tradeTypeText = o.type.toUpperCase();
            const total = String(o.total_price_wei ?? Math.round(parseFloat(o.amount_kwh) * parseFloat(o.price_per_kwh_wei || 0)));
            
            // Check if this is the current user's order
            const isOwnOrder = o.created_by === currentWalletAddr;
            
            item.innerHTML = `
                <div class="trade-header">
                    <span class="trade-type ${tradeTypeClass}">${tradeTypeText}</span>
                    <span>${o.amount_kwh} kWh</span>
                    ${isOwnOrder ? '<span style="color: #fbbf24; font-size: 0.85em; margin-left: 10px;">(Your Order)</span>' : ''}
                </div>
                <div class="trade-details">
                    <div>Price: ${o.price_per_kwh_wei}/kWh | Tokens: ${o.tokens ?? Math.floor(parseFloat(o.amount_kwh) / (conversionRate || 0.01))} | Total: ${total} wei</div>
                    <div>Status: ${o.status}</div>
                    ${o.transfer_tx ? `<div style="font-size: 0.85em; opacity: 0.8;">Transfer Tx: ${o.transfer_tx.substring(0, 10)}...</div>` : ''}
                    ${o.settlement_tx ? `<div style="font-size: 0.85em; opacity: 0.8;">Settlement Tx: ${o.settlement_tx.substring(0, 10)}...</div>` : ''}
                </div>
            `;
            
            // Only show buy button if it's a sell order, it's open, and it's NOT the user's own order
            if (o.type === 'sell' && o.status === 'open' && !isOwnOrder) {
                const buyBtn = document.createElement('button');
                buyBtn.className = 'btn btn-primary';
                buyBtn.textContent = 'Buy Now';
                buyBtn.onclick = () => buyOrder(o.id);
                item.appendChild(buyBtn);
            }
            
            // Only show sell button if it's a buy order, it's open, and it's NOT the user's own order
            if (o.type === 'buy' && o.status === 'open' && !isOwnOrder) {
                const sellBtn = document.createElement('button');
                sellBtn.className = 'btn btn-secondary';
                sellBtn.textContent = 'Sell Now';
                sellBtn.onclick = () => sellOrder(o.id);
                item.appendChild(sellBtn);
            }
            
            container.appendChild(item);
        });
    }

    function buyOrder(orderId) {
        const resultEl = document.getElementById('settlementResult');
        if (resultEl) resultEl.textContent = 'Processing purchase...';
        fetch('/api/trading/buy', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ orderId })
        })
        .then(r => r.json())
        .then(data => {
            if (data.success) {
                fetchOrders();
                refreshTokenBalance();
                if (resultEl) resultEl.textContent = data.onchain && data.onchain.success ? `✅ Bought! Settlement Tx: ${data.onchain.tx_hash}` : '✅ Purchase complete!';
            } else {
                if (resultEl) resultEl.textContent = `❌ ${data.error || 'Purchase failed'}`;
            }
        })
        .catch(() => {
            if (resultEl) resultEl.textContent = '❌ Network error';
        });
    }
    function sellOrder(orderId) {
        const resultEl = document.getElementById('settlementResult');
        if (resultEl) resultEl.textContent = 'Processing sale...';
        fetch('/api/trading/sell', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ orderId })
        })
        .then(r => r.json())
        .then(data => {
            if (data.success) {
                fetchOrders();
                refreshTokenBalance();
                if (resultEl) resultEl.textContent = data.onchain && data.onchain.success ? `✅ Sold! Settlement Tx: ${data.onchain.tx_hash}` : '✅ Sale complete!';
            } else {
                if (resultEl) resultEl.textContent = `❌ ${data.error || 'Sale failed'}`;
            }
        })
        .catch(() => {
            if (resultEl) resultEl.textContent = '❌ Network error';
        });
    }

    // Helper function to refresh token balance
    function refreshTokenBalance() {
        fetch('/api/wallet/token-balance', { credentials: 'include' })
            .then(r => r.json())
            .then(b => {
                const bel = document.getElementById('sessionTokenBalance');
                if (bel && b.success) {
                    const balance = parseFloat(b.balance);
                    bel.textContent = String(balance);
                }
            }).catch(err => {
                console.warn('Token balance refresh failed', err);
            });
    }

    // Initial load
    fetchOrders();
    setInterval(fetchOrders, 5000);
    // Also refresh token balance periodically
    setInterval(refreshTokenBalance, 10000);

    // Token Page Functionality
    async function loadTokenStats() {
        try {
            const response = await fetch('/api/tokens/stats', { credentials: 'include' });
            const data = await response.json();
            
            if (data.success) {
                // Update balance display
                const balanceEl = document.getElementById('tokenBalanceDisplay');
                if (balanceEl) balanceEl.textContent = data.balance.toFixed(2);
                
                // Update price displays (USD and INR)
                const priceUSDEl = document.getElementById('tokenPriceUSD');
                if (priceUSDEl) priceUSDEl.textContent = `$${data.token_price_usd.toFixed(2)}`;
                
                const priceINREl = document.getElementById('tokenPriceINR');
                if (priceINREl) priceINREl.textContent = `₹${data.token_price_inr.toFixed(2)}`;
                
                // Update total value (USD and INR)
                const valueUSDEl = document.getElementById('totalValueUSD');
                if (valueUSDEl) valueUSDEl.textContent = `$${data.total_value_usd.toFixed(2)}`;
                
                const valueINREl = document.getElementById('totalValueINR');
                if (valueINREl) valueINREl.textContent = `₹${data.total_value_inr.toFixed(2)}`;
                
                // Update wallet address
                const walletEl = document.getElementById('tokenWalletAddress');
                if (walletEl) {
                    const addr = data.address || sessionStorage.getItem('wallet_address') || '--';
                    walletEl.textContent = addr.length > 20 ? addr.substring(0, 10) + '...' + addr.substring(addr.length - 8) : addr;
                }
                
                // Update earnings and spending
                const earnedEl = document.getElementById('tokensEarnedDisplay');
                if (earnedEl) earnedEl.textContent = `+${data.tokens_earned.toFixed(2)}`;
                
                const spentEl = document.getElementById('tokensSpentDisplay');
                if (spentEl) spentEl.textContent = `-${data.tokens_spent.toFixed(2)}`;
                
                const netEl = document.getElementById('netTokensDisplay');
                if (netEl) {
                    const net = data.net_tokens;
                    netEl.textContent = `${net >= 0 ? '+' : ''}${net.toFixed(2)}`;
                    netEl.style.color = net >= 0 ? '#10b981' : '#ef4444';
                }
                
                // Update total trades
                const tradesEl = document.getElementById('totalTradesDisplay');
                if (tradesEl) tradesEl.textContent = data.total_trades;
                
                // Update transaction history
                renderTokenTransactions(data.recent_transactions);
            } else {
                console.error('Failed to load token stats:', data.error);
            }
        } catch (error) {
            console.error('Error loading token stats:', error);
        }
    }
    
    function renderTokenTransactions(transactions) {
        const container = document.getElementById('tokenTransactionHistory');
        if (!container) return;
        
        if (!transactions || transactions.length === 0) {
            container.innerHTML = `
                <div style="text-align: center; padding: 30px; opacity: 0.6;">
                    <div style="font-size: 24px; margin-bottom: 10px;">📊</div>
                    <div>No transactions yet</div>
                    <div style="font-size: 12px; margin-top: 5px;">Start trading to see your transaction history</div>
                </div>
            `;
            return;
        }
        
        container.innerHTML = '';
        
        transactions.forEach(tx => {
            const isEarned = tx.type === 'earned';
            const color = isEarned ? '#10b981' : '#ef4444';
            const sign = isEarned ? '+' : '-';
            const borderColor = isEarned ? '#10b981' : '#ef4444';
            
            const txDate = tx.timestamp ? new Date(tx.timestamp * 1000).toLocaleString('en-US', {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            }) : 'Unknown date';
            
            const txEl = document.createElement('div');
            txEl.style.cssText = `
                background: rgba(255, 255, 255, 0.05);
                padding: 15px;
                border-radius: 8px;
                margin-bottom: 10px;
                border-left: 4px solid ${borderColor};
            `;
            
            txEl.innerHTML = `
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 5px;">
                    <span style="font-weight: bold; color: ${color};">${isEarned ? 'Earned' : 'Spent'}</span>
                    <span style="color: ${color}; font-weight: bold;">${sign}${tx.amount.toFixed(2)} KWH</span>
                </div>
                <div style="font-size: 12px; opacity: 0.8;">
                    ${tx.description} | ${txDate}
                </div>
                ${tx.tx_hash ? `<div style="font-size: 11px; opacity: 0.6; margin-top: 5px;">Tx: ${tx.tx_hash.substring(0, 10)}...${tx.tx_hash.substring(tx.tx_hash.length - 8)}</div>` : ''}
            `;
            
            container.appendChild(txEl);
        });
    }
    
    // Load token stats when navigating to tokens page
    navItems.forEach(item => {
        if (item.getAttribute('data-page') === 'tokens') {
            const originalClickHandler = item.onclick;
            item.addEventListener('click', function() {
                setTimeout(() => loadTokenStats(), 100);
            });
        }
    });
    
    // Load token stats if starting on tokens page
    if (document.getElementById('tokens').classList.contains('active')) {
        loadTokenStats();
    }

    // Real-time data simulation
    setInterval(() => {
        // Update random values for demonstration
        const currentUsage = document.querySelector('.stat-value');
        if (currentUsage && currentUsage.textContent.includes('Till Now')) {
            const currentValue = parseFloat(currentUsage.textContent.match(/[\d.]+/)[0]);
            const newValue = (currentValue + Math.random() * 0.1).toFixed(1);
            currentUsage.textContent = `Till Now: ${newValue} kWh`;
        }
    }, 5000);

    // Animate charts on load
    const animatedBars = document.querySelectorAll('.cost-bar, .appliance-usage');
    animatedBars.forEach((bar, index) => {
        setTimeout(() => {
            bar.classList.add('animated-bar');
        }, index * 100);
    });

    // Toggle switches functionality
    const toggleSwitches = document.querySelectorAll('input[type="checkbox"]');
    toggleSwitches.forEach(toggle => {
        toggle.addEventListener('change', function() {
            const slider = this.nextElementSibling;
            const knob = slider.nextElementSibling;
            
            if (this.checked) {
                slider.style.backgroundColor = '#10b981';
                if (knob) knob.style.transform = 'translateX(26px)';
            } else {
                slider.style.backgroundColor = '#6b7280';
                if (knob) knob.style.transform = 'translateX(0px)';
            }
        });
    });

    // AI-powered energy predictions and blockchain integration
    function initializeAIPredictions() {
        // Simulate AI forecasting
        const forecastData = {
            hourlyDemand: generateHourlyForecast(),
            solarProduction: generateSolarForecast(),
            tradingOpportunities: identifyTradingWindows(),
            optimalPricing: calculateOptimalPrices()
        };
        
        updateForecastDisplays(forecastData);
    }

    function generateHourlyForecast() {
        const hours = [];
        for (let i = 0; i < 24; i++) {
            const baseLoad = 3 + Math.sin((i - 12) * Math.PI / 12) * 2;
            const randomVariation = (Math.random() - 0.5) * 1;
            hours.push({
                hour: i,
                demand: Math.max(0.5, baseLoad + randomVariation)
            });
        }
        return hours;
    }

    function generateSolarForecast() {
        const solarHours = [];
        for (let i = 6; i <= 18; i++) {
            const peakFactor = Math.sin((i - 6) * Math.PI / 12);
            const weatherFactor = 0.8 + Math.random() * 0.4;
            solarHours.push({
                hour: i,
                production: peakFactor * 2.5 * weatherFactor
            });
        }
        return solarHours;
    }

    function identifyTradingWindows() {
        return [
            { start: 11, end: 15, type: 'sell', confidence: 0.85 },
            { start: 18, end: 21, type: 'buy', confidence: 0.92 }
        ];
    }

    function calculateOptimalPrices() {
        return {
            currentBuyPrice: 0.15 + Math.random() * 0.05,
            currentSellPrice: 0.18 + Math.random() * 0.05,
            predictedPeakPrice: 0.25 + Math.random() * 0.05
        };
    }

    function updateForecastDisplays(data) {
        // Update dashboard with backend forecast if available
        try {
            if (data && data.series && data.series.length > 0) {
                const peakTxt = `Peak: ${Number(data.peak_kwh || 0).toFixed(1)} kWh at ${data.peak_hour}:00`;
                console.log(peakTxt);
            }
        } catch (e) {
            console.warn('Could not update forecast visuals');
        }
        updateBlockchainStatus();
    }

    function updateBlockchainStatus() {
        // Simulate blockchain connectivity and smart contract status
        const blockchainMetrics = {
            gasPrice: (20 + Math.random() * 10).toFixed(0),
            networkLatency: (100 + Math.random() * 50).toFixed(0),
            contractStatus: 'active',
            lastBlockHeight: Math.floor(18500000 + Math.random() * 1000)
        };
        
        console.log('Blockchain Status:', blockchainMetrics);
    }

    // Initialize AI predictions
    initializeAIPredictions();
    
    // Update predictions every 5 minutes
    setInterval(initializeAIPredictions, 300000);

    // Energy token management
    function updateTokenBalance() {
        const tokenElements = document.querySelectorAll('[data-token-balance]');
        tokenElements.forEach(el => {
            const currentBalance = parseFloat(el.textContent);
            const change = (Math.random() - 0.5) * 2;
            el.textContent = Math.max(0, currentBalance + change).toFixed(1);
        });
    }

    // Token balance updates every 30 seconds
    setInterval(updateTokenBalance, 30000);

    // Smart contract interaction simulation
    function processEnergyTrade(tradeData) {
        return new Promise((resolve, reject) => {
            // Simulate smart contract execution time
            setTimeout(() => {
                if (Math.random() > 0.05) { // 95% success rate
                    resolve({
                        transactionHash: '0x' + Math.random().toString(16).substr(2, 8),
                        blockNumber: Math.floor(18500000 + Math.random() * 1000),
                        gasUsed: Math.floor(21000 + Math.random() * 10000),
                        status: 'success'
                    });
                } else {
                    reject(new Error('Transaction failed: Network congestion'));
                }
            }, 2000 + Math.random() * 3000);
        });
    }

    // Energy efficiency optimization
    function optimizeEnergyUsage() {
        const appliances = [
            { name: 'HVAC', priority: 1, flexibility: 0.3 },
            { name: 'EV Charger', priority: 2, flexibility: 0.8 },
            { name: 'Water Heater', priority: 3, flexibility: 0.6 },
            { name: 'Pool Pump', priority: 4, flexibility: 0.9 }
        ];

        const optimizationStrategy = appliances.map(appliance => ({
            ...appliance,
            recommendedSchedule: calculateOptimalSchedule(appliance),
            potentialSavings: calculateSavings(appliance)
        }));

        return optimizationStrategy;
    }

    function calculateOptimalSchedule(appliance) {
        // Simple optimization based on solar production and grid pricing
        const solarHours = [11, 12, 13, 14, 15];
        const lowPricingHours = [23, 0, 1, 2, 3, 4, 5];
        
        if (appliance.flexibility > 0.7) {
            return solarHours; // Use solar hours for flexible appliances
        } else if (appliance.flexibility > 0.4) {
            return lowPricingHours; // Use off-peak hours
        } else {
            return []; // No optimization for inflexible appliances
        }
    }

    function calculateSavings(appliance) {
        return appliance.flexibility * 15 * Math.random(); // Simplified savings calculation
    }

    // Database simulation for regulatory compliance
    const energyDatabase = {
        transactions: [],
        userProfiles: new Map(),
        regulatoryReports: [],
        
        logTransaction(transaction) {
            transaction.timestamp = new Date().toISOString();
            transaction.id = 'TXN_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
            this.transactions.push(transaction);
            
            // Simulate regulatory compliance logging
            this.generateComplianceRecord(transaction);
        },
        
        generateComplianceRecord(transaction) {
            const complianceRecord = {
                transactionId: transaction.id,
                energyAmount: transaction.energyAmount,
                pricePerKwh: transaction.pricePerKwh,
                timestamp: transaction.timestamp,
                participantA: transaction.seller,
                participantB: transaction.buyer,
                verificationStatus: 'verified',
                regulatoryFramework: 'FERC_Order_2222'
            };
            
            this.regulatoryReports.push(complianceRecord);
            console.log('Compliance record created:', complianceRecord);
        }
    };

    // Initialize demo data
    function initializeDemoData() {
        // Sample energy transactions
        for (let i = 0; i < 10; i++) {
            energyDatabase.logTransaction({
                seller: 'User_' + Math.floor(Math.random() * 1000),
                buyer: 'User_' + Math.floor(Math.random() * 1000),
                energyAmount: (Math.random() * 10 + 1).toFixed(2),
                pricePerKwh: (0.12 + Math.random() * 0.08).toFixed(3),
                source: ['solar', 'wind', 'battery'][Math.floor(Math.random() * 3)]
            });
        }
        
        console.log('Demo data initialized');
        console.log('Total transactions:', energyDatabase.transactions.length);
        console.log('Compliance records:', energyDatabase.regulatoryReports.length);
    }

    initializeDemoData();
    // Initialize forecast visuals
    renderForecastChart();
    
    // Initialize usage history page if present
    const usagePage = document.getElementById('usage');
    if (usagePage) {
        initUsagePage();
    }
});

// Utility functions for data formatting
function formatCurrency(value) {
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD'
    }).format(value);
}

function formatEnergy(value) {
    return `${value.toFixed(1)} kWh`;
}

function formatDate(date) {
    return new Intl.DateTimeFormat('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    }).format(date);
}

// Mock API calls for demonstration
async function fetchEnergyData() {
    // Fetch next 24h forecast from backend
    try {
        const res = await fetch(`${API_BASE}/api/forecast/next24`);
        const json = await res.json();
        return json;
    } catch (e) {
        console.error('Failed to fetch forecast', e);
        return { series: [] };
    }
}

// AI-driven demand forecasting
class DemandForecaster {
    constructor() {
        this.historicalData = this.generateHistoricalData();
        this.weatherData = this.mockWeatherData();
    }

    generateHistoricalData() {
        const data = [];
        const now = new Date();
        
        for (let i = 0; i < 168; i++) { // 7 days of hourly data
            const timestamp = new Date(now - i * 60 * 60 * 1000);
            const hour = timestamp.getHours();
            const dayOfWeek = timestamp.getDay();
            
            let baseLoad = 5; // Base 5 kWh
            
            // Hour of day pattern
            if (hour >= 6 && hour <= 9) baseLoad += 3; // Morning peak
            if (hour >= 18 && hour <= 22) baseLoad += 4; // Evening peak
            if (hour >= 23 || hour <= 5) baseLoad -= 2; // Night reduction
            
            // Day of week pattern
            if (dayOfWeek === 0 || dayOfWeek === 6) baseLoad *= 1.2; // Weekend increase
            
            // Add random variation
            baseLoad += (Math.random() - 0.5) * 2;
            
            data.push({
                timestamp,
                demand: Math.max(1, baseLoad),
                temperature: 75 + Math.sin(hour * Math.PI / 12) * 10 + Math.random() * 5,
                solarProduction: this.calculateSolarProduction(hour, Math.random() * 0.3 + 0.7)
            });
        }
        
        return data;
    }

    calculateSolarProduction(hour, cloudiness) {
        if (hour < 6 || hour > 18) return 0;
        const sunFactor = Math.sin((hour - 6) * Math.PI / 12);
        return sunFactor * 8 * cloudiness; // Max 8 kWh production
    }

    mockWeatherData() {
        return {
            forecast: [
                { day: 0, temp: 78, clouds: 0.2, wind: 12 },
                { day: 1, temp: 82, clouds: 0.1, wind: 8 },
                { day: 2, temp: 85, clouds: 0.4, wind: 15 },
                { day: 3, temp: 79, clouds: 0.6, wind: 20 },
                { day: 4, temp: 76, clouds: 0.3, wind: 10 },
                { day: 5, temp: 80, clouds: 0.2, wind: 14 },
                { day: 6, temp: 83, clouds: 0.1, wind: 9 }
            ]
        };
    }

    predictNext24Hours() {
        const predictions = [];
        const now = new Date();
        
        for (let i = 0; i < 24; i++) {
            const futureHour = new Date(now.getTime() + i * 60 * 60 * 1000);
            const hour = futureHour.getHours();
            
            // Use historical patterns and weather data
            const historicalAvg = this.getHistoricalAverage(hour);
            const weatherAdjustment = this.getWeatherAdjustment(i);
            
            predictions.push({
                hour: hour,
                predictedDemand: historicalAvg * weatherAdjustment,
                confidence: 0.8 + Math.random() * 0.15,
                solarPrediction: this.calculateSolarProduction(hour, 0.8),
                tradingOpportunity: this.assessTradingOpportunity(hour, historicalAvg * weatherAdjustment)
            });
        }
        
        return predictions;
    }

    getHistoricalAverage(hour) {
        const sameHourData = this.historicalData.filter(d => d.timestamp.getHours() === hour);
        const sum = sameHourData.reduce((acc, d) => acc + d.demand, 0);
        return sum / sameHourData.length;
    }

    getWeatherAdjustment(hoursAhead) {
        const dayIndex = Math.floor(hoursAhead / 24);
        const weather = this.weatherData.forecast[dayIndex] || this.weatherData.forecast[0];
        
        // Temperature impact on AC/heating usage
        let tempFactor = 1;
        if (weather.temp > 80) tempFactor = 1.2; // More AC
        if (weather.temp < 70) tempFactor = 1.1; // More heating
        
        return tempFactor;
    }

    assessTradingOpportunity(hour, predictedDemand) {
        const solarProduction = this.calculateSolarProduction(hour, 0.8);
        const surplus = solarProduction - predictedDemand;
        
        if (surplus > 2) {
            return { type: 'sell', priority: 'high', expectedPrice: 0.18 };
        } else if (surplus < -2) {
            return { type: 'buy', priority: 'medium', expectedPrice: 0.22 };
        } else {
            return { type: 'hold', priority: 'low', expectedPrice: 0.20 };
        }
    }
}

// Blockchain integration for energy trading
class BlockchainEnergyTrader {
    constructor() {
        this.contractAddress = '0x742d35Cc6732C0532925a3b8D7c9F4e5B0A8C123';
        this.gasPrice = 20; // gwei
        this.networkId = 1; // Mainnet simulation
    }

    async createEnergyTrade(tradeData) {
        console.log('Creating blockchain trade:', tradeData);
        
        // Simulate smart contract interaction
        const transaction = {
            from: '0x' + Math.random().toString(16).substr(2, 40),
            to: this.contractAddress,
            value: '0x0',
            gas: '0x5208',
            gasPrice: '0x' + (this.gasPrice * 1e9).toString(16),
            data: this.encodeTradeData(tradeData),
            nonce: Math.floor(Math.random() * 1000)
        };

        // Simulate transaction mining
        return this.simulateTransaction(transaction);
    }

    encodeTradeData(tradeData) {
        // Simulate ABI encoding
        const encoded = '0x' + 
            'a9059cbb' + // Function selector for transfer
            Math.random().toString(16).substr(2, 64) + // Recipient address
            Math.floor(tradeData.energyAmount * 1000).toString(16).padStart(64, '0'); // Amount in wei-like units
        
        return encoded;
    }

    async simulateTransaction(transaction) {
        return new Promise((resolve, reject) => {
            // Simulate network delay
            setTimeout(() => {
                if (Math.random() > 0.05) { // 95% success rate
                    const receipt = {
                        transactionHash: '0x' + Math.random().toString(16).substr(2, 64),
                        blockNumber: Math.floor(18500000 + Math.random() * 1000),
                        blockHash: '0x' + Math.random().toString(16).substr(2, 64),
                        gasUsed: 21000 + Math.floor(Math.random() * 50000),
                        status: 1, // Success
                        logs: this.generateEventLogs(),
                        timestamp: Date.now()
                    };
                    
                    console.log('Transaction successful:', receipt);
                    resolve(receipt);
                } else {
                    reject(new Error('Transaction failed: Network congestion or insufficient gas'));
                }
            }, 2000 + Math.random() * 4000);
        });
    }

    generateEventLogs() {
        return [
            {
                address: this.contractAddress,
                topics: [
                    '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef', // Transfer event
                    '0x000000000000000000000000' + Math.random().toString(16).substr(2, 40),
                    '0x000000000000000000000000' + Math.random().toString(16).substr(2, 40)
                ],
                data: '0x' + Math.floor(Math.random() * 1000000).toString(16).padStart(64, '0')
            }
        ];
    }

    async getTokenBalance(address) {
        // Simulate token balance query
        return Math.floor(Math.random() * 1000 + 100);
    }
}

// Regulatory compliance and audit trail
class RegulatoryCompliance {
    constructor() {
        this.regulations = {
            'FERC_Order_2222': {
                name: 'FERC Order 2222',
                requirements: ['DER participation', 'Aggregation rules', 'Market access'],
                compliance: true
            },
            'NERC_CIP': {
                name: 'NERC CIP Standards',
                requirements: ['Cybersecurity', 'Data protection', 'System reliability'],
                compliance: true
            },
            'State_RPS': {
                name: 'State Renewable Portfolio Standards',
                requirements: ['Renewable certification', 'Tracking credits', 'Reporting'],
                compliance: true
            }
        };
        
        this.auditLog = [];
    }

    validateTrade(tradeData) {
        const validation = {
            isCompliant: true,
            violations: [],
            certifications: []
        };

        // Check energy source certification
        if (tradeData.source === 'solar' || tradeData.source === 'wind') {
            validation.certifications.push('REC_CERTIFIED');
        }

        // Check pricing compliance
        if (tradeData.pricePerKwh > 0.30) {
            validation.violations.push('EXCESSIVE_PRICING');
            validation.isCompliant = false;
        }

        // Check quantity limits
        if (tradeData.energyAmount > 50) {
            validation.violations.push('QUANTITY_LIMIT_EXCEEDED');
            validation.isCompliant = false;
        }

        // Log audit trail
        this.auditLog.push({
            timestamp: new Date().toISOString(),
            tradeId: tradeData.id || 'UNKNOWN',
            action: 'TRADE_VALIDATION',
            result: validation.isCompliant ? 'PASS' : 'FAIL',
            details: validation
        });

        return validation;
    }

    generateComplianceReport(period = 'monthly') {
        const report = {
            period: period,
            generatedAt: new Date().toISOString(),
            totalTrades: this.auditLog.filter(log => log.action === 'TRADE_VALIDATION').length,
            compliantTrades: this.auditLog.filter(log => 
                log.action === 'TRADE_VALIDATION' && log.result === 'PASS'
            ).length,
            violations: this.auditLog.filter(log => 
                log.action === 'TRADE_VALIDATION' && log.result === 'FAIL'
            ).length,
            regulatoryStatus: 'COMPLIANT'
        };

        report.complianceRate = (report.compliantTrades / report.totalTrades * 100).toFixed(2) + '%';
        
        return report;
    }
}

// Initialize advanced systems
const demandForecaster = new DemandForecaster();
const blockchainTrader = new BlockchainEnergyTrader();
const complianceManager = new RegulatoryCompliance();

// Enhanced trade processing with AI and blockchain
async function processAdvancedTrade(tradeData) {
    try {
        // Step 1: AI-powered price optimization
        const predictions = demandForecaster.predictNext24Hours();
        const currentHour = new Date().getHours();
        const forecast = predictions.find(p => p.hour === currentHour);
        
        if (forecast && forecast.tradingOpportunity.type !== tradeData.type) {
            console.warn('AI suggests different trade type:', forecast.tradingOpportunity);
        }

        // Step 2: Regulatory compliance check
        const compliance = complianceManager.validateTrade(tradeData);
        if (!compliance.isCompliant) {
            throw new Error('Trade violates regulations: ' + compliance.violations.join(', '));
        }

        // Step 3: Blockchain transaction
        const receipt = await blockchainTrader.createEnergyTrade(tradeData);
        
        // Step 4: Update local database
        energyDatabase.logTransaction({
            ...tradeData,
            blockchainHash: receipt.transactionHash,
            complianceStatus: 'APPROVED',
            aiRecommendation: forecast ? forecast.tradingOpportunity : null
        });

        return {
            success: true,
            transactionHash: receipt.transactionHash,
            blockNumber: receipt.blockNumber,
            message: 'Trade executed successfully with full compliance'
        };

    } catch (error) {
        console.error('Advanced trade processing failed:', error);
        return {
            success: false,
            error: error.message,
            message: 'Trade execution failed'
        };
    }
}

// Real-time grid monitoring and optimization
class GridOptimizer {
    constructor() {
        this.gridNodes = this.initializeGridNodes();
        this.loadBalancer = new LoadBalancer();
    }

    initializeGridNodes() {
        const nodes = [];
        for (let i = 0; i < 50; i++) {
            nodes.push({
                id: `NODE_${i}`,
                capacity: Math.random() * 100 + 50, // 50-150 kW capacity
                currentLoad: Math.random() * 80 + 10, // 10-90% loaded
                efficiency: Math.random() * 0.2 + 0.8, // 80-100% efficient
                status: Math.random() > 0.05 ? 'active' : 'maintenance',
                location: {
                    lat: 28.6139 + (Math.random() - 0.5) * 0.2,
                    lng: 77.2090 + (Math.random() - 0.5) * 0.2
                }
            });
        }
        return nodes;
    }

    optimizeEnergyDistribution() {
        const activeNodes = this.gridNodes.filter(node => node.status === 'active');
        const overloadedNodes = activeNodes.filter(node => node.currentLoad > 85);
        const underutilizedNodes = activeNodes.filter(node => node.currentLoad < 40);

        const optimizations = [];

        overloadedNodes.forEach(overloaded => {
            const nearestUnderutilized = this.findNearestNode(overloaded, underutilizedNodes);
            if (nearestUnderutilized) {
                const transferAmount = Math.min(
                    overloaded.currentLoad - 75,
                    nearestUnderutilized.capacity - nearestUnderutilized.currentLoad
                );

                optimizations.push({
                    from: overloaded.id,
                    to: nearestUnderutilized.id,
                    amount: transferAmount,
                    efficiency: (overloaded.efficiency + nearestUnderutilized.efficiency) / 2,
                    distance: this.calculateDistance(overloaded.location, nearestUnderutilized.location)
                });
            }
        });

        return optimizations;
    }

    findNearestNode(sourceNode, candidateNodes) {
        let nearest = null;
        let minDistance = Infinity;

        candidateNodes.forEach(candidate => {
            const distance = this.calculateDistance(sourceNode.location, candidate.location);
            if (distance < minDistance) {
                minDistance = distance;
                nearest = candidate;
            }
        });

        return nearest;
    }

    calculateDistance(loc1, loc2) {
        const R = 6371; // Earth's radius in kilometers
        const dLat = (loc2.lat - loc1.lat) * Math.PI / 180;
        const dLng = (loc2.lng - loc1.lng) * Math.PI / 180;
        const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
            Math.cos(loc1.lat * Math.PI / 180) * Math.cos(loc2.lat * Math.PI / 180) *
            Math.sin(dLng/2) * Math.sin(dLng/2);
        return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    }
}

class LoadBalancer {
    constructor() {
        this.balancingStrategies = ['peak_shaving', 'valley_filling', 'frequency_regulation'];
    }

    balanceLoad(gridData, demandForecast) {
        const strategy = this.selectOptimalStrategy(gridData, demandForecast);
        
        switch(strategy) {
            case 'peak_shaving':
                return this.peakShaving(gridData, demandForecast);
            case 'valley_filling':
                return this.valleyFilling(gridData, demandForecast);
            case 'frequency_regulation':
                return this.frequencyRegulation(gridData);
            default:
                return this.defaultBalancing(gridData);
        }
    }

    selectOptimalStrategy(gridData, forecast) {
        const peakLoad = Math.max(...forecast.map(f => f.predictedDemand));
        const avgLoad = forecast.reduce((sum, f) => sum + f.predictedDemand, 0) / forecast.length;
        const loadVariability = peakLoad / avgLoad;

        if (loadVariability > 1.5) return 'peak_shaving';
        if (loadVariability < 1.2) return 'valley_filling';
        return 'frequency_regulation';
    }

    peakShaving(gridData, forecast) {
        const peakHours = forecast.filter(f => f.predictedDemand > 8);
        const recommendations = [];

        peakHours.forEach(hour => {
            recommendations.push({
                hour: hour.hour,
                action: 'discharge_battery',
                amount: Math.min(5, hour.predictedDemand - 8),
                priority: 'high'
            });
        });

        return recommendations;
    }

    valleyFilling(gridData, forecast) {
        const lowHours = forecast.filter(f => f.predictedDemand < 4);
        const recommendations = [];

        lowHours.forEach(hour => {
            recommendations.push({
                hour: hour.hour,
                action: 'charge_battery',
                amount: Math.min(3, 4 - hour.predictedDemand),
                priority: 'medium'
            });
        });

        return recommendations;
    }

    frequencyRegulation(gridData) {
        return [{
            action: 'maintain_stability',
            target_frequency: 50.0, // Hz
            tolerance: 0.2,
            response_time: 2, // seconds
            priority: 'critical'
        }];
    }

    defaultBalancing(gridData) {
        return [{
            action: 'monitor',
            interval: 300, // 5 minutes
            priority: 'low'
        }];
    }
}

// Initialize grid optimization
const gridOptimizer = new GridOptimizer();

// Run grid optimization every 5 minutes
setInterval(() => {
    const optimizations = gridOptimizer.optimizeEnergyDistribution();
    if (optimizations.length > 0) {
        console.log('Grid optimizations recommended:', optimizations);
    }
}, 300000);

// Initialize dashboard with complete functionality
fetchEnergyData().then(data => {
    console.log('Green Energy Trading Platform initialized');
    console.log('AI Forecasting: Active');
    console.log('Blockchain Integration: Connected');
    console.log('Regulatory Compliance: Enabled');
    console.log('Grid Optimization: Running');
    console.log('Initial Data:', data);
});

// Export functions for external use (if needed)
window.GreenEnergyPlatform = {
    demandForecaster,
    blockchainTrader,
    complianceManager,
    gridOptimizer,
    processAdvancedTrade
};

// ----------------------------
// Live Consumption Integration
// ----------------------------

async function fetchLatestConsumption() {
    try {
        const res = await fetch(`${API_BASE}/api/consumption/latest`);
        const json = await res.json();
        return json;
    } catch (e) {
        console.error('Failed to fetch latest consumption', e);
        return { data: null };
    }
}

async function fetchConsumptionSummary() {
    try {
        const res = await fetch(`${API_BASE}/api/consumption/summary`);
        const json = await res.json();
        return json;
    } catch (e) {
        console.error('Failed to fetch summary', e);
        return {};
    }
}

async function fetchBillingSummary() {
    try {
        const res = await fetch(`${API_BASE}/api/billing/summary`);
        const json = await res.json();
        return json;
    } catch (e) {
        console.error('Failed to fetch billing summary', e);
        return {};
    }
}

async function updateLiveConsumptionUI() {
    const latest = await fetchLatestConsumption();
    const valueEl = document.getElementById('liveConsumptionValue');
    const timeEl = document.getElementById('liveConsumptionTime');
    if (valueEl && timeEl) {
        if (!latest || latest.data === null || latest.consumption_kwh === undefined) {
            valueEl.textContent = '-- kWh';
            timeEl.textContent = '--';
        } else {
            const kwh = latest.consumption_kwh ?? latest.data?.consumption_kwh;
            const ts = latest.timestamp ?? latest.data?.timestamp;
            valueEl.textContent = `${Number(kwh).toFixed(2)} kWh`;
            timeEl.textContent = ts || '';
        }
    }

    const summary = await fetchConsumptionSummary();
    const totalEl = document.getElementById('summaryTotalKwh');
    const avgEl = document.getElementById('summaryAvgKwh');
    const samplesEl = document.getElementById('summarySamples');
    if (totalEl && avgEl && samplesEl && summary) {
        if (summary.total_kwh !== undefined) totalEl.textContent = `${Number(summary.total_kwh).toFixed(2)} kWh`;
        if (summary.avg_kwh !== undefined) avgEl.textContent = `${Number(summary.avg_kwh).toFixed(2)} kWh`;
        if (summary.samples !== undefined) samplesEl.textContent = `${summary.samples}`;
    }

    // Link other widgets to live values as a placeholder approximation
    const usageTillNowEl = document.getElementById('usageTillNow');
    if (usageTillNowEl && summary && summary.total_kwh !== undefined) {
        usageTillNowEl.textContent = `Till Now: ${Number(summary.total_kwh).toFixed(1)} kWh`;
    }
    const usagePredictedEl = document.getElementById('usagePredicted');
    if (usagePredictedEl && summary && summary.total_kwh !== undefined) {
        // naive projection: assume 24h target of 24 * avg_kwh over samples interval; for now, show total as placeholder
        usagePredictedEl.textContent = `Predicted: ${Number(summary.total_kwh * 2).toFixed(0)} kWh`;
    }
    const costTotalEl = document.getElementById('costPredictedTotal');
    if (costTotalEl) {
        const billing = await fetchBillingSummary();
        if (billing && billing.estimated_cost !== undefined) {
            costTotalEl.innerHTML = `Total<br>${formatCurrency(Number(billing.estimated_cost).toFixed(2))}`;
        }
    }
}

async function updateSimStatus() {
    try {
        const res = await fetch(`${API_BASE}/api/sim/status`);
        const json = await res.json();
        const statusEl = document.getElementById('simStatus');
        if (statusEl) {
            statusEl.textContent = `Simulation: ${json.running ? 'Running' : 'Stopped'}${json.pid ? ` (PID ${json.pid})` : ''}`;
        }
    } catch (e) {
        console.error('Failed to fetch sim status', e);
    }
}

async function startSimulation() {
    try {
        const res = await fetch(`${API_BASE}/api/sim/start`, { method: 'POST' });
        const data = await res.json();
        if (!res.ok || data.error) {
            console.error('Start simulation failed:', data);
            alert(`Failed to start simulation: ${data.error || res.status}`);
        } else {
            console.log('Simulation started:', data);
        }
        await updateSimStatus();
    } catch (e) {
        console.error('Failed to start simulation', e);
        alert('Failed to start simulation. See console for details.');
    }
}

async function stopSimulation() {
    try {
        const res = await fetch(`${API_BASE}/api/sim/stop`, { method: 'POST' });
        const data = await res.json();
        if (!res.ok || data.error) {
            console.error('Stop simulation failed:', data);
            alert(`Failed to stop simulation: ${data.error || res.status}`);
        } else {
            console.log('Simulation stopped:', data);
        }
        await updateSimStatus();
    } catch (e) {
        console.error('Failed to stop simulation', e);
        alert('Failed to stop simulation. See console for details.');
    }
}

document.addEventListener('DOMContentLoaded', () => {
    const startBtn = document.getElementById('startSimBtn');
    const stopBtn = document.getElementById('stopSimBtn');
    if (startBtn) startBtn.addEventListener('click', startSimulation);
    if (stopBtn) stopBtn.addEventListener('click', stopSimulation);

    // Initial fetch
    updateLiveConsumptionUI();
    updateSimStatus();
    // Poll every 5s
    setInterval(() => {
        updateLiveConsumptionUI();
        updateSimStatus();
    }, 5000);
});

// ----------------------------
// Model retrain integration
// ----------------------------
async function fetchModelStatus() {
    try {
        const res = await fetch(`${API_BASE}/api/model/status`);
        return await res.json();
    } catch (e) {
        console.error('Failed to fetch model status', e);
        return {};
    }
}

async function retrainModel() {
    try {
        const res = await fetch(`${API_BASE}/api/model/retrain`, { method: 'POST' });
        const data = await res.json();
        if (!res.ok || data.error) {
            alert(`Failed to start retrain: ${data.error || res.status}`);
        } else {
            alert('Model retraining started.');
        }
        await updateModelStatus();
    } catch (e) {
        console.error('Failed to retrain', e);
        alert('Failed to retrain. See console for details.');
    }
}

async function updateModelStatus() {
    const status = await fetchModelStatus();
    const textEl = document.getElementById('modelStatusText');
    const lastEl = document.getElementById('lastRetrainAt');
    if (textEl) textEl.textContent = `Status: ${status.running ? 'Training' : 'Idle'}${status.pid ? ` (PID ${status.pid})` : ''}`;
    if (lastEl) lastEl.textContent = status.last_retrain || '--';

    // Notify user when training finishes (transition from running -> idle)
    if (typeof window.__prevModelRunning === 'undefined') {
        window.__prevModelRunning = !!status.running;
    } else {
        if (window.__prevModelRunning && !status.running) {
            alert('Model training finished successfully.');
        }
        window.__prevModelRunning = !!status.running;
    }
}

document.addEventListener('DOMContentLoaded', () => {
    const retrainBtn = document.getElementById('retrainBtn');
    if (retrainBtn) retrainBtn.addEventListener('click', retrainModel);
    updateModelStatus();
    setInterval(updateModelStatus, 5000);
});

// ----------------------------
// Forecast chart & prediction form
// ----------------------------
let forecastChart = null;

// ----------------------------
// Usage History (table + chart)
// ----------------------------
let usageChart = null;

function initUsagePage() {
    console.log('Initializing Usage History page...');
    const rangeSel = document.getElementById('usageRange');
    const refreshBtn = document.getElementById('usageRefresh');
    if (rangeSel) {
        rangeSel.addEventListener('change', loadUsageHistory);
        console.log('Range selector found and event listener added');
    } else {
        console.warn('Range selector not found');
    }
    if (refreshBtn) {
        refreshBtn.addEventListener('click', loadUsageHistory);
        console.log('Refresh button found and event listener added');
    } else {
        console.warn('Refresh button not found');
    }
    loadUsageHistory();
}

async function loadUsageHistory() {
    try {
        console.log('Loading usage history...');
        const rangeSel = document.getElementById('usageRange');
        if (!rangeSel) {
            console.warn('Range selector not found in loadUsageHistory');
            return;
        }
        const val = rangeSel.value;
        console.log('Selected filter value:', val);
        
        let url = `${API_BASE}/api/consumption/history`;
        if (val.startsWith('limit:')) {
            const limit = val.split(':')[1];
            url += `?limit=${limit}`;
            console.log('Using limit mode:', limit);
        } else {
            url += `?range=${val}`;
            console.log('Using range mode:', val);
        }
        
        console.log('Fetching from URL:', url);
        const res = await fetch(url);
        
        if (!res.ok) {
            throw new Error(`HTTP ${res.status}: ${res.statusText}`);
        }
        
        const data = await res.json();
        console.log('Received data:', data);
        
        if (data.error) {
            throw new Error(data.error);
        }
        
        const series = data.series || [];
        console.log('Series length:', series.length);
        
        if (series.length === 0) {
            console.warn('No data returned from API');
            // Show empty state
            renderUsageTable([]);
            renderUsageChart([]);
            return;
        }
        
        renderUsageTable(series);
        renderUsageChart(series);
    } catch (e) {
        console.error('Failed to load usage history', e);
        // Show error state
        const tbody = document.getElementById('usageTableBody');
        if (tbody) {
            tbody.innerHTML = `<tr><td colspan="2" style="text-align: center; color: #ef4444;">Error: ${e.message}</td></tr>`;
        }
    }
}

function renderUsageTable(series) {
    const tbody = document.getElementById('usageTableBody');
    const countEl = document.getElementById('usageCount');
    if (!tbody) return;
    
    tbody.innerHTML = '';
    const frag = document.createDocumentFragment();
    
    // Update count
    if (countEl) {
        countEl.textContent = `${series.length} record${series.length !== 1 ? 's' : ''}`;
    }
    
    // Render last 200 rows max to avoid DOM overload
    const display = series.slice(-200);
    
    // Calculate trend for each row
    const trends = calculateTrends(display);
    
    display.forEach((row, index) => {
        const tr = document.createElement('tr');
        tr.style.borderBottom = '1px solid #374151';
        
        // Date & Time column
        const tdDateTime = document.createElement('td');
        tdDateTime.style.padding = '8px 12px';
        
        // Consumption column
        const tdConsumption = document.createElement('td');
        tdConsumption.style.padding = '8px 12px';
        tdConsumption.style.fontWeight = '600';
        
        // Hour column
        const tdHour = document.createElement('td');
        tdHour.style.padding = '8px 12px';
        tdHour.style.textAlign = 'center';
        
        // Day column
        const tdDay = document.createElement('td');
        tdDay.style.padding = '8px 12px';
        
        // Status column
        const tdStatus = document.createElement('td');
        tdStatus.style.padding = '8px 12px';
        tdStatus.style.textAlign = 'center';
        
        // Trend column
        const tdTrend = document.createElement('td');
        tdTrend.style.padding = '8px 12px';
        tdTrend.style.textAlign = 'center';
        
        try {
            const date = new Date(row.timestamp);
            const now = new Date();
            const isToday = date.toDateString() === now.toDateString();
            const isYesterday = date.toDateString() === new Date(now - 24*60*60*1000).toDateString();
            
            // Date & Time
            let timeStr;
            if (isToday) {
                timeStr = `Today ${date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}`;
            } else if (isYesterday) {
                timeStr = `Yesterday ${date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}`;
            } else {
                timeStr = date.toLocaleDateString('en-US', { 
                    month: 'short', 
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                });
            }
            tdDateTime.textContent = timeStr;
            
            // Hour
            tdHour.textContent = `${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
            
            // Day
            const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
            tdDay.textContent = dayNames[date.getDay()];
            
        } catch (e) {
            tdDateTime.textContent = row.timestamp;
            tdHour.textContent = '--';
            tdDay.textContent = '--';
        }
        
        // Consumption
        const kwh = Number(row.kwh);
        tdConsumption.textContent = `${kwh.toFixed(3)} kWh`;
        
        // Status (based on consumption level) - Adjusted for realistic 5-7 kWh/day
        // Based on actual data: avg ~0.105 kWh per 15-min reading
        const statusSpan = document.createElement('span');
        if (kwh < 0.03) {  // Very low (night time, < 30% of average)
            statusSpan.textContent = 'Very Low';
            statusSpan.style.color = '#10b981';
            statusSpan.style.backgroundColor = '#064e3b';
            statusSpan.style.padding = '2px 8px';
            statusSpan.style.borderRadius = '12px';
            statusSpan.style.fontSize = '0.75em';
        } else if (kwh < 0.08) {  // Low (off-peak, 30-75% of average)
            statusSpan.textContent = 'Low';
            statusSpan.style.color = '#22c55e';
            statusSpan.style.backgroundColor = '#14532d';
            statusSpan.style.padding = '2px 8px';
            statusSpan.style.borderRadius = '12px';
            statusSpan.style.fontSize = '0.75em';
        } else if (kwh < 0.15) {  // Normal (typical, 75-140% of average)
            statusSpan.textContent = 'Normal';
            statusSpan.style.color = '#3b82f6';
            statusSpan.style.backgroundColor = '#1e3a8a';
            statusSpan.style.padding = '2px 8px';
            statusSpan.style.borderRadius = '12px';
            statusSpan.style.fontSize = '0.75em';
        } else {  // High (peak times, > 140% of average)
            statusSpan.textContent = 'High';
            statusSpan.style.color = '#ef4444';
            statusSpan.style.backgroundColor = '#7f1d1d';
            statusSpan.style.padding = '2px 8px';
            statusSpan.style.borderRadius = '12px';
            statusSpan.style.fontSize = '0.75em';
        }
        tdStatus.appendChild(statusSpan);
        
        // Trend (adjusted for smaller consumption values)
        const trend = trends[index];
        const trendSpan = document.createElement('span');
        if (trend > 0.02) {  // Increased threshold for smaller values
            trendSpan.textContent = '↗';
            trendSpan.style.color = '#ef4444';
        } else if (trend < -0.02) {  // Decreased threshold for smaller values
            trendSpan.textContent = '↘';
            trendSpan.style.color = '#10b981';
        } else {
            trendSpan.textContent = '→';
            trendSpan.style.color = '#6b7280';
        }
        trendSpan.style.fontSize = '1.2em';
        tdTrend.appendChild(trendSpan);
        
        // Append all cells
        tr.appendChild(tdDateTime);
        tr.appendChild(tdConsumption);
        tr.appendChild(tdHour);
        tr.appendChild(tdDay);
        tr.appendChild(tdStatus);
        tr.appendChild(tdTrend);
        
        frag.appendChild(tr);
    });
    
    tbody.appendChild(frag);
}

function calculateTrends(series) {
    const trends = [];
    for (let i = 0; i < series.length; i++) {
        if (i === 0) {
            trends.push(0); // No trend for first item
        } else {
            const current = Number(series[i].kwh);
            const previous = Number(series[i - 1].kwh);
            trends.push(current - previous);
        }
    }
    return trends;
}

function renderUsageChart(series) {
    const canvas = document.getElementById('usageChart');
    if (!canvas) return;
    
    if (usageChart) {
        usageChart.destroy();
    }
    
    if (series.length === 0) {
        // Show empty state
        usageChart = new Chart(canvas, {
            type: 'line',
            data: {
                labels: ['No Data'],
                datasets: [{
                    label: 'kWh',
                    data: [0],
                    borderColor: 'rgba(107, 114, 128, 0.5)',
                    backgroundColor: 'rgba(107, 114, 128, 0.1)',
                    pointRadius: 0,
                    tension: 0.25,
                    borderWidth: 2,
                    fill: true
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: { enabled: false }
                },
                scales: {
                    x: { display: false },
                    y: { display: false }
                }
            }
        });
        return;
    }
    
    const labels = series.map(s => {
        try {
            const d = new Date(s.timestamp);
            return `${d.getHours().toString().padStart(2,'0')}:${d.getMinutes().toString().padStart(2,'0')}`;
        } catch { return s.timestamp; }
    });
    const values = series.map(s => Number(s.kwh));

    usageChart = new Chart(canvas, {
        type: 'line',
        data: {
            labels,
            datasets: [{
                label: 'kWh',
                data: values,
                borderColor: 'rgba(59, 130, 246, 1)',
                backgroundColor: 'rgba(59, 130, 246, 0.25)',
                pointRadius: 0,
                tension: 0.25,
                borderWidth: 2,
                fill: true
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: true, labels: { color: '#ffffff' } },
                tooltip: {
                    backgroundColor: 'rgba(0,0,0,0.8)',
                    titleColor: '#fff',
                    bodyColor: '#fff',
                    callbacks: {
                        title: function(context) {
                            const index = context[0].dataIndex;
                            const timestamp = series[index].timestamp;
                            try {
                                const date = new Date(timestamp);
                                return date.toLocaleString('en-US', {
                                    month: 'short',
                                    day: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit'
                                });
                            } catch {
                                return timestamp;
                            }
                        },
                        label: (ctx) => `${ctx.parsed.y.toFixed(3)} kWh`
                    }
                }
            },
            scales: {
                x: {
                    ticks: { color: '#ffffff', maxTicksLimit: 12 },
                    grid: { color: 'rgba(255,255,255,0.08)' },
                    title: { display: true, text: 'Time', color: '#ffffff' }
                },
                y: {
                    beginAtZero: true,
                    ticks: { color: '#ffffff' },
                    grid: { color: 'rgba(255,255,255,0.08)' },
                    title: { display: true, text: 'kWh', color: '#ffffff' }
                }
            }
        }
    });
}

function renderForecastChart() {
    const canvas = document.getElementById('forecastChart');
    if (!canvas) return;
    
    // Destroy existing chart if it exists
    if (forecastChart) {
        forecastChart.destroy();
    }
    
    // Create new Chart.js chart
    forecastChart = new Chart(canvas, {
        type: 'bar',
        data: {
            labels: [],
            datasets: [{
                label: 'Energy Consumption (kWh)',
                data: [],
                backgroundColor: 'rgba(16, 185, 129, 0.8)',
                borderColor: 'rgba(16, 185, 129, 1)',
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                title: {
                    display: true,
                    text: 'Next 24 Hours Energy Forecast',
                    color: '#ffffff',
                    font: {
                        size: 16,
                        weight: 'bold'
                    }
                },
                legend: {
                    display: true,
                    labels: {
                        color: '#ffffff'
                    }
                },
                tooltip: {
                    backgroundColor: 'rgba(0, 0, 0, 0.8)',
                    titleColor: '#ffffff',
                    bodyColor: '#ffffff',
                    callbacks: {
                        title: function(context) {
                            const dataIndex = context[0].dataIndex;
                            const hour = context[0].label;
                            return `Hour ${hour}:00`;
                        },
                        label: function(context) {
                            return `Consumption: ${context.parsed.y.toFixed(2)} kWh`;
                        }
                    }
                }
            },
            scales: {
                x: {
                    title: {
                        display: true,
                        text: 'Hour of Day',
                        color: '#ffffff'
                    },
                    ticks: {
                        color: '#ffffff',
                        maxTicksLimit: 12
                    },
                    grid: {
                        color: 'rgba(255, 255, 255, 0.1)'
                    }
                },
                y: {
                    title: {
                        display: true,
                        text: 'Energy Consumption (kWh)',
                        color: '#ffffff'
                    },
                    ticks: {
                        color: '#ffffff',
                        callback: function(value) {
                            return value.toFixed(1) + ' kWh';
                        }
                    },
                    grid: {
                        color: 'rgba(255, 255, 255, 0.1)'
                    },
                    beginAtZero: true
                }
            }
        }
    });
    
    // Load initial data
    updateForecastChart();
}

async function updateForecastChart() {
    if (!forecastChart) return;
    
    try {
        const res = await fetch(`${API_BASE}/api/forecast/next24`);
        const data = await res.json();
        const series = data.series || [];
        
        if (series.length === 0) {
            console.warn('No forecast data available');
            return;
        }
        
        // Update chart data
        const labels = series.map(s => s.hour);
        const values = series.map(s => s.kwh);
        
        forecastChart.data.labels = labels;
        forecastChart.data.datasets[0].data = values;
        forecastChart.update();
        
        // Update peak/low text
        const peakEl = document.getElementById('peakText');
        const lowEl = document.getElementById('lowText');
        if (peakEl && lowEl && series.length > 0) {
            const peak = series.reduce((a, b) => (a.kwh > b.kwh ? a : b));
            const low = series.reduce((a, b) => (a.kwh < b.kwh ? a : b));
            peakEl.textContent = `Peak: ${peak.kwh.toFixed(1)} kWh at ${peak.hour}:00`;
            lowEl.textContent = `Low: ${low.kwh.toFixed(1)} kWh at ${low.hour}:00`;
        }
        
        // Log any errors from the API
        if (data.errors && data.errors.length > 0) {
            console.warn('Forecast errors:', data.errors);
        }
        
    } catch (error) {
        console.error('Failed to update forecast chart:', error);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    const predBtn = document.getElementById('predBtn');
    if (predBtn) {
        predBtn.addEventListener('click', async () => {
            const m = Number(document.getElementById('predMonth').value);
            const d = Number(document.getElementById('predDOW').value);
            const h = Number(document.getElementById('predHour').value);
            if (Number.isNaN(m) || Number.isNaN(d) || Number.isNaN(h)) {
                alert('Please enter valid month, day of week, and hour');
                return;
            }
            try {
                const res = await fetch(`${API_BASE}/api/predict`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ month: m, day_of_week: d, hour: h })
                });
                const json = await res.json();
                const out = document.getElementById('predResult');
                if (res.ok) {
                    out.textContent = `${Number(json.prediction_kwh).toFixed(2)} kWh`;
                } else {
                    out.textContent = 'Error';
                    alert(json.error || 'Prediction failed');
                }
            } catch (e) {
                alert('Prediction failed');
            }
        });
    }
    // Refresh chart periodically
    setInterval(updateForecastChart, 60000);
});

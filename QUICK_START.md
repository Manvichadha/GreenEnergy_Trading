# Quick Start Guide - Energy Trading Platform

## ✅ All Issues Fixed!

### What's Been Fixed:
1. **✓ Self-trading prevention** - Users can't buy/sell their own orders
2. **✓ Token transfers working** - Tokens actually transfer between users during trades
3. **✓ Zero balance issue** - "Get Tokens" button appears if balance is low
4. **✓ Blockchain integration** - Using burn-mint approach for ephemeral wallets

## Starting the System

### 1. Start Hardhat Node
```bash
cd blockchain
npx hardhat node
```
Keep this terminal running.

### 2. Deploy Contracts (in a new terminal)
```bash
cd blockchain
npx hardhat run scripts/deploy_contracts.js --network localhost
```

### 3. Start the API
```bash
cd ..
python3 api.py
```

The browser will open automatically at `http://localhost:5001`

## Using the Trading System

### First Login
1. Go to `http://localhost:5001/login`
2. Create an account or login
3. You'll be automatically redirected to the dashboard
4. A fresh wallet is created with your address shown

### Getting Tokens
When you login, the system tries to mint 10,000 KWH tokens automatically.

**If you see 0 tokens:**
1. Go to the **Energy Trading** page
2. Look at the "Session Wallet" card
3. Click the green **"Get 10,000 Tokens"** button
4. Your balance will update to 10,000 KWH tokens

### Creating a Trade

#### To Sell Energy:
1. Select "Sell Energy" from dropdown
2. Enter amount (e.g., 50 kWh)
3. Click "Submit Trade"
4. Your order appears in "Available Trades"

#### To Buy Energy:
1. Select "Buy Energy" from dropdown
2. Enter amount (e.g., 30 kWh)
3. Click "Submit Trade"

### Executing Trades

**Important:** You can only trade with OTHER users' orders, not your own!

#### Testing with Multiple Users:
1. Open an **incognito/private browser window**
2. Go to `http://localhost:5001/login`
3. Create a different account (different email)
4. Get tokens using the "Get 10,000 Tokens" button
5. Now you can trade between the two accounts!

**To buy someone's sell order:**
- Find a SELL order in "Available Trades" (not marked as "Your Order")
- Click the "Buy" button
- Tokens transfer from seller to you
- Balance updates automatically

**To sell to someone's buy order:**
- Find a BUY order in "Available Trades" (not marked as "Your Order")
- Click the "Sell" button
- Tokens transfer from you to buyer
- Balance updates automatically

## Checking System Status

### Quick Status Check:
```bash
python3 check_blockchain.py
```

### Full Test:
```bash
python3 test_blockchain.py
```

### Token Transfer Test:
```bash
python3 test_token_transfer.py
```

## How It Works

### Session Wallets
- Each login creates a fresh ephemeral wallet
- Wallet address shown in the trading page
- Private key stored only in your session (not exposed to UI)

### Token System
- Initial balance: 10,000 KWH tokens
- 1 Token = 0.01 kWh (configurable)
- Tokens are ERC20 on local blockchain

### Trading Mechanism
When a trade is executed:
1. **Validation** - Checks if trader has enough tokens
2. **Self-trade check** - Prevents trading with own orders
3. **Burn** - Burns tokens from seller's address
4. **Mint** - Mints tokens to buyer's address
5. **Settlement** - Records transaction on blockchain
6. **Update** - Order marked as filled, balances refresh

### Why Burn-Mint?
Since users have ephemeral wallets that aren't unlocked on the Hardhat node, we can't execute transfers directly from their accounts. Instead:
- The deployer account (unlocked on Hardhat) acts as facilitator
- Burns tokens from sender
- Mints tokens to receiver
- Net effect: same as a transfer, fully auditable on-chain

## Troubleshooting

### "Get Tokens" button doesn't appear
- Refresh the page
- Check browser console for errors
- Verify blockchain connection: `python3 check_blockchain.py`

### Tokens don't transfer after trade
- Check that contracts were deployed: `ls blockchain_config.json`
- Restart the API: `python3 api.py`
- Check Hardhat node is still running

### "You cannot buy your own order" error
- This is correct! You need another user to trade with
- Open an incognito window and create a second account

### Balance shows 0 after login
1. Click "Get 10,000 Tokens" button
2. Wait 2-3 seconds
3. Balance should update
4. If not, check API logs for errors

## API Endpoints

### Get Token Balance
```bash
curl http://localhost:5001/api/wallet/token-balance \
  -H "Cookie: session=YOUR_SESSION"
```

### Manual Token Mint
```bash
curl -X POST http://localhost:5001/api/wallet/mint-initial-tokens \
  -H "Cookie: session=YOUR_SESSION"
```

### Blockchain Status
```bash
curl http://localhost:5001/api/blockchain/status
```

## Features

### ✓ Implemented
- User authentication with session management
- Automatic wallet creation on login
- Initial token minting (10,000 KWH)
- Create buy/sell orders
- Execute trades with token transfer
- Self-trading prevention
- Real-time balance updates
- Blockchain transaction recording
- Settlement tracking

### 🚧 Future Enhancements
- Price discovery (currently fixed price)
- Order book matching engine
- Escrow for pending trades
- Transaction history
- Wallet export/import
- Multi-token support

## Environment Variables

```bash
# Blockchain provider (default: http://127.0.0.1:8545)
export WEB3_PROVIDER_URI="http://127.0.0.1:8545"

# Initial tokens per user (default: 10000)
export INITIAL_TOKENS="10000"

# Market price (default: 1e15 wei per kWh)
export MARKET_PRICE_PER_KWH_WEI="1000000000000000"
```

## Need Help?

1. Check `BLOCKCHAIN_TROUBLESHOOTING.md` for detailed debugging
2. Run `python3 test_blockchain.py` to verify setup
3. Check Hardhat console for transaction logs
4. Review API logs for error messages

## Success! 🎉

Your energy trading platform is now fully operational with:
- ✅ Working blockchain integration
- ✅ Token minting and transfers
- ✅ Self-trading prevention
- ✅ Multi-user trading support
- ✅ Real-time balance updates

Happy trading!

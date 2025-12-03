# Token Economics - Energy Trading Platform

## Overview

The platform uses KWH tokens as the medium of exchange for energy trading. The token system is designed to be sustainable and realistic.

## How It Works

### 🎁 Initial Token Allocation

**New users receive 10,000 KWH tokens on signup** (one-time only)
- Tokens are minted automatically when you create an account
- This is your **starting capital** to begin trading
- **No additional free tokens** - you must earn more through trading

### 💰 Earning Tokens

**The ONLY way to earn more tokens is by SELLING energy:**

1. **Create a Sell Order**
   - Go to Energy Trading page
   - Select "Sell Energy"
   - Enter amount of energy you want to sell
   - Submit the order
   - **NO TOKENS REQUIRED** - you're providing energy, not buying it

2. **Sell to a Buy Order**
   - Find an open "BUY" order (not your own)
   - Click "Sell" button
   - You receive tokens from the buyer
   - **NO TOKENS REQUIRED** - you earn tokens by selling

### 💸 Spending Tokens

**Tokens are required when BUYING energy:**

1. **Create a Buy Order**
   - Select "Buy Energy"
   - Enter amount
   - **Tokens will be deducted** when someone fills your order

2. **Buy from a Sell Order**
   - Find an open "SELL" order (not your own)
   - Click "Buy" button  
   - **You must have enough tokens** to complete the purchase
   - Tokens transfer from you to the seller

## Token Flow Examples

### Example 1: User With Surplus Energy

```
User A (has surplus solar energy, low on tokens):
├─ Balance: 100 KWH tokens
├─ Creates SELL order: 50 kWh
├─ User B buys the order
└─ New Balance: 150 KWH tokens ✅ (earned 50 tokens)
```

### Example 2: User Buying Energy

```
User B (needs energy, has tokens):
├─ Balance: 5000 KWH tokens
├─ Buys from User A's SELL order: 50 kWh
├─ Transfers 50 tokens to User A
└─ New Balance: 4950 KWH tokens (spent 50 tokens)
```

### Example 3: Trading Cycle

```
1. Alice starts with 10,000 tokens (signup bonus)
2. Alice generates 100 kWh solar surplus
3. Alice creates SELL order for 100 kWh
4. Bob buys Alice's order for 100 tokens
5. Alice now has 10,100 tokens ✅
6. Bob used 100 tokens, has 9,900 left
7. Next day, Alice needs to buy 50 kWh
8. Alice buys from Bob's SELL order
9. Alice now has 10,050 tokens
10. Bob now has 9,950 tokens
```

## Key Rules

### ✅ What You CAN Do

- ✅ Create unlimited SELL orders (no tokens needed)
- ✅ Sell to any BUY order (earn tokens, no balance required)
- ✅ Create BUY orders (tokens reserved when filled)
- ✅ Buy from SELL orders (if you have enough tokens)
- ✅ Earn unlimited tokens by selling surplus energy

### ❌ What You CANNOT Do

- ❌ Get free tokens after signup (must earn through trading)
- ❌ Trade with your own orders (self-trading blocked)
- ❌ Buy energy without sufficient tokens
- ❌ Mint tokens manually (no "Get Tokens" button)

## Economic Design

### Why This Works

1. **Sustainable Economy**
   - Tokens aren't infinite - creates real value
   - Encourages energy production and selling
   - Rewards users with surplus renewable energy

2. **Fair Market**
   - Sellers don't need capital to participate
   - Anyone can earn tokens by providing energy
   - Buyers need tokens, creating demand

3. **Incentivizes Green Energy**
   - Solar panel owners can always sell surplus
   - Even with 0 tokens, you can start earning
   - Encourages renewable energy generation

### Token Scarcity

- **Initial Supply**: 10,000 tokens per user (one-time)
- **No Inflation**: No additional minting after signup
- **Circulation**: Tokens move between users through trades
- **Earning**: Only through providing energy (selling)

## Scenarios

### Scenario 1: User Runs Out of Tokens

```
Problem: Alice spent all her tokens buying energy
Solution: 
1. Wait for surplus energy generation (solar, wind, etc.)
2. Create SELL orders to earn tokens back
3. No tokens needed to sell - just provide energy!
```

### Scenario 2: New User Wants to Trade

```
New User Bob:
1. Signs up → Receives 10,000 tokens ✅
2. Has two options:
   a) BUY energy (spend tokens)
   b) SELL energy (earn tokens)
3. If generating renewable energy → Start by SELLING
4. If only consuming → Use initial tokens wisely
```

### Scenario 3: Active Trader

```
Carol (active solar panel owner):
- Generates 200 kWh daily
- Consumes 150 kWh daily
- Net surplus: 50 kWh daily
- Strategy:
  1. Sell 50 kWh daily = earn ~50 tokens/day
  2. Accumulate tokens over time
  3. Buy energy on cloudy days when production is low
  4. Sustainable trading cycle ♻️
```

## Best Practices

### For Sellers (Energy Producers)

✅ **DO:**
- Create SELL orders for your surplus energy
- Price competitively to attract buyers
- Sell consistently to build up token reserve

❌ **DON'T:**
- Hoard energy - sell surplus immediately
- Overprice - orders won't fill
- Wait for tokens before selling (not needed!)

### For Buyers (Energy Consumers)

✅ **DO:**
- Monitor your token balance
- Buy energy when prices are good
- Generate some energy to earn tokens back

❌ **DON'T:**
- Spend all your tokens at once
- Buy energy you don't need
- Ignore SELL opportunities if you have surplus

## Technical Details

### Token Contract

- **Type**: ERC20 Token
- **Name**: KWhToken (KWH)
- **Decimals**: 18
- **Functions**:
  - `mint(address, amount)` - Owner only, used for signup
  - `burn(address, amount)` - Owner only, for trade facilitation
  - `transfer(to, amount)` - Standard ERC20 transfer
  - `balanceOf(address)` - Check balance

### Trading Mechanism

When you BUY energy:
```
1. Check: Buyer has enough tokens
2. Burn: Tokens from buyer's address
3. Mint: Tokens to seller's address
4. Record: Settlement on blockchain
5. Update: Order status to "filled"
```

When you SELL energy:
```
1. No balance check needed ✅
2. Check: Buyer has enough tokens
3. Burn: Tokens from buyer's address
4. Mint: Tokens to seller's address (YOU earn!)
5. Record: Settlement on blockchain
```

## FAQ

**Q: I ran out of tokens, how do I get more?**
A: Sell your surplus energy! No tokens required to create SELL orders.

**Q: Can I get free tokens after signup?**
A: No. The 10,000 initial tokens are a one-time bonus. Earn more by selling energy.

**Q: Do I need tokens to sell energy?**
A: NO! Selling energy EARNS you tokens. You don't need any balance to sell.

**Q: What if I have 0 tokens?**
A: You can still create SELL orders and earn tokens back. Tokens are only needed for buying.

**Q: Can I trade with myself?**
A: No, self-trading is blocked to prevent gaming the system.

**Q: What's the point of the token system?**
A: It creates a sustainable marketplace where energy producers are rewarded and consumers pay fair market value.

## Summary

🎯 **Key Takeaway**: 
- **Sellers** = Energy providers (earn tokens, no balance needed)
- **Buyers** = Energy consumers (spend tokens, balance required)
- **Starting capital** = 10,000 tokens (signup only)
- **Sustainability** = Earn by selling, spend by buying

This creates a **realistic energy marketplace** where renewable energy producers are incentivized to participate and can always earn tokens, while consumers must budget their token usage wisely.

---

**Happy Trading!** 🌱⚡💰

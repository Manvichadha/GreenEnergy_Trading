# Project Structure

```
energy-trading-platform/
├── README.md                   # Main project documentation
├── DOCUMENTATION.md            # Documentation overview
├── QUICK_START.md              # Setup and getting started guide
├── TOKEN_ECONOMICS.md          # Token system explanation
├── BLOCKCHAIN_IMPROVEMENTS.md  # Future enhancements roadmap
├── LICENSE                     # MIT License
├── .gitignore                  # Git ignore rules
├── requirements.txt            # Python dependencies
├── create_tables.sql           # Database schema
├── blockchain_config.json      # Blockchain connection settings
├── orders.json                 # Trading orders storage
├── mosquitto.conf             # MQTT broker configuration
│
├── api.py                      # Main Flask API server
├── app.js                      # Frontend application logic
├── blockchain_integration.py    # Blockchain interaction layer
├── model.py                    # Machine learning models
├── ingest_service.py           # Data ingestion service
├── meter_sim.py                # Meter simulation
│
├── index3.html                 # Main frontend interface
├── login.html                  # Login page
├── blockchain.html             # Blockchain dashboard
├── styles.css                  # CSS styling
│
├── blockchain/                 # Smart contracts and blockchain tools
│   ├── contracts/              # Solidity smart contracts
│   │   ├── kwhtoken.sol        # Energy token contract
│   │   ├── market.sol          # Trading marketplace
│   │   ├── meter_reg.sol       # Meter registry
│   │   └── escrow.sol          # Escrow system
│   ├── scripts/                # Deployment scripts
│   │   └── deploy_contracts.js # Main deployment script
│   ├── artifacts/              # Compiled contract artifacts
│   ├── types/                  # TypeScript types
│   ├── hardhat.config.ts       # Hardhat configuration
│   └── package.json            # Node.js dependencies
│
└── __pycache__/                # Python cache (ignored in .gitignore)
```

## Key Directories

### Root Level
Contains main application files, documentation, and configuration.

### blockchain/
Houses all smart contract-related code and tools:
- `contracts/` - Solidity source files
- `scripts/` - Deployment and utility scripts
- `artifacts/` - Compiled contracts and ABIs
- `types/` - Auto-generated TypeScript types

## File Categories

### Core Application
- `api.py` - Flask backend API
- `app.js` - Frontend JavaScript
- `index3.html` - Main user interface

### Smart Contracts
- `kwhtoken.sol` - ERC-20 energy token
- `market.sol` - Trading marketplace
- `meter_reg.sol` - Meter verification
- `escrow.sol` - Secure transactions

### Data & Configuration
- `create_tables.sql` - Database schema
- `orders.json` - Trading orders
- `blockchain_config.json` - Blockchain settings

### Documentation
- `README.md` - Project overview
- `QUICK_START.md` - Setup guide
- `TOKEN_ECONOMICS.md` - Token system details
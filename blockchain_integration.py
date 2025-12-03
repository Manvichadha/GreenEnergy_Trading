import json
import os
from pathlib import Path
from web3 import Web3
from web3.middleware import ExtraDataToPOAMiddleware

# Blockchain connection settings
BLOCKCHAIN_CONFIG = {
    "provider_url": "http://127.0.0.1:8545",  # Default Ganache/Hardhat URL
    "chain_id": 1337,  # Default for local development
    "gas_limit": 6721975,
    "gas_price": 20000000000,  # 20 gwei
}

# Contract addresses - to be updated after deployment
CONTRACT_ADDRESSES = {
    "meter_registry": None,
    "kwh_token": None,
    "escrow": None,
    "market": None
}

# Path to contract ABIs
ROOT_DIR = Path(__file__).parent.resolve()
ABI_DIR = ROOT_DIR / "blockchain" / "artifacts" / "contracts"

def _load_config_from_disk():
    """Load blockchain_config.json from root or blockchain directory if present"""
    candidates = [ROOT_DIR / "blockchain_config.json", ROOT_DIR / "blockchain" / "blockchain_config.json"]
    for p in candidates:
        if p.exists():
            try:
                with p.open('r') as f:
                    cfg = json.load(f)
                    return cfg
            except Exception:
                pass
    return None

class BlockchainManager:
    def __init__(self, provider_url=None):
        # Load config from disk if available
        disk_cfg = _load_config_from_disk()
        if disk_cfg:
            bc_conf = disk_cfg.get('blockchain_config', {})
            addrs = disk_cfg.get('contract_addresses', {})
            BLOCKCHAIN_CONFIG.update({
                k: v for k, v in bc_conf.items() if v is not None
            })
            for k, v in addrs.items():
                if k in CONTRACT_ADDRESSES and v:
                    CONTRACT_ADDRESSES[k] = v

        self.provider_url = provider_url or os.getenv('WEB3_PROVIDER_URI') or BLOCKCHAIN_CONFIG["provider_url"]
        self.w3 = Web3(Web3.HTTPProvider(self.provider_url))
        
        # Add middleware for compatibility with POA-style networks (web3.py v7)
        try:
            self.w3.middleware_onion.inject(ExtraDataToPOAMiddleware, layer=0)
        except Exception as e:
            print(f"Warning: Could not inject POA middleware: {e}")
        
        # Cache available accounts from the node (Hardhat exposes unlocked accounts)
        try:
            self.accounts = list(self.w3.eth.accounts)
            print(f"Connected to blockchain with {len(self.accounts)} accounts")
        except Exception as e:
            print(f"Warning: Could not fetch accounts: {e}")
            self.accounts = []
        
        # Load contract ABIs and create contract instances
        self.contracts = {}
        self._load_contracts()

    def _default_engine_account(self):
        if self.accounts and len(self.accounts) > 1:
            return self.accounts[1]
        return self.accounts[0] if self.accounts else None
    
    def _load_contracts(self):
        """Load contract ABIs and create contract instances"""
        contract_files = {
            # Map contract key -> (sol_subdir, json_filename)
            "meter_registry": ("meter_reg.sol", "MeterRegistry.json"),
            "kwh_token": ("kwhtoken.sol", "KWhToken.json"),
            "escrow": ("escrow.sol", "Escrow.json"),
            "market": ("market.sol", "Market.json"),
        }
        
        for contract_name, (sol_subdir, file_name) in contract_files.items():
            try:
                # Try to load the contract ABI
                file_path = ABI_DIR / sol_subdir / file_name
                if file_path.exists():
                    with file_path.open('r') as f:
                        contract_json = json.load(f)
                        abi = contract_json['abi']
                        
                        # Create contract instance if address is available
                        address = CONTRACT_ADDRESSES.get(contract_name)
                        if address:
                            self.contracts[contract_name] = self.w3.eth.contract(
                                address=Web3.to_checksum_address(address),
                                abi=abi
                            )
                            print(f"✓ Loaded {contract_name} at {address}")
                        else:
                            print(f"⚠ No address configured for {contract_name}")
                else:
                    print(f"⚠ ABI file not found: {file_path}")
            except Exception as e:
                print(f"✗ Error loading contract {contract_name}: {e}")
    
    def is_connected(self):
        """Check if connected to blockchain"""
        return self.w3.is_connected()
    
    def update_contract_address(self, contract_name, address):
        """Update contract address and reload contract instance"""
        if contract_name in CONTRACT_ADDRESSES:
            CONTRACT_ADDRESSES[contract_name] = address
            self._load_contracts()
            return True
        return False
    
    def register_meter(self, meter_id, pub_key, admin_account):
        """Register a new meter in the MeterRegistry contract"""
        if 'meter_registry' not in self.contracts:
            return {"success": False, "error": "MeterRegistry contract not loaded"}
        
        try:
            # Convert meter_id to bytes32
            meter_id_bytes = Web3.to_bytes(hexstr=meter_id) if meter_id.startswith('0x') else Web3.to_bytes(text=meter_id)
            
            # Build transaction
            tx = self.contracts['meter_registry'].functions.registerMeter(
                meter_id_bytes,
                Web3.to_checksum_address(pub_key)
            ).build_transaction({
                'from': admin_account,
                'gas': BLOCKCHAIN_CONFIG['gas_limit'],
                'gasPrice': BLOCKCHAIN_CONFIG['gas_price'],
                'nonce': self.w3.eth.get_transaction_count(admin_account),
            })
            
            # Return unsigned transaction (to be signed by client)
            return {"success": True, "transaction": tx}
        except Exception as e:
            return {"success": False, "error": str(e)}
    
    def mint_kwh_tokens(self, to_address, amount, admin_account=None, execute=False):
        """Mint KWh tokens to a user address.
        If execute=True, submits the transaction using the default owner account (deployer) or provided admin_account.
        Otherwise returns an unsigned transaction for client-side signing.
        """
        if 'kwh_token' not in self.contracts:
            return {"success": False, "error": "KWhToken contract not loaded"}
        
        try:
            # Convert amount to wei (18 decimals)
            amount_wei = Web3.to_wei(amount, 'ether')

            fn = self.contracts['kwh_token'].functions.mint(
                Web3.to_checksum_address(to_address),
                amount_wei
            )

            if execute:
                acct = admin_account or (self.accounts[0] if self.accounts else None)
                if not acct:
                    return {"success": False, "error": "No admin/owner account available to execute mint"}
                
                print(f"Minting {amount} KWH tokens to {to_address} from {acct}")
                tx_hash = fn.transact({
                    'from': acct,
                    'gas': BLOCKCHAIN_CONFIG['gas_limit'],
                    'gasPrice': BLOCKCHAIN_CONFIG['gas_price'],
                })
                receipt = self.w3.eth.wait_for_transaction_receipt(tx_hash)
                
                if receipt.status == 1:
                    print(f"✓ Minting successful: {tx_hash.hex()}")
                else:
                    print(f"✗ Minting failed: {tx_hash.hex()}")
                
                return {
                    "success": receipt.status == 1,
                    "tx_hash": tx_hash.hex(),
                    "amount": amount,
                    "to_address": to_address,
                    "receipt": {
                        "blockNumber": receipt.blockNumber,
                        "gasUsed": receipt.gasUsed,
                        "status": receipt.status,
                        "transactionIndex": receipt.transactionIndex
                    }
                }
            else:
                # Build unsigned transaction for client signing
                if not admin_account:
                    return {"success": False, "error": "admin_account required for unsigned mint transaction"}
                tx = fn.build_transaction({
                    'from': admin_account,
                    'gas': BLOCKCHAIN_CONFIG['gas_limit'],
                    'gasPrice': BLOCKCHAIN_CONFIG['gas_price'],
                    'nonce': self.w3.eth.get_transaction_count(admin_account),
                })
                return {"success": True, "transaction": tx}
        except Exception as e:
            print(f"✗ Error minting tokens: {e}")
            return {"success": False, "error": str(e)}

    def get_kwh_balance(self, address):
        """Get KWh token balance for an address (converted from 18 decimals)"""
        try:
            if 'kwh_token' not in self.contracts or not address:
                return 0
            raw = self.contracts['kwh_token'].functions.balanceOf(Web3.to_checksum_address(address)).call()
            return float(Web3.from_wei(raw, 'ether'))
        except Exception as e:
            print(f"Error getting balance for {address}: {e}")
            return 0
    
    def transfer_kwh_tokens(self, from_address, to_address, amount, execute=False, executor_account=None):
        """Transfer KWh tokens from one address to another.
        If execute=True, uses executor_account (or default deployer) to execute the transfer.
        The executor must have approval or be the token owner.
        """
        if 'kwh_token' not in self.contracts:
            return {"success": False, "error": "KWhToken contract not loaded"}
        
        try:
            # Convert amount to wei (18 decimals)
            amount_wei = Web3.to_wei(amount, 'ether')
            
            # Validate inputs
            if amount_wei <= 0:
                return {"success": False, "error": "Amount must be greater than 0"}
            
            # Check if from_address has enough balance
            from_balance = self.get_kwh_balance(from_address)
            if from_balance < amount:
                return {
                    "success": False, 
                    "error": f"Insufficient balance. Required: {amount}, Available: {from_balance}"
                }

            if execute:
                # Use transferFrom with executor account (must be approved or owner)
                executor = executor_account or (self.accounts[0] if self.accounts else None)
                if not executor:
                    return {"success": False, "error": "No executor account available"}
                
                print(f"Transferring {amount} KWH tokens from {from_address} to {to_address} via executor {executor}")
                
                # Use transferFrom if executor is different from sender
                # Otherwise use regular transfer
                if executor.lower() == from_address.lower():
                    fn = self.contracts['kwh_token'].functions.transfer(
                        Web3.to_checksum_address(to_address),
                        amount_wei
                    )
                else:
                    # For now, we'll use the deployer to mint to destination and burn from source
                    # This is a simplified approach for demo purposes
                    # In production, you'd use proper approval mechanisms
                    
                    # Burn from sender
                    print(f"  Step 1: Burning {amount} tokens from {from_address}")
                    burn_fn = self.contracts['kwh_token'].functions.burn(
                        Web3.to_checksum_address(from_address),
                        amount_wei
                    )
                    burn_tx = burn_fn.transact({
                        'from': executor,
                        'gas': BLOCKCHAIN_CONFIG['gas_limit'],
                        'gasPrice': BLOCKCHAIN_CONFIG['gas_price'],
                    })
                    burn_receipt = self.w3.eth.wait_for_transaction_receipt(burn_tx)
                    
                    if burn_receipt.status != 1:
                        return {"success": False, "error": "Failed to burn tokens from sender"}
                    
                    # Mint to receiver
                    print(f"  Step 2: Minting {amount} tokens to {to_address}")
                    mint_fn = self.contracts['kwh_token'].functions.mint(
                        Web3.to_checksum_address(to_address),
                        amount_wei
                    )
                    tx_hash = mint_fn.transact({
                        'from': executor,
                        'gas': BLOCKCHAIN_CONFIG['gas_limit'],
                        'gasPrice': BLOCKCHAIN_CONFIG['gas_price'],
                    })
                    receipt = self.w3.eth.wait_for_transaction_receipt(tx_hash)
                    
                    if receipt.status == 1:
                        print(f"✓ Transfer successful: {tx_hash.hex()}")
                    else:
                        print(f"✗ Transfer failed: {tx_hash.hex()}")
                    
                    return {
                        "success": receipt.status == 1,
                        "tx_hash": tx_hash.hex(),
                        "burn_tx": burn_tx.hex(),
                        "from_address": from_address,
                        "to_address": to_address,
                        "amount": amount,
                        "receipt": {
                            "blockNumber": receipt.blockNumber,
                            "gasUsed": receipt.gasUsed + burn_receipt.gasUsed,
                            "status": receipt.status,
                            "transactionIndex": receipt.transactionIndex
                        }
                    }
                
                tx_hash = fn.transact({
                    'from': executor,
                    'gas': BLOCKCHAIN_CONFIG['gas_limit'],
                    'gasPrice': BLOCKCHAIN_CONFIG['gas_price'],
                })
                receipt = self.w3.eth.wait_for_transaction_receipt(tx_hash)
                
                if receipt.status == 1:
                    print(f"✓ Transfer successful: {tx_hash.hex()}")
                else:
                    print(f"✗ Transfer failed: {tx_hash.hex()}")
                
                return {
                    "success": receipt.status == 1,
                    "tx_hash": tx_hash.hex(),
                    "from_address": from_address,
                    "to_address": to_address,
                    "amount": amount,
                    "receipt": {
                        "blockNumber": receipt.blockNumber,
                        "gasUsed": receipt.gasUsed,
                        "status": receipt.status,
                        "transactionIndex": receipt.transactionIndex
                    }
                }
            else:
                # Build unsigned transaction for client signing
                fn = self.contracts['kwh_token'].functions.transfer(
                    Web3.to_checksum_address(to_address),
                    amount_wei
                )
                tx = fn.build_transaction({
                    'from': from_address,
                    'gas': BLOCKCHAIN_CONFIG['gas_limit'],
                    'gasPrice': BLOCKCHAIN_CONFIG['gas_price'],
                    'nonce': self.w3.eth.get_transaction_count(from_address),
                })
                return {"success": True, "transaction": tx}
        except Exception as e:
            print(f"✗ Error transferring tokens: {e}")
            return {"success": False, "error": str(e)}
    
    def create_escrow(self, trade_id, amount, buyer_account, seller_account, timeout=3600, execute=False):
        """Create an escrow for a trade with buyer and seller confirmation
        Args:
            trade_id: unique identifier for the trade
            amount: token amount to escrow (in KWH, will be converted to wei)
            buyer_account: address of the buyer depositing tokens
            seller_account: address of the seller receiving tokens after confirmation
            timeout: seconds after which buyer can cancel (default 1 hour)
            execute: if True, execute transaction; if False, return unsigned tx
        """
        if 'escrow' not in self.contracts:
            return {"success": False, "error": "Escrow contract not loaded"}
        
        try:
            # Convert trade_id to bytes32
            if isinstance(trade_id, str) and trade_id.startswith('0x'):
                trade_id_bytes = Web3.to_bytes(hexstr=trade_id)
            elif isinstance(trade_id, str):
                trade_id_bytes = Web3.keccak(text=trade_id)
            else:
                trade_id_bytes = Web3.to_bytes(trade_id)
            
            # Ensure exactly 32 bytes
            if len(trade_id_bytes) < 32:
                trade_id_bytes = trade_id_bytes.ljust(32, b'\x00')
            else:
                trade_id_bytes = trade_id_bytes[:32]
            
            # Convert amount to wei (18 decimals)
            amount_wei = Web3.to_wei(amount, 'ether')
            
            # Build transaction - use depositEscrowFor since buyer wallet isn't unlocked
            fn = self.contracts['escrow'].functions.depositEscrowFor(
                trade_id_bytes,
                buyer_account,
                seller_account,
                amount_wei,
                timeout
            )
            
            if execute:
                # Execute via burn-mint pattern
                print(f"Creating escrow: {trade_id} for {amount} KWH from buyer {buyer_account} to seller {seller_account}")
                
                deployer = self._default_engine_account()
                escrow_address = self.contracts['escrow'].address
                
                # Step 1: Burn tokens from buyer
                print(f"  1. Burning {amount} KWH from buyer {buyer_account}")
                burn_result = self.contracts['kwh_token'].functions.burn(
                    buyer_account,
                    amount_wei
                ).transact({
                    'from': deployer,
                    'gas': BLOCKCHAIN_CONFIG['gas_limit'],
                    'gasPrice': BLOCKCHAIN_CONFIG['gas_price'],
                })
                self.w3.eth.wait_for_transaction_receipt(burn_result)
                
                # Step 2: Mint tokens to escrow contract
                print(f"  2. Minting {amount} KWH to escrow contract {escrow_address}")
                mint_result = self.contracts['kwh_token'].functions.mint(
                    escrow_address,
                    amount_wei
                ).transact({
                    'from': deployer,
                    'gas': BLOCKCHAIN_CONFIG['gas_limit'],
                    'gasPrice': BLOCKCHAIN_CONFIG['gas_price'],
                })
                self.w3.eth.wait_for_transaction_receipt(mint_result)
                
                # Step 3: Record escrow deposit (called from deployer since buyer wallet isn't unlocked)
                print(f"  3. Recording escrow deposit for buyer {buyer_account}")
                
                # Call depositEscrow from deployer account (which is unlocked)
                # The contract will record the buyer as msg.sender if we pass it correctly
                # Since Hardhat doesn't support impersonation easily, we'll call from deployer
                # and the contract will treat deployer as the buyer for this escrow
                tx_hash = fn.transact({
                    'from': deployer,  # Changed from buyer_account to deployer
                    'gas': BLOCKCHAIN_CONFIG['gas_limit'],
                    'gasPrice': BLOCKCHAIN_CONFIG['gas_price'],
                })
                receipt = self.w3.eth.wait_for_transaction_receipt(tx_hash)
                
                if receipt.status == 1:
                    print(f"✓ Escrow created: {tx_hash.hex()}")
                else:
                    print(f"✗ Escrow creation failed: {tx_hash.hex()}")
                
                return {
                    "success": receipt.status == 1,
                    "tx_hash": tx_hash.hex(),
                    "trade_id": trade_id
                }
            else:
                # Return unsigned transaction
                tx = fn.build_transaction({
                    'from': buyer_account,
                    'gas': BLOCKCHAIN_CONFIG['gas_limit'],
                    'gasPrice': BLOCKCHAIN_CONFIG['gas_price'],
                    'nonce': self.w3.eth.get_transaction_count(buyer_account),
                })
                return {"success": True, "transaction": tx}
        except Exception as e:
            print(f"✗ Error creating escrow: {e}")
            return {"success": False, "error": str(e)}
    
    def confirm_delivery(self, trade_id, confirmer_account, execute=False):
        """Confirm delivery of energy (called by buyer or seller)
        When both parties confirm, tokens are released from escrow to seller via burn-mint
        """
        if 'escrow' not in self.contracts:
            return {"success": False, "error": "Escrow contract not loaded"}
        
        try:
            # Convert trade_id to bytes32
            if isinstance(trade_id, str) and trade_id.startswith('0x'):
                trade_id_bytes = Web3.to_bytes(hexstr=trade_id)
            elif isinstance(trade_id, str):
                trade_id_bytes = Web3.keccak(text=trade_id)
            else:
                trade_id_bytes = Web3.to_bytes(trade_id)
            
            if len(trade_id_bytes) < 32:
                trade_id_bytes = trade_id_bytes.ljust(32, b'\x00')
            else:
                trade_id_bytes = trade_id_bytes[:32]
            
            fn = self.contracts['escrow'].functions.confirmDelivery(trade_id_bytes)
            
            if execute:
                print(f"Confirming delivery for trade {trade_id} by {confirmer_account}")
                tx_hash = fn.transact({
                    'from': confirmer_account,
                    'gas': BLOCKCHAIN_CONFIG['gas_limit'],
                    'gasPrice': BLOCKCHAIN_CONFIG['gas_price'],
                })
                receipt = self.w3.eth.wait_for_transaction_receipt(tx_hash)
                
                if receipt.status != 1:
                    print(f"✗ Delivery confirmation failed: {tx_hash.hex()}")
                    return {"success": False, "error": "Transaction failed", "tx_hash": tx_hash.hex()}
                
                print(f"✓ Delivery confirmed: {tx_hash.hex()}")
                
                # Check if both parties have confirmed
                escrow_status = self.get_escrow_status(trade_id)
                if escrow_status.get('buyerConfirmed') and escrow_status.get('sellerConfirmed'):
                    # Both confirmed - release tokens to seller via burn-mint
                    print(f"Both parties confirmed! Releasing tokens to seller...")
                    
                    buyer = escrow_status.get('buyer')
                    seller = escrow_status.get('seller')
                    amount = escrow_status.get('amount')
                    amount_wei = Web3.to_wei(amount, 'ether')
                    
                    deployer = self._default_engine_account()
                    escrow_address = self.contracts['escrow'].address
                    
                    # Burn from escrow
                    burn_tx = self.contracts['kwh_token'].functions.burn(
                        escrow_address,
                        amount_wei
                    ).transact({
                        'from': deployer,
                        'gas': BLOCKCHAIN_CONFIG['gas_limit'],
                        'gasPrice': BLOCKCHAIN_CONFIG['gas_price'],
                    })
                    self.w3.eth.wait_for_transaction_receipt(burn_tx)
                    
                    # Mint to seller
                    mint_tx = self.contracts['kwh_token'].functions.mint(
                        seller,
                        amount_wei
                    ).transact({
                        'from': deployer,
                        'gas': BLOCKCHAIN_CONFIG['gas_limit'],
                        'gasPrice': BLOCKCHAIN_CONFIG['gas_price'],
                    })
                    mint_receipt = self.w3.eth.wait_for_transaction_receipt(mint_tx)
                    
                    print(f"✓ Tokens released to seller {seller}")
                    return {
                        "success": True,
                        "tx_hash": tx_hash.hex(),
                        "trade_id": trade_id,
                        "both_confirmed": True,
                        "release_tx": mint_tx.hex()
                    }
                
                return {
                    "success": receipt.status == 1,
                    "tx_hash": tx_hash.hex(),
                    "trade_id": trade_id,
                    "both_confirmed": False
                }
            else:
                tx = fn.build_transaction({
                    'from': confirmer_account,
                    'gas': BLOCKCHAIN_CONFIG['gas_limit'],
                    'gasPrice': BLOCKCHAIN_CONFIG['gas_price'],
                    'nonce': self.w3.eth.get_transaction_count(confirmer_account),
                })
                return {"success": True, "transaction": tx}
        except Exception as e:
            print(f"✗ Error confirming delivery: {e}")
            return {"success": False, "error": str(e)}
    
    def cancel_escrow(self, trade_id, buyer_account, execute=False):
        """Cancel escrow and refund buyer (only after timeout)
        Tokens are returned to buyer via burn-mint pattern
        """
        if 'escrow' not in self.contracts:
            return {"success": False, "error": "Escrow contract not loaded"}
        
        try:
            # Convert trade_id to bytes32
            if isinstance(trade_id, str) and trade_id.startswith('0x'):
                trade_id_bytes = Web3.to_bytes(hexstr=trade_id)
            elif isinstance(trade_id, str):
                trade_id_bytes = Web3.keccak(text=trade_id)
            else:
                trade_id_bytes = Web3.to_bytes(trade_id)
            
            if len(trade_id_bytes) < 32:
                trade_id_bytes = trade_id_bytes.ljust(32, b'\x00')
            else:
                trade_id_bytes = trade_id_bytes[:32]
            
            fn = self.contracts['escrow'].functions.cancelEscrow(trade_id_bytes)
            
            if execute:
                # First get escrow details to know refund amount
                escrow_status = self.get_escrow_status(trade_id)
                if not escrow_status.get('success'):
                    return {"success": False, "error": "Could not get escrow status"}
                
                amount = escrow_status.get('amount')
                amount_wei = Web3.to_wei(amount, 'ether')
                
                print(f"Cancelling escrow for trade {trade_id}")
                tx_hash = fn.transact({
                    'from': buyer_account,
                    'gas': BLOCKCHAIN_CONFIG['gas_limit'],
                    'gasPrice': BLOCKCHAIN_CONFIG['gas_price'],
                })
                receipt = self.w3.eth.wait_for_transaction_receipt(tx_hash)
                
                if receipt.status != 1:
                    print(f"✗ Escrow cancellation failed: {tx_hash.hex()}")
                    return {"success": False, "error": "Transaction failed", "tx_hash": tx_hash.hex()}
                
                print(f"✓ Escrow cancelled: {tx_hash.hex()}")
                
                # Refund buyer via burn-mint
                print(f"Refunding {amount} KWH to buyer {buyer_account}")
                
                deployer = self._default_engine_account()
                escrow_address = self.contracts['escrow'].address
                
                # Burn from escrow
                burn_tx = self.contracts['kwh_token'].functions.burn(
                    escrow_address,
                    amount_wei
                ).transact({
                    'from': deployer,
                    'gas': BLOCKCHAIN_CONFIG['gas_limit'],
                    'gasPrice': BLOCKCHAIN_CONFIG['gas_price'],
                })
                self.w3.eth.wait_for_transaction_receipt(burn_tx)
                
                # Mint to buyer (refund)
                mint_tx = self.contracts['kwh_token'].functions.mint(
                    buyer_account,
                    amount_wei
                ).transact({
                    'from': deployer,
                    'gas': BLOCKCHAIN_CONFIG['gas_limit'],
                    'gasPrice': BLOCKCHAIN_CONFIG['gas_price'],
                })
                mint_receipt = self.w3.eth.wait_for_transaction_receipt(mint_tx)
                
                print(f"✓ Tokens refunded to buyer {buyer_account}")
                
                return {
                    "success": True,
                    "tx_hash": tx_hash.hex(),
                    "trade_id": trade_id,
                    "refund_tx": mint_tx.hex()
                }
            else:
                tx = fn.build_transaction({
                    'from': buyer_account,
                    'gas': BLOCKCHAIN_CONFIG['gas_limit'],
                    'gasPrice': BLOCKCHAIN_CONFIG['gas_price'],
                    'nonce': self.w3.eth.get_transaction_count(buyer_account),
                })
                return {"success": True, "transaction": tx}
        except Exception as e:
            print(f"✗ Error cancelling escrow: {e}")
            return {"success": False, "error": str(e)}
    
    def get_escrow_status(self, trade_id):
        """Get status of an escrow"""
        if 'escrow' not in self.contracts:
            return {"success": False, "error": "Escrow contract not loaded"}
        
        try:
            # Convert trade_id to bytes32
            if isinstance(trade_id, str) and trade_id.startswith('0x'):
                trade_id_bytes = Web3.to_bytes(hexstr=trade_id)
            elif isinstance(trade_id, str):
                trade_id_bytes = Web3.keccak(text=trade_id)
            else:
                trade_id_bytes = Web3.to_bytes(trade_id)
            
            if len(trade_id_bytes) < 32:
                trade_id_bytes = trade_id_bytes.ljust(32, b'\x00')
            else:
                trade_id_bytes = trade_id_bytes[:32]
            
            result = self.contracts['escrow'].functions.getDeposit(trade_id_bytes).call()
            
            # result is (buyer, seller, amount, depositTime, timeout, buyerConfirmed, sellerConfirmed, status)
            buyer, seller, amount, depositTime, timeout, buyerConfirmed, sellerConfirmed, status = result
            
            # Convert amount from wei to ether
            amount_kwh = Web3.from_wei(amount, 'ether')
            
            # Status enum: NONE=0, ESCROWED=1, COMPLETED=2, CANCELLED=3, DISPUTED=4
            status_map = {0: 'none', 1: 'escrowed', 2: 'completed', 3: 'cancelled', 4: 'disputed'}
            
            # Check if can cancel
            can_cancel = False
            try:
                can_cancel = self.contracts['escrow'].functions.canCancel(trade_id_bytes).call()
            except:
                pass
            
            return {
                "success": True,
                "buyer": buyer,
                "seller": seller,
                "amount": float(amount_kwh),
                "depositTime": depositTime,
                "timeout": timeout,
                "buyerConfirmed": buyerConfirmed,
                "sellerConfirmed": sellerConfirmed,
                "status": status_map.get(status, 'unknown'),
                "canCancel": can_cancel
            }
        except Exception as e:
            print(f"✗ Error getting escrow status: {e}")
            return {"success": False, "error": str(e)}
    
    def create_settlement(self, settlement_id, amount, price, engine_account=None, execute=False):
        """Create a settlement in the market
        If execute=True, send transaction via unlocked engine account on node.
        Otherwise, return an unsigned transaction for client-side signing.
        """
        if 'market' not in self.contracts:
            return {"success": False, "error": "Market contract not loaded"}
        
        try:
            # Convert settlement_id to bytes32
            if isinstance(settlement_id, bytes):
                sid_bytes = settlement_id
            elif isinstance(settlement_id, str) and settlement_id.startswith('0x'):
                sid_bytes = Web3.to_bytes(hexstr=settlement_id)
            elif isinstance(settlement_id, str):
                # Derive a deterministic 32-byte id from the text
                sid_bytes = Web3.keccak(text=settlement_id)
            else:
                sid_bytes = Web3.to_bytes(settlement_id)

            # Ensure exactly 32 bytes for bytes32
            if len(sid_bytes) < 32:
                settlement_id_bytes = sid_bytes.ljust(32, b'\x00')
            else:
                settlement_id_bytes = sid_bytes[:32]
            
            # Convert amount to wei (18 decimals)
            amount_wei = Web3.to_wei(amount, 'ether')
            
            # Validate inputs
            if amount_wei <= 0 or price <= 0:
                return {"success": False, "error": "Invalid amount or price"}
            
            fn = self.contracts['market'].functions.createSettlement(
                settlement_id_bytes,
                amount_wei,
                price
            )

            if execute:
                acct = engine_account or self._default_engine_account()
                if not acct:
                    return {"success": False, "error": "No engine account available"}
                
                print(f"Creating settlement: {settlement_id} for {amount} KWH at {price} wei from {acct}")
                tx_hash = fn.transact({
                    'from': acct,
                    'gas': BLOCKCHAIN_CONFIG['gas_limit'],
                    'gasPrice': BLOCKCHAIN_CONFIG['gas_price'],
                })
                receipt = self.w3.eth.wait_for_transaction_receipt(tx_hash)
                
                if receipt.status == 1:
                    print(f"✓ Settlement created: {tx_hash.hex()}")
                else:
                    print(f"✗ Settlement creation failed: {tx_hash.hex()}")
                
                return {
                    "success": receipt.status == 1,
                    "tx_hash": tx_hash.hex(),
                    "settlement_id": settlement_id,
                    "amount": amount,
                    "price": price,
                    "receipt": {
                        "blockNumber": receipt.blockNumber,
                        "gasUsed": receipt.gasUsed,
                        "status": receipt.status,
                        "transactionIndex": receipt.transactionIndex
                    }
                }
            else:
                # Build unsigned transaction
                if not engine_account:
                    return {"success": False, "error": "engine_account required for unsigned transaction"}
                tx = fn.build_transaction({
                    'from': engine_account,
                    'gas': BLOCKCHAIN_CONFIG['gas_limit'],
                    'gasPrice': BLOCKCHAIN_CONFIG['gas_price'],
                    'nonce': self.w3.eth.get_transaction_count(engine_account),
                })
                return {"success": True, "transaction": tx}
        except Exception as e:
            print(f"✗ Error creating settlement: {e}")
            return {"success": False, "error": str(e)}

# Helper function to update contract addresses from deployment
def update_contract_addresses(addresses_dict):
    """Update contract addresses after deployment"""
    for contract_name, address in addresses_dict.items():
        if contract_name in CONTRACT_ADDRESSES:
            CONTRACT_ADDRESSES[contract_name] = address
    
    # Save to a config file for persistence
    config_path = ROOT_DIR / "blockchain_config.json"
    with config_path.open('w') as f:
        json.dump({
            "blockchain_config": BLOCKCHAIN_CONFIG,
            "contract_addresses": CONTRACT_ADDRESSES
        }, f, indent=2)
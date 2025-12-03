// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/access/AccessControl.sol";

contract Escrow is ReentrancyGuard, AccessControl {
    using SafeERC20 for IERC20;

    bytes32 public constant MARKET_ROLE = keccak256("MARKET_ROLE");

    IERC20 public immutable token;

    enum TradeStatus { NONE, ESCROWED, COMPLETED, CANCELLED, DISPUTED }

    struct Deposit {
        address buyer;
        address seller;
        uint256 amount;
        uint256 depositTime;
        uint256 timeout; // seconds after which buyer can cancel
        bool buyerConfirmed;
        bool sellerConfirmed;
        TradeStatus status;
    }

    mapping(bytes32 => Deposit) public deposits;

    event EscrowDeposited(bytes32 indexed tradeId, address indexed buyer, address indexed seller, uint256 amount, uint256 timeout);
    event EscrowReleased(bytes32 indexed tradeId, address indexed buyer, address indexed seller, uint256 amount);
    event EscrowCancelled(bytes32 indexed tradeId, address indexed buyer, uint256 amount);
    event DeliveryConfirmed(bytes32 indexed tradeId, address indexed confirmer, bool isBuyer);
    event DisputeRaised(bytes32 indexed tradeId, address indexed raiser);

    /// @param _token address of ERC20 token contract
    /// @param admin initial admin (DEFAULT_ADMIN_ROLE)
    constructor(IERC20 _token, address admin) {
        require(address(_token) != address(0), "token=0");
        require(admin != address(0), "admin=0");
        token = _token;
        _grantRole(DEFAULT_ADMIN_ROLE, admin); // ✅ Fixed: Use _grantRole instead
    }

    /// @notice Buyer deposits tokens into escrow for a trade
    /// @param tradeId unique identifier for the trade
    /// @param amount token amount to escrow
    /// @param seller address of the seller
    /// @param timeout seconds after which buyer can cancel if seller doesn't confirm
    /// @dev Assumes tokens are already transferred to this contract via external burn-mint
    function depositEscrow(bytes32 tradeId, uint256 amount, address seller, uint256 timeout) external nonReentrant {
        require(amount > 0, "amount>0");
        require(seller != address(0), "seller=0");
        require(seller != msg.sender, "cannot trade with self");
        require(timeout >= 300, "timeout must be >= 5 minutes"); // minimum 5 minutes
        
        Deposit storage dep = deposits[tradeId];
        require(dep.status == TradeStatus.NONE, "trade already exists");

        // NOTE: Tokens are handled externally via burn-mint pattern
        // Backend burns from buyer and mints to escrow - we just record the escrow here

        deposits[tradeId] = Deposit({
            buyer: msg.sender,
            seller: seller,
            amount: amount,
            depositTime: block.timestamp,
            timeout: timeout,
            buyerConfirmed: false,
            sellerConfirmed: false,
            status: TradeStatus.ESCROWED
        });
        emit EscrowDeposited(tradeId, msg.sender, seller, amount, timeout);
    }

    /// @notice Admin creates escrow on behalf of buyer (for ephemeral wallets)
    /// @param tradeId unique identifier for the trade
    /// @param buyer address of the buyer  
    /// @param seller address of the seller
    /// @param amount token amount to escrow
    /// @param timeout seconds after which buyer can cancel
    /// @dev Only callable by admin, tokens handled externally via burn-mint
    function depositEscrowFor(bytes32 tradeId, address buyer, address seller, uint256 amount, uint256 timeout) external nonReentrant onlyRole(DEFAULT_ADMIN_ROLE) {
        require(amount > 0, "amount>0");
        require(buyer != address(0), "buyer=0");
        require(seller != address(0), "seller=0");
        require(seller != buyer, "cannot trade with self");
        require(timeout >= 300, "timeout must be >= 5 minutes");
        
        Deposit storage dep = deposits[tradeId];
        require(dep.status == TradeStatus.NONE, "trade already exists");

        deposits[tradeId] = Deposit({
            buyer: buyer,
            seller: seller,
            amount: amount,
            depositTime: block.timestamp,
            timeout: timeout,
            buyerConfirmed: false,
            sellerConfirmed: false,
            status: TradeStatus.ESCROWED
        });
        emit EscrowDeposited(tradeId, buyer, seller, amount, timeout);
    }

    /// @notice Both parties confirm delivery to release escrow
    /// @dev When both confirm, tokens are released via burn-mint pattern (handled externally)
    function confirmDelivery(bytes32 tradeId) external nonReentrant {
        Deposit storage dep = deposits[tradeId];
        require(dep.status == TradeStatus.ESCROWED, "not escrowed");
        require(msg.sender == dep.buyer || msg.sender == dep.seller, "not authorized");

        if (msg.sender == dep.buyer) {
            require(!dep.buyerConfirmed, "already confirmed");
            dep.buyerConfirmed = true;
        } else {
            require(!dep.sellerConfirmed, "already confirmed");
            dep.sellerConfirmed = true;
        }

        emit DeliveryConfirmed(tradeId, msg.sender, msg.sender == dep.buyer);

        // Mark as ready for release (external burn-mint will handle actual transfer)
        if (dep.buyerConfirmed && dep.sellerConfirmed) {
            dep.status = TradeStatus.COMPLETED;
            emit EscrowReleased(tradeId, dep.buyer, dep.seller, dep.amount);
            // Note: Actual token transfer happens externally via burn-mint
        }
    }

    /// @notice Buyer can cancel escrow after timeout if seller hasn't confirmed
    /// @dev Actual refund happens externally via burn-mint pattern
    function cancelEscrow(bytes32 tradeId) external nonReentrant {
        Deposit storage dep = deposits[tradeId];
        require(dep.status == TradeStatus.ESCROWED, "not escrowed");
        require(msg.sender == dep.buyer || hasRole(DEFAULT_ADMIN_ROLE, msg.sender), "not authorized");
        
        // Buyer can cancel after timeout OR if admin
        if (msg.sender == dep.buyer) {
            require(block.timestamp >= dep.depositTime + dep.timeout, "timeout not reached");
            require(!dep.sellerConfirmed, "seller already confirmed");
        }

        dep.status = TradeStatus.CANCELLED;
        emit EscrowCancelled(tradeId, dep.buyer, dep.amount);
        // Note: Actual refund happens externally via burn-mint
    }

    /// @notice Raise a dispute for manual resolution
    function raiseDispute(bytes32 tradeId) external nonReentrant {
        Deposit storage dep = deposits[tradeId];
        require(dep.status == TradeStatus.ESCROWED, "not escrowed");
        require(msg.sender == dep.buyer || msg.sender == dep.seller, "not authorized");
        
        dep.status = TradeStatus.DISPUTED;
        emit DisputeRaised(tradeId, msg.sender);
    }

    /// @notice Admin resolves dispute by refunding buyer or paying seller
    /// @dev Actual token transfer happens externally via burn-mint
    function resolveDispute(bytes32 tradeId, bool refundBuyer) external nonReentrant onlyRole(DEFAULT_ADMIN_ROLE) {
        Deposit storage dep = deposits[tradeId];
        require(dep.status == TradeStatus.DISPUTED, "not disputed");
        
        dep.status = TradeStatus.COMPLETED;
        
        if (refundBuyer) {
            emit EscrowCancelled(tradeId, dep.buyer, dep.amount);
        } else {
            emit EscrowReleased(tradeId, dep.buyer, dep.seller, dep.amount);
        }
        // Note: Actual token transfer happens externally via burn-mint
    }

    function grantMarketRole(address account) external onlyRole(DEFAULT_ADMIN_ROLE) {
        grantRole(MARKET_ROLE, account);
    }

    function revokeMarketRole(address account) external onlyRole(DEFAULT_ADMIN_ROLE) {
        revokeRole(MARKET_ROLE, account);
    }

    function getDeposit(bytes32 tradeId) external view returns (
        address buyer,
        address seller,
        uint256 amount,
        uint256 depositTime,
        uint256 timeout,
        bool buyerConfirmed,
        bool sellerConfirmed,
        TradeStatus status
    ) {
        Deposit memory d = deposits[tradeId];
        return (d.buyer, d.seller, d.amount, d.depositTime, d.timeout, d.buyerConfirmed, d.sellerConfirmed, d.status);
    }

    /// @notice Check if escrow can be cancelled (timeout reached and seller hasn't confirmed)
    function canCancel(bytes32 tradeId) external view returns (bool) {
        Deposit memory d = deposits[tradeId];
        if (d.status != TradeStatus.ESCROWED) return false;
        if (d.sellerConfirmed) return false;
        return block.timestamp >= d.depositTime + d.timeout;
    }
}
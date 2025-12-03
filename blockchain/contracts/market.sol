// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";
import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";

contract Market is Pausable, AccessControl, ReentrancyGuard, Ownable {
    using SafeERC20 for IERC20;

    bytes32 public constant ENGINE_ROLE = keccak256("ENGINE_ROLE");
    bytes32 public constant REGULATOR_ROLE = keccak256("REGULATOR_ROLE");

    IERC20 public token;
    address public paymentToken;

    struct Settlement {
        uint256 amount;
        uint256 price;
        bool settled;
    }

    mapping(bytes32 => Settlement) public settlements;

    event SettlementCreated(bytes32 indexed settlementId, address indexed buyer, uint256 amount, uint256 price);
    event SettlementExecuted(bytes32 indexed settlementId);
    event PaymentReleased(bytes32 indexed settlementId, address indexed recipient, uint256 amount);

    constructor(
        address _token,
        address _paymentToken,
        address _engine,
        address _regulator
    ) Ownable(msg.sender) { // Fixed: Pass initialOwner to Ownable
        token = IERC20(_token);
        paymentToken = _paymentToken;
        // Ensure there is a role admin able to manage roles later
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(ENGINE_ROLE, _engine);
        _grantRole(REGULATOR_ROLE, _regulator);
    }

    function createSettlement(
        bytes32 settlementId,
        uint256 amount,
        uint256 price
    ) external onlyRole(ENGINE_ROLE) {
        require(!settlements[settlementId].settled, "Settlement already exists");
        require(amount > 0 && price > 0, "Invalid amount or price");

        settlements[settlementId] = Settlement({
            amount: amount,
            price: price,
            settled: false
        });

        emit SettlementCreated(settlementId, msg.sender, amount, price);
    }

    function executeSettlement(bytes32 settlementId)
        external
        payable
        nonReentrant
        whenNotPaused
    {
        Settlement storage settlement = settlements[settlementId];
        require(!settlement.settled, "Settlement already executed");
        require(msg.value == settlement.price, "Incorrect payment amount");

        settlement.settled = true;
        token.safeTransferFrom(msg.sender, address(this), settlement.amount);

        emit SettlementExecuted(settlementId);
    }

    function releasePayment(
        bytes32 settlementId,
        address payable recipient
    ) external onlyRole(REGULATOR_ROLE) nonReentrant {
        Settlement storage settlement = settlements[settlementId];
        require(settlement.settled, "Settlement not executed");

        (bool sent, ) = recipient.call{value: settlement.price}("");
        require(sent, "Failed to send payment");

        emit PaymentReleased(settlementId, recipient, settlement.price);
    }

    // Override to prevent ownership renounce (optional but recommended)
    function renounceOwnership() public override onlyOwner {
        revert("Ownership cannot be renounced");
    }

    // Pausable overrides
    function pause() external onlyOwner {
        _pause();
    }

    function unpause() external onlyOwner {
        _unpause();
    }
}
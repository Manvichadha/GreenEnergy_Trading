// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol"; // <-- Add this

contract MeterRegistry is AccessControl {
    bytes32 public constant REGISTRAR_ROLE = keccak256("REGISTRAR_ROLE");

    struct Meter {
        address pubKey;
        bool active;
    }

    mapping(bytes32 => Meter) public meters;

    event MeterRegistered(bytes32 meterId, address pubKey);
    event MeterDeactivated(bytes32 meterId);

    constructor() {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
    }

    function registerMeter(bytes32 meterId, address pubKey) external onlyRole(REGISTRAR_ROLE) {
        meters[meterId] = Meter(pubKey, true);
        emit MeterRegistered(meterId, pubKey);
    }

    function deactivateMeter(bytes32 meterId) external onlyRole(REGISTRAR_ROLE) {
        meters[meterId].active = false;
        emit MeterDeactivated(meterId);
    }

    function attestReading(bytes32 meterId, bytes32 readingHash, bytes calldata signature)
        external
        view
        returns (bool)
    {
        require(meters[meterId].active, "Meter not active");
        address signer = recoverSigner(readingHash, signature);
        return signer == meters[meterId].pubKey;
    }

    function recoverSigner(bytes32 hash, bytes memory sig) internal pure returns (address) {
        return ECDSA.recover(hash, sig); // Now works!
    }
}
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

contract KWhToken is ERC20, Ownable {
    constructor() ERC20("KWhToken", "KWH") Ownable(msg.sender) {}  // ✅ Correct

    // Only owner (meter registrar/oracle) can mint
    function mint(address to, uint256 amount) external onlyOwner {
        _mint(to, amount);
    }
    
    // Only owner can burn from any address (for facilitating trades)
    function burn(address from, uint256 amount) external onlyOwner {
        _burn(from, amount);
    }
}
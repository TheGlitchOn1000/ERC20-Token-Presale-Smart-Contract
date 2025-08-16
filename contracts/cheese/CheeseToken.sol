// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/// @title CheeseToken
/// @notice Basic ERC20 token with a fixed max supply and owner-restricted minting.
contract CheeseToken is ERC20, Ownable {
	uint256 public immutable maxSupply;

	constructor(uint256 maxSupply_, address initialOwner)
		ERC20("Cheese", "CHEESE")
		Ownable(initialOwner)
	{
		require(maxSupply_ > 0, "maxSupply=0");
		maxSupply = maxSupply_;
	}

	/// @notice Mint `amount` tokens to `to`. Only owner (intended: presale contract after ownership transfer).
	function mint(address to, uint256 amount) external onlyOwner {
		require(to != address(0), "to=0");
		require(totalSupply() + amount <= maxSupply, "cap exceeded");
		_mint(to, amount);
	}
}
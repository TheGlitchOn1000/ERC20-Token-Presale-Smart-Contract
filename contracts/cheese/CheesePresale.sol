// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

interface ICheeseToken is IERC20 {
	function mint(address to, uint256 amount) external;
}

/// @title CheesePresale
/// @notice ETH-based presale for CHEESE token with soft/hard cap, claim/refund, and time window.
contract CheesePresale is Ownable, ReentrancyGuard {
	ICheeseToken public immutable token;

	// Pricing: how many token units per 1 ETH (18 decimals). For example, 10_000 tokens per ETH.
	uint256 public immutable tokensPerEth;

	// Caps and timing expressed in wei and unix timestamps.
	uint256 public immutable softCapWei;
	uint256 public immutable hardCapWei;
	uint256 public immutable startTime;
	uint256 public immutable endTime;

	// Accounting
	uint256 public totalRaisedWei;
	mapping(address => uint256) public contributionsWei;
	mapping(address => uint256) public claimedTokenAmount;

	bool public finalized; // set true when owner finalizes after end or when hard cap reached
	bool public canceled;  // owner can cancel before end; enables refunds

	event Contributed(address indexed buyer, uint256 amountWei, uint256 tokensAllocated);
	event Refunded(address indexed buyer, uint256 amountWei);
	event Claimed(address indexed buyer, uint256 tokenAmount);
	event Finalized(uint256 totalRaisedWei, bool success);
	event Canceled();

	constructor(
		address owner_,
		ICheeseToken token_,
		uint256 tokensPerEth_,
		uint256 softCapWei_,
		uint256 hardCapWei_,
		uint256 startTime_,
		uint256 endTime_
	) Ownable(owner_) {
		require(address(token_) != address(0), "token=0");
		require(tokensPerEth_ > 0, "rate=0");
		require(softCapWei_ > 0 && hardCapWei_ > 0 && hardCapWei_ >= softCapWei_, "caps");
		require(endTime_ > startTime_ && endTime_ > block.timestamp, "time");

		token = token_;
		tokensPerEth = tokensPerEth_;
		softCapWei = softCapWei_;
		hardCapWei = hardCapWei_;
		startTime = startTime_;
		endTime = endTime_;
	}

	modifier onlyWhileOpen() {
		require(block.timestamp >= startTime && block.timestamp <= endTime, "closed");
		_;
	}

	receive() external payable {
		_contribute(msg.sender);
	}

	function buy() external payable onlyWhileOpen nonReentrant {
		_contribute(msg.sender);
	}

	function _contribute(address buyer) internal {
		require(!canceled, "canceled");
		require(!finalized, "finalized");
		require(msg.value > 0, "no eth");
		require(totalRaisedWei < hardCapWei, "hard cap reached");

		uint256 accepted = msg.value;
		uint256 newTotal = totalRaisedWei + accepted;
		if (newTotal > hardCapWei) {
			accepted = hardCapWei - totalRaisedWei;
			uint256 refundExcess = msg.value - accepted;
			(bool rfOk, ) = buyer.call{value: refundExcess}("");
			require(rfOk, "refund fail");
			newTotal = hardCapWei;
		}

		totalRaisedWei = newTotal;
		contributionsWei[buyer] += accepted;

		uint256 tokens = (accepted * tokensPerEth) / 1 ether;
		emit Contributed(buyer, accepted, tokens);

		if (totalRaisedWei == hardCapWei) {
			finalized = true; // auto-finalize on hard cap
			emit Finalized(totalRaisedWei, true);
		}
	}

	function claim() external nonReentrant {
		require(!canceled, "canceled");
		require(block.timestamp > endTime || finalized, "not ended");
		require(totalRaisedWei >= softCapWei, "softcap not met");

		uint256 contrib = contributionsWei[msg.sender];
		require(contrib > 0, "no contrib");
		require(claimedTokenAmount[msg.sender] == 0, "claimed");

		uint256 tokenAmount = (contrib * tokensPerEth) / 1 ether;
		claimedTokenAmount[msg.sender] = tokenAmount;
		token.mint(msg.sender, tokenAmount);
		emit Claimed(msg.sender, tokenAmount);
	}

	function refund() external nonReentrant {
		require(canceled || (block.timestamp > endTime && totalRaisedWei < softCapWei), "no refund");

		uint256 contrib = contributionsWei[msg.sender];
		require(contrib > 0, "no contrib");

		contributionsWei[msg.sender] = 0;
		(bool ok, ) = msg.sender.call{value: contrib}("");
		require(ok, "refund fail");
		emit Refunded(msg.sender, contrib);
	}

	function finalize() external onlyOwner {
		require(!finalized, "finalized");
		require(!canceled, "canceled");
		require(block.timestamp > endTime || totalRaisedWei == hardCapWei, "not end");

		finalized = true;
		bool success = totalRaisedWei >= softCapWei;
		emit Finalized(totalRaisedWei, success);
	}

	function withdrawEth(address payable to, uint256 amountWei) external onlyOwner {
		require(finalized, "not final");
		require(totalRaisedWei >= softCapWei, "softcap not met");
		require(to != address(0), "to=0");
		require(amountWei <= address(this).balance, "bal");
		(bool ok, ) = to.call{value: amountWei}("");
		require(ok, "withdraw fail");
	}

	function cancel() external onlyOwner {
		require(!finalized, "finalized");
		require(!canceled, "canceled");
		require(block.timestamp < endTime, "ended");
		canceled = true;
		emit Canceled();
	}
}
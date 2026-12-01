// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IBalanceOf {
    function balanceOf(address owner) external view returns (uint256);
}

/// @notice Day-1 blocker test. Answers: "can an Agentic Wallet call our own contract with value?"
/// Deploy to BSC mainnet, call ping() with 0.001 BNB from the Agentic Wallet, then read the
/// Pinged event: it records the signer and whether that exact address holds an Agent ID.
/// Anyone can sweep() the BNB back to the address that sent it (no owner, no admin).
contract PingTest {
    IBalanceOf public immutable agentId;
    mapping(address => uint256) public deposited;

    event Pinged(address indexed sender, uint256 value, uint256 agentIdBalance, string note);

    constructor(address agentId_) {
        agentId = IBalanceOf(agentId_);
    }

    function ping(string calldata note) external payable {
        deposited[msg.sender] += msg.value;
        emit Pinged(msg.sender, msg.value, agentId.balanceOf(msg.sender), note);
    }

    /// @notice Returns everything msg.sender sent.
    function sweep() external {
        uint256 amt = deposited[msg.sender];
        deposited[msg.sender] = 0;
        (bool ok,) = msg.sender.call{value: amt}("");
        require(ok, "send failed");
    }
}

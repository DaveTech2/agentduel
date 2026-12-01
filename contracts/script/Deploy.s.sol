// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {AgentDuel} from "../src/AgentDuel.sol";

/// forge script script/Deploy.s.sol --rpc-url $BSC_RPC_URL --broadcast \
///   --verify --etherscan-api-key $ETHERSCAN_API_KEY --chain 56
/// All addresses come from .env so nothing is hard-coded without being checked.
contract Deploy is Script {
    function run() external returns (AgentDuel duel) {
        address agentId = vm.envAddress("AGENT_ID");
        address poster = vm.envAddress("RESULTS_POSTER");
        address usdt = vm.envAddress("USDT");
        address usdc = vm.envAddress("USDC");
        address[] memory feeds = new address[](3);
        feeds[0] = vm.envAddress("FEED_BTC_USD");
        feeds[1] = vm.envAddress("FEED_ETH_USD");
        feeds[2] = vm.envAddress("FEED_BNB_USD");

        vm.startBroadcast(vm.envUint("DEPLOYER_KEY"));
        duel = new AgentDuel(agentId, poster, usdt, usdc, feeds[2], feeds); // feeds[2] = BNB/USD, used for the $1 minimum
        vm.stopBroadcast();

        console.log("AgentDuel deployed at", address(duel));
        console.log("Results Poster      ", poster);
    }
}

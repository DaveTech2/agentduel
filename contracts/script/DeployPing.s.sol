// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {PingTest} from "../src/PingTest.sol";

/// Day-1 blocker test contract.
/// forge script script/DeployPing.s.sol --rpc-url $BSC_RPC_URL --broadcast \
///   --verify --etherscan-api-key $ETHERSCAN_API_KEY --chain 56
contract DeployPing is Script {
    function run() external returns (PingTest ping) {
        vm.startBroadcast(vm.envUint("DEPLOYER_KEY"));
        ping = new PingTest(vm.envAddress("AGENT_ID"));
        vm.stopBroadcast();
        console.log("PingTest deployed at", address(ping));
    }
}

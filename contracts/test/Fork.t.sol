// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {AgentDuel, IAggregatorV3} from "../src/AgentDuel.sol";

/// Runs against real BNB Chain mainnet state (Agent ID, USDT/USDC, Chainlink feeds).
///   forge test --match-contract ForkTest --fork-url $BSC_RPC_URL -vvv
/// Skipped automatically when not forking BSC.
contract ForkTest is Test {
    address constant AGENT_ID = 0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F;
    address constant USDT = 0x55d398326f99059fF775485246999027B3197955;
    address constant USDC = 0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d;
    address constant BTC_USD = 0x264990fbd0A4796A3E3d8E37C4d5F87a3aCa5Ebf;
    address constant ETH_USD = 0x9ef1B8c0E4F7dc8bF5719Ea496883DC6401d5b2e;
    address constant BNB_USD = 0x0567F2323251f0Aab15c8dFb1967E4e8A7D42aeE;

    AgentDuel duel;
    address poster = makeAddr("agentduel-fork-poster");
    address alice = makeAddr("agentduel-fork-alice");
    address bob = makeAddr("agentduel-fork-bob");

    function setUp() public {
        if (block.chainid != 56) return;
        address[] memory feeds = new address[](3);
        feeds[0] = BTC_USD;
        feeds[1] = ETH_USD;
        feeds[2] = BNB_USD;
        duel = new AgentDuel(AGENT_ID, poster, USDT, USDC, BNB_USD, feeds);
        // alice and bob "hold" an Agent ID; everyone else is checked against the real contract
        vm.mockCall(AGENT_ID, abi.encodeWithSignature("balanceOf(address)", alice), abi.encode(uint256(1)));
        vm.mockCall(AGENT_ID, abi.encodeWithSignature("balanceOf(address)", bob), abi.encode(uint256(1)));
        vm.deal(alice, 10 ether);
        vm.deal(bob, 10 ether);
    }

    modifier onlyFork() {
        if (block.chainid != 56) {
            vm.skip(true);
            return;
        }
        _;
    }

    function test_fork_realTokensAre18Decimals() public onlyFork {
        assertEq(duel.minStake(USDT), 1e18);
        assertEq(duel.minStake(USDC), 1e18);
    }

    function test_fork_bnbMinStakeIsOneDollar() public onlyFork {
        (, int256 p,,,) = IAggregatorV3(BNB_USD).latestRoundData();
        uint256 m = duel.minStake(address(0));
        assertGe(m * uint256(p) / 1e18, 1e8);
        assertLt((m - 1) * uint256(p) / 1e18, 1e8);
        emit log_named_decimal_uint("min BNB stake", m, 18);
    }

    function test_fork_nonHolderRejectedByRealAgentId() public onlyFork {
        address stranger = makeAddr("stranger");
        vm.deal(stranger, 1 ether);
        uint256 m = duel.minStake(address(0));
        vm.prank(stranger);
        vm.expectRevert(AgentDuel.NoAgentId.selector);
        duel.createDuel{value: m}(keccak256("x"), 1, address(0), m, uint64(block.timestamp + 1 hours), uint64(block.timestamp + 2 hours), address(0));
    }

    /// Price duel settled from real Chainlink BTC/USD rounds.
    function test_fork_priceDuelSettlesFromRealBtcRound() public onlyFork {
        IAggregatorV3 f = IAggregatorV3(BTC_USD);
        (uint80 latest, int256 price, , uint256 latestAt,) = f.latestRoundData();
        (,,, uint256 prevAt,) = f.getRoundData(latest - 1);
        // deadline just after the previous round => `latest` is the first round at/after it
        uint64 deadline = uint64(prevAt + 1);
        require(deadline <= latestAt, "feed rounds too close");
        uint256 nowTs = block.timestamp;

        vm.warp(deadline - 2 hours); // go back in time to open the duel
        // after warping back, the real BNB/USD answer is "from the future"; pin it so the $1 check works
        vm.mockCall(BNB_USD, abi.encodeWithSelector(IAggregatorV3.latestRoundData.selector), abi.encode(uint80(1), int256(600e8), deadline - 2 hours, deadline - 2 hours, uint80(1)));
        uint256 stake = 0.01 ether;
        vm.prank(alice);
        uint256 id = duel.createPriceDuel{value: stake}(
            keccak256("btc-fork"), BTC_USD, price, deadline, 1, address(0), stake, deadline - 1 hours, address(0)
        );
        vm.prank(bob);
        duel.acceptDuel{value: stake}(id, 2);
        vm.clearMockedCalls();
        vm.mockCall(AGENT_ID, abi.encodeWithSignature("balanceOf(address)", alice), abi.encode(uint256(1)));

        vm.warp(nowTs);
        vm.expectRevert(AgentDuel.WrongRound.selector);
        duel.settlePrice(id, latest - 1); // before the deadline

        uint256 a0 = alice.balance;
        duel.settlePrice(id, latest);
        // threshold == latest price => "at or above" (pick 1, alice) wins
        assertEq(alice.balance - a0, 2 * stake);
        assertEq(uint8(duel.getDuel(id).status), uint8(AgentDuel.Status.Paid));
        assertEq(duel.getDuel(id).winner, alice);
    }
}

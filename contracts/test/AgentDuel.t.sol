// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {AgentDuel} from "../src/AgentDuel.sol";
import {MockAgentId, MockToken, MockFeed, Rejecter} from "./Mocks.sol";

contract AgentDuelTest is Test {
    AgentDuel duel;
    MockAgentId aid;
    MockToken usdt;
    MockToken usdc;
    MockFeed feed;
    MockFeed bnbFeed;

    address poster = makeAddr("poster");
    address alice = makeAddr("alice");
    address bob = makeAddr("bob");
    address carol = makeAddr("carol"); // no Agent ID

    bytes32 constant EV = keccak256(bytes("epl-2026-12-06-ars-che"));
    uint64 T0 = 1_765_000_000;
    uint64 ACCEPT;
    uint64 START;

    function setUp() public {
        vm.warp(T0);
        ACCEPT = T0 + 1 days;
        START = T0 + 2 days;
        aid = new MockAgentId();
        usdt = new MockToken();
        usdc = new MockToken();
        feed = new MockFeed();
        bnbFeed = new MockFeed();
        bnbFeed.setRound(1, 600e8, T0); // BNB = $600 => $1 min = 0.0016667 BNB
        address[] memory feeds = new address[](2);
        feeds[0] = address(feed);
        feeds[1] = address(bnbFeed);
        duel = new AgentDuel(address(aid), poster, address(usdt), address(usdc), address(bnbFeed), feeds);

        aid.give(alice);
        aid.give(bob);
        vm.deal(alice, 100 ether);
        vm.deal(bob, 100 ether);
        vm.deal(carol, 100 ether);
        usdt.mint(alice, 1000e18);
        usdt.mint(bob, 1000e18);
    }

    // ---------------------------------------------------------------- helpers
    function _createBnb(uint256 stake) internal returns (uint256 id) {
        vm.prank(alice);
        id = duel.createDuel{value: stake}(EV, 1, address(0), stake, ACCEPT, START, address(0));
    }

    function _live(uint256 stake) internal returns (uint256 id) {
        id = _createBnb(stake);
        vm.prank(bob);
        duel.acceptDuel{value: stake}(id, 2);
    }

    // ---------------------------------------------------------------- access control
    function test_createWithoutAgentId_reverts() public {
        vm.prank(carol);
        vm.expectRevert(AgentDuel.NoAgentId.selector);
        duel.createDuel{value: 1 ether}(EV, 1, address(0), 1 ether, ACCEPT, START, address(0));
    }

    function test_acceptWithoutAgentId_reverts() public {
        uint256 id = _createBnb(1 ether);
        vm.prank(carol);
        vm.expectRevert(AgentDuel.NoAgentId.selector);
        duel.acceptDuel{value: 1 ether}(id, 2);
    }

    // ---------------------------------------------------------------- create validation
    function test_create_badTimes_reverts() public {
        vm.startPrank(alice);
        vm.expectRevert(AgentDuel.BadTimes.selector); // deadline after event start
        duel.createDuel{value: 1 ether}(EV, 1, address(0), 1 ether, START + 1, START, address(0));
        vm.expectRevert(AgentDuel.BadTimes.selector); // deadline in the past
        duel.createDuel{value: 1 ether}(EV, 1, address(0), 1 ether, T0, START, address(0));
        vm.stopPrank();
    }

    function test_create_wrongValue_reverts() public {
        vm.prank(alice);
        vm.expectRevert(AgentDuel.BadStake.selector);
        duel.createDuel{value: 0.5 ether}(EV, 1, address(0), 1 ether, ACCEPT, START, address(0));
    }

    function test_create_unknownToken_reverts() public {
        vm.prank(alice);
        vm.expectRevert(AgentDuel.BadToken.selector);
        duel.createDuel(EV, 1, address(0xdead), 1 ether, ACCEPT, START, address(0));
    }

    // ---------------------------------------------------------------- $1 minimum stake
    function test_minStake_values() public view {
        assertEq(duel.minStake(address(usdt)), 1e18);
        assertEq(duel.minStake(address(usdc)), 1e18);
        uint256 m = duel.minStake(address(0));
        assertEq(m, (uint256(1e26) + 600e8 - 1) / 600e8);
        assertGe(m * 600e8 / 1e18, 1e8); // worth at least $1
    }

    function test_bnbBelowOneDollar_reverts() public {
        uint256 m = duel.minStake(address(0));
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(AgentDuel.StakeBelowMinimum.selector, m));
        duel.createDuel{value: m - 1}(EV, 1, address(0), m - 1, ACCEPT, START, address(0));
        vm.prank(alice);
        duel.createDuel{value: m}(EV, 1, address(0), m, ACCEPT, START, address(0)); // exactly $1 ok
    }

    function test_tokenBelowOneDollar_reverts() public {
        vm.startPrank(alice);
        usdt.approve(address(duel), 1e18);
        vm.expectRevert(abi.encodeWithSelector(AgentDuel.StakeBelowMinimum.selector, 1e18));
        duel.createDuel(EV, 1, address(usdt), 0.99e18, ACCEPT, START, address(0));
        duel.createDuel(EV, 1, address(usdt), 1e18, ACCEPT, START, address(0));
        vm.stopPrank();
    }

    function test_staleBnbPrice_reverts() public {
        vm.warp(T0 + 1 days + 1);
        vm.prank(alice);
        vm.expectRevert(AgentDuel.StalePrice.selector);
        duel.createDuel{value: 1 ether}(EV, 1, address(0), 1 ether, T0 + 2 days, T0 + 3 days, address(0));
    }

    // ---------------------------------------------------------------- accept validation
    function test_acceptAfterDeadline_reverts() public {
        uint256 id = _createBnb(1 ether);
        vm.warp(ACCEPT);
        vm.prank(bob);
        vm.expectRevert(AgentDuel.TooLate.selector);
        duel.acceptDuel{value: 1 ether}(id, 2);
    }

    function test_acceptAfterEventStart_reverts() public {
        uint256 id = _createBnb(1 ether);
        vm.warp(START + 1);
        vm.prank(bob);
        vm.expectRevert(AgentDuel.TooLate.selector);
        duel.acceptDuel{value: 1 ether}(id, 2);
    }

    function test_acceptSamePick_reverts() public {
        uint256 id = _createBnb(1 ether);
        vm.prank(bob);
        vm.expectRevert(AgentDuel.BadPick.selector);
        duel.acceptDuel{value: 1 ether}(id, 1);
    }

    function test_acceptOwnDuel_reverts() public {
        uint256 id = _createBnb(1 ether);
        vm.prank(alice);
        vm.expectRevert(AgentDuel.NotAllowed.selector);
        duel.acceptDuel{value: 1 ether}(id, 2);
    }

    function test_directedDuel_onlyOpponent() public {
        address dave = makeAddr("dave");
        aid.give(dave);
        vm.deal(dave, 10 ether);
        vm.prank(alice);
        uint256 id = duel.createDuel{value: 1 ether}(EV, 1, address(0), 1 ether, ACCEPT, START, bob);
        vm.prank(dave);
        vm.expectRevert(AgentDuel.NotAllowed.selector);
        duel.acceptDuel{value: 1 ether}(id, 2);
        vm.prank(bob);
        duel.acceptDuel{value: 1 ether}(id, 2);
    }

    // ---------------------------------------------------------------- results
    function test_resultPick1_p1Gets2x() public {
        uint256 id = _live(1 ether);
        uint256 before = alice.balance;
        vm.prank(poster);
        duel.postResult(EV, 1);
        duel.settle(id);
        assertEq(alice.balance - before, 2 ether);
        assertEq(address(duel).balance, 0);
        (uint64 w, uint64 l, uint64 p) = duel.recordOf(alice);
        assertEq(w, 1);
        assertEq(l, 0);
        assertEq(p, 1);
        (w, l, p) = duel.recordOf(bob);
        assertEq(l, 1);
        assertEq(uint8(duel.getDuel(id).status), uint8(AgentDuel.Status.Paid));
        assertEq(duel.getDuel(id).winner, alice);
    }

    function test_resultPick2_p2Gets2x() public {
        uint256 id = _live(1 ether);
        uint256 before = bob.balance;
        vm.prank(poster);
        duel.postResult(EV, 2);
        duel.settle(id);
        assertEq(bob.balance - before, 2 ether);
    }

    function test_resultNeither_bothRefunded() public {
        uint256 id = _live(1 ether);
        uint256 a = alice.balance;
        uint256 b = bob.balance;
        vm.prank(poster);
        duel.postResult(EV, 255);
        duel.settle(id);
        assertEq(alice.balance - a, 1 ether);
        assertEq(bob.balance - b, 1 ether);
        assertEq(uint8(duel.getDuel(id).status), uint8(AgentDuel.Status.Refunded));
    }

    function test_tokenDuel_exactApproval_paid() public {
        vm.startPrank(alice);
        usdt.approve(address(duel), 10e18);
        uint256 id = duel.createDuel(EV, 1, address(usdt), 10e18, ACCEPT, START, address(0));
        vm.stopPrank();
        vm.startPrank(bob);
        usdt.approve(address(duel), 10e18);
        duel.acceptDuel(id, 2);
        vm.stopPrank();
        vm.prank(poster);
        duel.postResult(EV, 2);
        duel.settle(id);
        assertEq(usdt.balanceOf(bob), 1010e18);
        assertEq(usdt.balanceOf(alice), 990e18);
        assertEq(usdt.balanceOf(address(duel)), 0);
    }

    function test_postResult_nonPoster_reverts() public {
        vm.prank(alice);
        vm.expectRevert(AgentDuel.NotPoster.selector);
        duel.postResult(EV, 1);
    }

    function test_postResult_twice_reverts() public {
        vm.startPrank(poster);
        duel.postResult(EV, 1);
        vm.expectRevert(AgentDuel.AlreadyPosted.selector);
        duel.postResult(EV, 2);
        vm.stopPrank();
    }

    function test_settleTwice_reverts() public {
        uint256 id = _live(1 ether);
        vm.prank(poster);
        duel.postResult(EV, 1);
        duel.settle(id);
        vm.expectRevert(AgentDuel.BadStatus.selector);
        duel.settle(id);
    }

    function test_settleWithoutResult_reverts() public {
        uint256 id = _live(1 ether);
        vm.expectRevert(AgentDuel.NoResult.selector);
        duel.settle(id);
    }

    // ---------------------------------------------------------------- stale / cancel
    function test_refundStale_before48h_reverts() public {
        uint256 id = _live(1 ether);
        vm.warp(START + 48 hours - 1);
        vm.expectRevert(AgentDuel.TooEarly.selector);
        duel.refundStale(id);
    }

    function test_refundStale_after48h_refunds() public {
        uint256 id = _live(1 ether);
        vm.warp(START + 48 hours);
        uint256 a = alice.balance;
        duel.refundStale(id);
        assertEq(alice.balance - a, 1 ether);
        assertEq(address(duel).balance, 0);
    }

    function test_refundStale_whenResultExists_reverts() public {
        uint256 id = _live(1 ether);
        vm.prank(poster);
        duel.postResult(EV, 1);
        vm.warp(START + 48 hours);
        vm.expectRevert(AgentDuel.NotAllowed.selector);
        duel.refundStale(id);
    }

    function test_cancel_creatorAnytime_othersAfterDeadline() public {
        uint256 id = _createBnb(1 ether);
        vm.prank(bob);
        vm.expectRevert(AgentDuel.TooEarly.selector);
        duel.cancel(id);
        uint256 a = alice.balance;
        vm.prank(alice);
        duel.cancel(id);
        assertEq(alice.balance - a, 1 ether);

        uint256 id2 = _createBnb(1 ether);
        vm.warp(ACCEPT);
        vm.prank(bob);
        duel.cancel(id2);
        assertEq(uint8(duel.getDuel(id2).status), uint8(AgentDuel.Status.Cancelled));
    }

    // ---------------------------------------------------------------- BNB winner that rejects payment
    function test_rejectingWinner_settleSucceeds_claimable() public {
        Rejecter r = new Rejecter();
        aid.give(address(r));
        vm.deal(address(r), 10 ether);
        uint256 id = _createBnb(1 ether);
        r.exec(address(duel), 1 ether, abi.encodeCall(AgentDuel.acceptDuel, (id, 2)));
        vm.prank(poster);
        duel.postResult(EV, 2);
        duel.settle(id); // must not revert
        assertEq(duel.claimable(address(r), address(0)), 2 ether);
        assertEq(uint8(duel.getDuel(id).status), uint8(AgentDuel.Status.Paid));
    }

    function test_withdraw_nothing_reverts() public {
        vm.expectRevert(AgentDuel.NothingToWithdraw.selector);
        duel.withdraw(address(0));
    }

    // ---------------------------------------------------------------- price duels
    uint80 constant PHASE = uint80(1) << 64;

    function _priceDuel() internal returns (uint256 id) {
        vm.prank(alice);
        id = duel.createPriceDuel{value: 1 ether}(
            keccak256("btc-100k"), address(feed), 100_000e8, START, 1, address(0), 1 ether, ACCEPT, address(0)
        );
        vm.prank(bob);
        duel.acceptDuel{value: 1 ether}(id, 2);
    }

    function test_price_firstRoundAfterDeadline_pays() public {
        uint256 id = _priceDuel();
        feed.setRound(PHASE | 10, 99_000e8, START - 30);
        feed.setRound(PHASE | 11, 101_000e8, START + 20);
        feed.setRound(PHASE | 12, 98_000e8, START + 80);
        vm.warp(START + 100);
        uint256 a = alice.balance;
        duel.settlePrice(id, PHASE | 11);
        assertEq(alice.balance - a, 2 ether);
    }

    function test_price_wrongRound_reverts() public {
        uint256 id = _priceDuel();
        feed.setRound(PHASE | 9, 99_500e8, START - 90);
        feed.setRound(PHASE | 10, 99_000e8, START - 30);
        feed.setRound(PHASE | 11, 101_000e8, START + 20);
        feed.setRound(PHASE | 12, 98_000e8, START + 80);
        vm.warp(START + 100);
        vm.expectRevert(AgentDuel.WrongRound.selector); // not the first after the deadline
        duel.settlePrice(id, PHASE | 12);
        vm.expectRevert(AgentDuel.WrongRound.selector); // before the deadline
        duel.settlePrice(id, PHASE | 10);
    }

    function test_price_beforeDeadline_reverts() public {
        uint256 id = _priceDuel();
        vm.expectRevert(AgentDuel.TooEarly.selector);
        duel.settlePrice(id, PHASE | 11);
    }

    function test_price_disallowedFeed_reverts() public {
        vm.prank(alice);
        vm.expectRevert(AgentDuel.BadFeed.selector);
        duel.createPriceDuel{value: 1 ether}(
            keccak256("x"), address(0xbeef), 1e8, START, 1, address(0), 1 ether, ACCEPT, address(0)
        );
    }

    function test_price_cannotUseSettle() public {
        uint256 id = _priceDuel();
        vm.expectRevert(AgentDuel.WrongDuelType.selector);
        duel.settle(id);
    }

    // ---------------------------------------------------------------- fuzz: paid out == staked
    function testFuzz_conservation(uint96 stake, uint8 result) public {
        vm.assume(result > 0);
        stake = uint96(bound(stake, duel.minStake(address(0)), 50 ether));
        uint256 a0 = alice.balance;
        uint256 b0 = bob.balance;
        uint256 id = _live(stake);
        vm.prank(poster);
        duel.postResult(EV, result);
        duel.settle(id);
        assertEq(address(duel).balance, 0);
        assertEq(alice.balance + bob.balance, a0 + b0);
    }
}

// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IERC20Metadata} from "@openzeppelin/contracts/token/ERC20/extensions/IERC20Metadata.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

interface IAgentId {
    function balanceOf(address owner) external view returns (uint256);
}

interface IAggregatorV3 {
    function latestRoundData()
        external
        view
        returns (uint80 roundId, int256 answer, uint256 startedAt, uint256 updatedAt, uint80 answeredInRound);

    function getRoundData(uint80 roundId)
        external
        view
        returns (uint80 roundId_, int256 answer, uint256 startedAt, uint256 updatedAt, uint80 answeredInRound);
}

/// @title AgentDuel v2
/// @notice 1:1 duels between Agent ID holders on real-world events.
///   - Event duels (football etc.) are settled from a result posted once by the immutable Results Poster.
///   - Price duels are settled trustlessly from a Chainlink round: anyone proves which round is the
///     first one at/after the deadline.
///   - Minimum stake: $1 per player (USDT/USDC: 1 token; BNB: priced live from Chainlink BNB/USD).
/// No owner, no pause, no upgrade, no fee. The Results Poster can only post a result once per event;
/// it cannot move funds or change players.
contract AgentDuel is ReentrancyGuard {
    using SafeERC20 for IERC20;

    // ------------------------------------------------------------------ constants / immutables
    uint64 public constant STALE_AFTER = 48 hours;
    uint8 public constant NEITHER = 255; // result meaning "no pick wins" (draw, void...) => refund
    uint8 public constant PRICE_ABOVE = 1; // price >= threshold
    uint8 public constant PRICE_BELOW = 2; // price < threshold
    uint256 public constant MIN_STAKE_USD = 1e8; // $1 in Chainlink 8-decimal USD units
    uint256 public constant MAX_PRICE_AGE = 1 days; // BNB/USD answer older than this is refused for the min check

    IAgentId public immutable agentId;
    address public immutable resultsPoster;
    address public immutable USDT;
    address public immutable USDC;
    IAggregatorV3 public immutable bnbUsdFeed;
    uint256 internal immutable usdtOneDollar; // 10**decimals
    uint256 internal immutable usdcOneDollar;

    /// @notice Chainlink feeds allowed for price duels, fixed at deploy.
    mapping(address => bool) public allowedFeed;

    // ------------------------------------------------------------------ storage (packed: create writes 3 slots)
    enum Status {
        None,
        Open, // created, waiting for opponent
        Live, // accepted, waiting for result
        Paid,
        Refunded,
        Cancelled
    }

    struct Packed {
        // slot 0 (written at create)
        address p1;
        uint8 pick1;
        Status status;
        uint40 acceptDeadline; // uint40 seconds: fine until year 36812
        uint40 eventStart; // event duels: kickoff. price duels: the price deadline.
        // slot 1 (written at accept)
        address p2;
        uint8 pick2;
        bool p2Won;
        // slot 2
        address opponent; // if set, only this address may accept
        // slot 3
        address token; // address(0) = BNB
        uint96 stake; // per player
        // slot 4
        bytes32 eventId; // keccak256(bytes(catalogEventId))
        // slot 5 (price duels only)
        address feed;
        int96 threshold; // in feed units
    }

    /// @notice Unpacked view returned by getDuel (stable ABI for the web, skill and bot).
    struct Duel {
        address p1;
        address p2;
        address opponent;
        address token;
        uint256 stake;
        bytes32 eventId;
        uint8 pick1;
        uint8 pick2;
        uint64 acceptDeadline;
        uint64 eventStart;
        Status status;
        address feed;
        int256 threshold;
        address winner;
    }

    struct Record {
        uint64 wins;
        uint64 losses;
        uint64 played; // wins + losses + live duels that ended in a refund
    }

    uint256 public duelCount;
    mapping(uint256 => Packed) internal _duels;
    mapping(bytes32 => uint8) public resultOf; // 0 = not posted; 1..254 outcome code; 255 = neither
    mapping(address => Record) internal _records;
    /// @notice Payouts that could not be pushed (e.g. winner contract rejects BNB). user => token => amount
    mapping(address => mapping(address => uint256)) public claimable;

    // ------------------------------------------------------------------ events
    event DuelCreated(
        uint256 indexed duelId,
        address indexed p1,
        bytes32 indexed eventId,
        address token,
        uint256 stake,
        uint8 pick1,
        uint64 acceptDeadline,
        uint64 eventStart,
        address opponent,
        address feed,
        int256 threshold
    );
    event DuelAccepted(uint256 indexed duelId, address indexed p2, uint8 pick2);
    event ResultPosted(bytes32 indexed eventId, uint8 outcome);
    event PriceResolved(uint256 indexed duelId, uint80 roundId, int256 price, uint8 outcome);
    event DuelPaid(uint256 indexed duelId, address indexed winner, address token, uint256 amount);
    event DuelRefunded(uint256 indexed duelId);
    event DuelCancelled(uint256 indexed duelId);
    event PayoutDeferred(address indexed to, address token, uint256 amount);
    event Withdrawn(address indexed to, address token, uint256 amount);

    // ------------------------------------------------------------------ errors
    error NoAgentId();
    error BadToken();
    error BadStake();
    error StakeBelowMinimum(uint256 minStake);
    error StalePrice();
    error BadPick();
    error BadTimes();
    error BadFeed();
    error BadStatus();
    error NotAllowed();
    error TooLate();
    error TooEarly();
    error NotPoster();
    error AlreadyPosted();
    error NoResult();
    error WrongRound();
    error WrongDuelType();
    error NothingToWithdraw();

    modifier onlyAgent() {
        if (agentId.balanceOf(msg.sender) == 0) revert NoAgentId();
        _;
    }

    /// @param feeds_ Chainlink feeds allowed for price duels. bnbUsdFeed_ is also used for the $1 BNB minimum.
    constructor(
        address agentId_,
        address resultsPoster_,
        address usdt_,
        address usdc_,
        address bnbUsdFeed_,
        address[] memory feeds_
    ) {
        require(agentId_ != address(0) && resultsPoster_ != address(0) && bnbUsdFeed_ != address(0), "zero addr");
        agentId = IAgentId(agentId_);
        resultsPoster = resultsPoster_;
        USDT = usdt_;
        USDC = usdc_;
        bnbUsdFeed = IAggregatorV3(bnbUsdFeed_);
        usdtOneDollar = 10 ** IERC20Metadata(usdt_).decimals();
        usdcOneDollar = 10 ** IERC20Metadata(usdc_).decimals();
        for (uint256 i; i < feeds_.length; ++i) {
            allowedFeed[feeds_[i]] = true;
        }
    }

    // ------------------------------------------------------------------ create / accept / cancel

    /// @notice Open an event duel. `eventStart` comes from the catalog; acceptors must check it.
    function createDuel(
        bytes32 eventId,
        uint8 myOutcome,
        address token,
        uint256 stake,
        uint64 acceptDeadline,
        uint64 eventStart,
        address opponent
    ) external payable nonReentrant onlyAgent returns (uint256 id) {
        if (myOutcome == 0 || myOutcome == NEITHER) revert BadPick();
        id = _create(eventId, myOutcome, token, stake, acceptDeadline, eventStart, opponent);
        _emitCreated(id);
    }

    /// @notice Open a price duel: outcome 1 = price >= threshold at `deadline`, 2 = below.
    /// @param threshold in the feed's own units (USD feeds use 8 decimals: $100,000 = 100000e8).
    function createPriceDuel(
        bytes32 eventId,
        address feed,
        int256 threshold,
        uint64 deadline,
        uint8 myOutcome,
        address token,
        uint256 stake,
        uint64 acceptDeadline,
        address opponent
    ) external payable nonReentrant onlyAgent returns (uint256 id) {
        if (!allowedFeed[feed]) revert BadFeed();
        if (threshold <= 0 || threshold > type(int96).max) revert BadFeed();
        if (myOutcome != PRICE_ABOVE && myOutcome != PRICE_BELOW) revert BadPick();
        id = _create(eventId, myOutcome, token, stake, acceptDeadline, deadline, opponent);
        Packed storage d = _duels[id];
        d.feed = feed;
        // safe cast: 0 < threshold <= type(int96).max is checked at the top of createPriceDuel
        // forge-lint: disable-next-line(unsafe-typecast)
        d.threshold = int96(threshold);
        _emitCreated(id);
    }

    function _create(
        bytes32 eventId,
        uint8 myOutcome,
        address token,
        uint256 stake,
        uint64 acceptDeadline,
        uint64 eventStart,
        address opponent
    ) internal returns (uint256 id) {
        if (token != address(0) && token != USDT && token != USDC) revert BadToken();
        if (stake > type(uint96).max) revert BadStake();
        uint256 min = minStake(token);
        if (stake < min) revert StakeBelowMinimum(min);
        if (!(block.timestamp < acceptDeadline && acceptDeadline <= eventStart && eventStart <= type(uint40).max)) {
            revert BadTimes();
        }
        if (opponent == msg.sender) revert NotAllowed();

        _collect(token, stake);

        id = ++duelCount;
        Packed storage d = _duels[id];
        d.p1 = msg.sender;
        d.pick1 = myOutcome;
        d.status = Status.Open;
        // safe cast: acceptDeadline <= eventStart <= type(uint40).max is checked at the top of _create
        // forge-lint: disable-next-line(unsafe-typecast)
        d.acceptDeadline = uint40(acceptDeadline);
        // safe cast: acceptDeadline <= eventStart <= type(uint40).max is checked at the top of _create
        // forge-lint: disable-next-line(unsafe-typecast)
        d.eventStart = uint40(eventStart);
        if (opponent != address(0)) d.opponent = opponent;
        d.token = token;
        // safe cast: stake <= type(uint96).max is checked at the top of _create
        // forge-lint: disable-next-line(unsafe-typecast)
        d.stake = uint96(stake);
        d.eventId = eventId;
    }

    function _emitCreated(uint256 id) internal {
        Packed storage d = _duels[id];
        emit DuelCreated(
            id,
            d.p1,
            d.eventId,
            d.token,
            d.stake,
            d.pick1,
            d.acceptDeadline,
            d.eventStart,
            d.opponent,
            d.feed,
            d.threshold
        );
    }

    function acceptDuel(uint256 duelId, uint8 myOutcome) external payable nonReentrant onlyAgent {
        Packed storage d = _duels[duelId];
        if (d.status != Status.Open) revert BadStatus();
        if (block.timestamp >= d.acceptDeadline) revert TooLate();
        if (msg.sender == d.p1) revert NotAllowed();
        address opp = d.opponent;
        if (opp != address(0) && msg.sender != opp) revert NotAllowed();
        if (myOutcome == 0 || myOutcome == NEITHER || myOutcome == d.pick1) revert BadPick();
        if (d.feed != address(0) && myOutcome != PRICE_ABOVE && myOutcome != PRICE_BELOW) revert BadPick();

        _collect(d.token, d.stake);

        d.p2 = msg.sender;
        d.pick2 = myOutcome;
        d.status = Status.Live;
        emit DuelAccepted(duelId, msg.sender, myOutcome);
    }

    /// @notice Cancel an unaccepted duel. The creator can cancel any time while Open;
    /// anyone can cancel once the accept deadline has passed. Stake always returns to the creator.
    function cancel(uint256 duelId) external nonReentrant {
        Packed storage d = _duels[duelId];
        if (d.status != Status.Open) revert BadStatus();
        if (msg.sender != d.p1 && block.timestamp < d.acceptDeadline) revert TooEarly();
        d.status = Status.Cancelled;
        _send(d.p1, d.token, d.stake);
        emit DuelCancelled(duelId);
    }

    // ------------------------------------------------------------------ results / settlement

    /// @notice Results Poster only. One result per event, forever.
    function postResult(bytes32 eventId, uint8 outcome) external {
        if (msg.sender != resultsPoster) revert NotPoster();
        if (outcome == 0) revert BadPick();
        if (resultOf[eventId] != 0) revert AlreadyPosted();
        resultOf[eventId] = outcome;
        emit ResultPosted(eventId, outcome);
    }

    /// @notice Settle an event duel once its result is posted. Anyone can call.
    function settle(uint256 duelId) external nonReentrant {
        Packed storage d = _duels[duelId];
        if (d.status != Status.Live) revert BadStatus();
        if (d.feed != address(0)) revert WrongDuelType();
        uint8 r = resultOf[d.eventId];
        if (r == 0) revert NoResult();
        _resolve(duelId, d, r);
    }

    /// @notice Settle a price duel. `roundId` must be the first round with updatedAt >= deadline,
    /// proven by round roundId-1 having updatedAt < deadline. Anyone can call.
    /// If roundId is the first round of a new Chainlink phase this cannot be proven; refundStale covers it.
    function settlePrice(uint256 duelId, uint80 roundId) external nonReentrant {
        Packed storage d = _duels[duelId];
        if (d.status != Status.Live) revert BadStatus();
        address feedAddr = d.feed;
        if (feedAddr == address(0)) revert WrongDuelType();
        uint256 deadline = d.eventStart;
        if (block.timestamp < deadline) revert TooEarly();
        // safe cast: intentional: the low 64 bits of a Chainlink proxy roundId are the aggregator's round number
        // forge-lint: disable-next-line(unsafe-typecast)
        if (uint64(roundId) <= 1) revert WrongRound(); // no provable previous round in this phase

        IAggregatorV3 feed = IAggregatorV3(feedAddr);
        (, int256 answer,, uint256 updatedAt,) = feed.getRoundData(roundId);
        (,,, uint256 prevUpdatedAt,) = feed.getRoundData(roundId - 1);
        if (updatedAt < deadline || prevUpdatedAt >= deadline || prevUpdatedAt == 0) revert WrongRound();
        if (answer <= 0) revert WrongRound();

        uint8 r = answer >= int256(d.threshold) ? PRICE_ABOVE : PRICE_BELOW;
        emit PriceResolved(duelId, roundId, answer, r);
        _resolve(duelId, d, r);
    }

    /// @notice Refund both players if no result arrived within STALE_AFTER of the event start.
    function refundStale(uint256 duelId) external nonReentrant {
        Packed storage d = _duels[duelId];
        if (d.status != Status.Live) revert BadStatus();
        if (d.feed == address(0) && resultOf[d.eventId] != 0) revert NotAllowed(); // result exists: settle
        if (block.timestamp < uint256(d.eventStart) + STALE_AFTER) revert TooEarly();
        _refund(duelId, d);
    }

    function _resolve(uint256 duelId, Packed storage d, uint8 r) internal {
        if (r == d.pick1) _pay(duelId, d, false);
        else if (r == d.pick2) _pay(duelId, d, true);
        else _refund(duelId, d);
    }

    function _pay(uint256 duelId, Packed storage d, bool p2Wins) internal {
        (address winner, address loser) = p2Wins ? (d.p2, d.p1) : (d.p1, d.p2);
        d.status = Status.Paid;
        if (p2Wins) d.p2Won = true;
        Record storage w = _records[winner];
        Record storage l = _records[loser];
        w.wins++;
        w.played++;
        l.losses++;
        l.played++;
        address token = d.token;
        uint256 amount = uint256(d.stake) * 2;
        _send(winner, token, amount);
        emit DuelPaid(duelId, winner, token, amount);
    }

    function _refund(uint256 duelId, Packed storage d) internal {
        d.status = Status.Refunded;
        (address p1, address p2, address token, uint256 stake) = (d.p1, d.p2, d.token, d.stake);
        _records[p1].played++;
        _records[p2].played++;
        _send(p1, token, stake);
        _send(p2, token, stake);
        emit DuelRefunded(duelId);
    }

    // ------------------------------------------------------------------ funds

    function withdraw(address token) external nonReentrant {
        uint256 amt = claimable[msg.sender][token];
        if (amt == 0) revert NothingToWithdraw();
        claimable[msg.sender][token] = 0;
        if (token == address(0)) {
            (bool ok,) = msg.sender.call{value: amt}("");
            require(ok, "BNB send failed");
        } else {
            IERC20(token).safeTransfer(msg.sender, amt);
        }
        emit Withdrawn(msg.sender, token, amt);
    }

    function _collect(address token, uint256 stake) internal {
        if (token == address(0)) {
            if (msg.value != stake) revert BadStake();
        } else {
            if (msg.value != 0) revert BadStake();
            IERC20(token).safeTransferFrom(msg.sender, address(this), stake);
        }
    }

    /// @dev Push a payment; if it fails (rejecting contract, token blacklist), credit it as claimable
    /// so nobody can block a settlement.
    function _send(address to, address token, uint256 amount) internal {
        bool ok;
        if (token == address(0)) {
            // capped gas: enough for smart-contract wallets, not enough to grief a batch settle
            (ok,) = to.call{value: amount, gas: 100_000}("");
        } else {
            bytes memory ret;
            (ok, ret) = token.call(abi.encodeCall(IERC20.transfer, (to, amount)));
            ok = ok && (ret.length == 0 ? token.code.length > 0 : abi.decode(ret, (bool)));
        }
        if (!ok) {
            claimable[to][token] += amount;
            emit PayoutDeferred(to, token, amount);
        }
    }

    // ------------------------------------------------------------------ views

    /// @notice Smallest allowed stake per player for `token`: $1.
    function minStake(address token) public view returns (uint256) {
        if (token == USDT) return usdtOneDollar;
        if (token == USDC) return usdcOneDollar;
        if (token != address(0)) revert BadToken();
        (, int256 price,, uint256 updatedAt,) = bnbUsdFeed.latestRoundData();
        if (price <= 0 || block.timestamp > updatedAt + MAX_PRICE_AGE) revert StalePrice();
        // stake[wei] * price[8 dec] / 1e18 >= 1e8   =>  stake >= 1e26 / price  (rounded up)
        // safe cast: price > 0 is checked just above, so the int256 -> uint256 cast is exact
        // forge-lint: disable-next-line(unsafe-typecast)
        return (MIN_STAKE_USD * 1e18 + uint256(price) - 1) / uint256(price);
    }

    function getDuel(uint256 duelId) external view returns (Duel memory v) {
        Packed storage d = _duels[duelId];
        v.p1 = d.p1;
        v.p2 = d.p2;
        v.opponent = d.opponent;
        v.token = d.token;
        v.stake = d.stake;
        v.eventId = d.eventId;
        v.pick1 = d.pick1;
        v.pick2 = d.pick2;
        v.acceptDeadline = d.acceptDeadline;
        v.eventStart = d.eventStart;
        v.status = d.status;
        v.feed = d.feed;
        v.threshold = d.threshold;
        if (d.status == Status.Paid) v.winner = d.p2Won ? d.p2 : d.p1;
    }

    function recordOf(address player) external view returns (uint64 wins, uint64 losses, uint64 played) {
        Record memory r = _records[player];
        return (r.wins, r.losses, r.played);
    }

    function hasAgentId(address player) external view returns (bool) {
        return agentId.balanceOf(player) > 0;
    }
}

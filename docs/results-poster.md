# Results Poster disclosure

Show this on the site (duel page footer and an "How results work" page) and have the skill read it when asked.

---

**How results work**

- **Price duels (BTC, ETH, BNB)** are settled directly from Chainlink price feeds on BNB Chain. Nobody on our team can
  influence them: the contract checks that the price used is the first Chainlink update at or after the deadline.
- **Sports duels** are settled from a result posted by our Results Poster, a bot with its own fixed address
  (`RESULTS_POSTER_ADDRESS`). It only posts when two independent data providers both report the match as finished and
  agree on the result. If they disagree, nothing is posted and the team reviews it.

**What the Results Poster can do:** post one result per event, once. A posted result can never be changed.

**What it cannot do:** move anyone's money, change players, picks or stakes, cancel duels, or touch price duels.
It is set when the contract is deployed and can never be replaced. The contract has no owner, no admin, no pause,
no upgrade and no fee.

**If no result arrives:** 48 hours after the event start, anyone can trigger a full refund to both players.

**Draws:** if the result matches neither pick (for example a draw), both players get their stake back.

18+ only. Not available where prohibited. You can lose your entire stake.

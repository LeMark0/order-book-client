# Why the sell orders disappeared

One update changed the quantity on a single buy order. On screen, that bid showed up in green and every sell order had disappeared. I wanted to find out how a change on one side of the book could affect the other.

## Reproducing the bug

I started with four bids and four asks. I skipped update 102 and let the next two through. When update 103 arrived, the app spotted the gap and cleared the book. Update 104 contained just one bid. The app drew that row and left the rest of the book empty.

| Before the gap | After update 104 |
| --- | --- |
| ![Four bids and four asks](01-healthy.png) | ![One green bid and an empty sell column](02-before.png) |

## What I changed

An empty sell column looks like there are no sellers. Once the app misses an update, it has no way to tell how many sell orders are still there. I made it hide the prices and show **Synchronizing order book…** above the columns while it catches up.

The app requests a fresh copy of the book and saves updates as they arrive. Once it can apply them in order without a gap, it shows both sides again.

| Waiting for fresh data | Back in sync |
| --- | --- |
| ![Sync message above the empty rows](03-recovering.png) | ![Four bids and three asks after recovery](04-recovered.png) |

I ran the same sequence again. Only one ask had actually gone, the one at 60,001.00. The other three were back on screen, and the bid at 60,000.00 showed its updated quantity of 0.75. The panel recovered without a page refresh.

Screenshots are from local builds using the same set of sample BTC/USDT updates.

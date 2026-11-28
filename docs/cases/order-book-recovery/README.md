# When a missing update made the sell side disappear

A BTC/USDT order book lost one message. The next price update still arrived, and the screen showed a green bid at 60,000.00 with an empty sell side. A reader could reasonably infer that the market had changed. The client had actually lost track of it.

These screenshots show the order-book panel from two local builds of the app. Both received the same controlled feed. Prices and quantities are fixtures.

## What the reader saw

| Before the gap | Original behaviour after the gap |
| --- | --- |
| ![Four bids and four asks before the interruption](01-healthy.png) | ![A single green bid remains beside an empty ask column](02-before.png) |

The first frame has four bids and four asks. Update 102 is deliberately withheld. When 103 arrives, the old client detects the gap and clears both columns. Update 104 changes the quantity at a single price. The client paints that bid with its usual green styling, even though it can no longer account for the other rows. Watching the numbers move would give a reviewer little reason to suspect a feed problem.

## The interaction decision

A price row makes two claims at once: this level exists, and it belongs alongside the other levels on screen. A single fresh message supports only the first claim. Greying out the panel alone would leave an ambiguity the interface already has on a quiet feed. I chose to hide the unverified levels and explain the interruption in the space where the reader is looking.

| While the snapshot is pending | After reconciliation |
| --- | --- |
| ![Both columns show placeholders under the status Synchronizing order book](03-recovering.png) | ![Four bids and three asks return, with 0.75 at the best bid and 60,002.00 at the best ask](04-recovered.png) |

The recovery message stays visible while updates accumulate. The fresh snapshot in this replay includes a real removal: the ask at 60,001.00 has gone. Replaying update 104 sets the best bid quantity to 0.75. The reader sees those two changes together with the untouched levels. No refresh or pair switch is needed.

## What makes the display trustworthy again

The client opens the depth stream and buffers events while fetching a snapshot. It skips updates the snapshot already covers, then applies the remaining events in sequence. Any gap keeps the panel in recovery until a newer snapshot bridges it. Disconnecting or switching pairs invalidates the pending request so a late response cannot repaint the wrong book.

The trade-off is a brief interval without prices. Its end is tied to a verifiable condition: every displayed level belongs to a book the client can reconstruct through the latest processed update.

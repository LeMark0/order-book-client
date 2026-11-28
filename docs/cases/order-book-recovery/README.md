# Fixing a live order book that looked healthy after losing data

The BTC/USDT order book shows buy and sell orders side by side. Colour and volume bars make it easy to scan. I wanted to preserve that clarity when the data feed was interrupted. In the existing app, one missed update could leave a single green bid beside an empty sell column. To someone reading the screen, it looked as though all the sellers had withdrawn their orders.

## How I isolated the problem

I replayed a small book with four bids and four asks, deliberately skipped update 102, and watched the next two messages arrive. The app detected the gap at 103 and cleared its local book. Update 104 changed the quantity of one bid. That one change was enough to make a green row appear again.

| Before the interruption | Original app after update 104 |
| --- | --- |
| ![Four bids and four asks](01-healthy.png) | ![One green bid at 60,000.00 and an empty sell column](02-before.png) |

The clue was the empty sell column. Update 104 only touched a buy order. It said nothing about the sellers, yet every sell order had disappeared from view.

## How I designed recovery

I treated the gap as a distinct state in the interface. As soon as the app loses the sequence, it hides the price rows and displays **Synchronizing order book…** above the two columns. I kept the headings and row layout in place so the reader can keep their eye on the same part of the screen.

Behind that message, the app buffers incoming updates and fetches a fresh snapshot. It applies the updates in sequence and reveals both sides together once it can account for every change. If another gap remains, the recovery message stays in place.

| While the snapshot is pending | Same feed after recovery |
| --- | --- |
| ![The synchronization message above placeholders for bids and asks](03-recovering.png) | ![Four bids and three asks, with a best bid quantity of 0.75](04-recovered.png) |

## What changed for the reader

In the final frame, the best bid at 60,000.00 has a quantity of **0.75**. On the sell side, only the ask at 60,001.00 has disappeared. The other three are visible, including the new best ask at 60,002.00. The panel recovered on its own, and the reader could see when the figures were ready to use again.

The four screenshots come from two local builds of the application replaying the same controlled BTC/USDT fixture.

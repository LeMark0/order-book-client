import { useEffect, useState } from 'react'
import { fetchDepthSnapshot } from '@/api/rest'
import { DepthUpdateMessage, EventTypes, OrderEntry } from '@/api/types'
import { createWSConnection } from '@/api/ws'

type Book = {
  symbol: string
  bids: Record<string, string>
  asks: Record<string, string>
  lastUpdateId: number
  lastEventTime: number
}

function updateLevels(levels: Record<string, string>, changes: OrderEntry[]) {
  const next = { ...levels }
  for (const [price, quantity] of changes) {
    if (Number(quantity) === 0) delete next[price]
    else next[price] = quantity
  }
  return next
}

function applyDepth(book: Book, event: DepthUpdateMessage): Book | null {
  if (event.u <= book.lastUpdateId) return book
  if (event.U > book.lastUpdateId + 1) return null

  return {
    symbol: book.symbol,
    bids: updateLevels(book.bids, event.b),
    asks: updateLevels(book.asks, event.a),
    lastUpdateId: event.u,
    lastEventTime: event.E,
  }
}

export function useWatchOrderBookData(symbol: string | undefined) {
  const [published, publish] = useState<Book | null>(null)
  const [now, setNow] = useState(Date.now)

  useEffect(() => {
    publish(null)
    if (!symbol) return

    const pair = symbol
    const socket = createWSConnection(pair.toLowerCase() + '@depth')
    let book: Book | null = null
    let pending: DepthUpdateMessage[] = []
    let request: AbortController | undefined
    let retry: ReturnType<typeof setTimeout> | undefined
    let delay = 1000

    function scheduleRetry() {
      retry = setTimeout(synchronize, delay)
      delay = Math.min(delay * 2, 30000)
    }

    async function synchronize() {
      const controller = new AbortController()
      request = controller
      try {
        const snapshot = await fetchDepthSnapshot(pair, undefined, controller.signal)
        if (controller.signal.aborted) return
        let next: Book = {
          symbol: pair,
          bids: Object.fromEntries(snapshot.bids),
          asks: Object.fromEntries(snapshot.asks),
          lastUpdateId: snapshot.lastUpdateId,
          lastEventTime: Date.now(),
        }
        for (const event of pending) {
          const updated = applyDepth(next, event)
          if (!updated) {
            scheduleRetry()
            return
          }
          next = updated
        }
        pending = []
        delay = 1000
        book = next
        publish(book)
      } catch {
        if (!controller.signal.aborted) scheduleRetry()
      }
    }

    function onMessage(message: MessageEvent) {
      const event: DepthUpdateMessage = JSON.parse(message.data)
      if (event.e !== EventTypes.DepthUpdate || event.s !== pair.toUpperCase()) return
      if (book) {
        book = applyDepth(book, event)
        publish(book)
        if (book) return
        pending = [event]
        void synchronize()
      } else {
        // A newer snapshot must bridge the retained suffix if recovery takes a long time.
        if (pending.length >= 1000) pending = []
        pending.push(event)
      }
    }

    function reset() {
      request?.abort()
      clearTimeout(retry)
      delay = 1000
      pending = []
      book = null
      publish(null)
    }

    const onOpen = () => {
      void synchronize()
    }
    socket.addEventListener('message', onMessage)
    socket.addEventListener('open', onOpen)
    socket.addEventListener('close', reset)
    return () => {
      socket.removeEventListener('message', onMessage)
      socket.removeEventListener('open', onOpen)
      socket.removeEventListener('close', reset)
      reset()
      socket.close()
    }
  }, [symbol])

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  const data = published?.symbol === symbol ? published : null
  return { data, isIdle: !!data && now - data.lastEventTime > 3000, isLoading: !data }
}

import { act, renderHook } from '@testing-library/react'
import { DepthSnapshot, OrderEntry } from '@/api/types'
import { useWatchOrderBookData } from './useWatchOrderBookData'

class MockSocket extends EventTarget {
  close = jest.fn()
  emitDepth(U: number, u: number, bids: OrderEntry[], asks: OrderEntry[] = []) {
    const event = {
      e: 'depthUpdate',
      s: 'BTCUSDT',
      E: Date.now(),
      U,
      u,
      b: bids,
      a: asks,
    }
    act(() =>
      this.dispatchEvent(new MessageEvent('message', { data: JSON.stringify(event) })),
    )
  }
}
let socket: MockSocket
const mockConnect = jest.fn(() => (socket = new MockSocket()))
const mockFetch = jest.fn<Promise<DepthSnapshot>, unknown[]>()
jest.mock('@/api/ws', () => ({ createWSConnection: () => mockConnect() }))
jest.mock('@/api/rest', () => ({
  fetchDepthSnapshot: (...args: unknown[]) => mockFetch(...args),
}))

function deferSnapshot() {
  let finish!: (snapshot: DepthSnapshot) => void
  mockFetch.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve
      }),
  )
  return (id: number) =>
    act(async () => {
      finish({ lastUpdateId: id, bids: [['99', '5']], asks: [['105', '1']] })
    })
}

beforeEach(() => {
  jest.clearAllMocks()
  jest.useFakeTimers()
})
afterEach(() => jest.useRealTimers())

test('buffers updates, hides a broken sequence, and restores both sides from a fresh snapshot', async () => {
  const first = deferSnapshot()
  const outdated = deferSnapshot()
  const fresh = deferSnapshot()
  const { result } = renderHook(() => useWatchOrderBookData('BTCUSDT'))
  act(() => socket.dispatchEvent(new Event('open')))
  socket.emitDepth(9, 10, [['99', '8']])
  socket.emitDepth(10, 11, [['100', '7']])
  await first(10)
  expect(result.current.data?.bids).toEqual({ '99': '5', '100': '7' })
  socket.emitDepth(11, 11, [['100', '9']])
  expect(result.current.data?.bids['100']).toBe('7')
  socket.emitDepth(13, 13, [['100', '2']])
  socket.emitDepth(14, 14, [['99', '0']])
  expect(result.current.data).toBeNull()
  await outdated(11)
  expect(result.current.data).toBeNull()
  act(() => jest.advanceTimersByTime(1000))
  await fresh(12)
  expect(result.current.data).toMatchObject({
    lastUpdateId: 14,
    bids: { '100': '2' },
    asks: { '105': '1' },
  })
})

test('discards responses from a disconnected socket and a previous pair', async () => {
  const oldConnection = deferSnapshot()
  const oldPair = deferSnapshot()
  const current = deferSnapshot()
  const { result, rerender } = renderHook(({ pair }) => useWatchOrderBookData(pair), {
    initialProps: { pair: 'BTCUSDT' },
  })
  act(() => socket.dispatchEvent(new Event('open')))
  act(() => socket.dispatchEvent(new Event('close')))
  act(() => socket.dispatchEvent(new Event('open')))
  await oldConnection(100)
  expect(result.current.data).toBeNull()
  rerender({ pair: 'ETHUSDT' })
  act(() => socket.dispatchEvent(new Event('open')))
  await current(20)
  await oldPair(90)
  expect(result.current.data).toMatchObject({ symbol: 'ETHUSDT', lastUpdateId: 20 })
})

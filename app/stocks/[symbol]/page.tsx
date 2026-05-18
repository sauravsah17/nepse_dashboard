'use client'

import { useParams } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'

const TIMEFRAMES = ['1D', '1W', '1M', '3M', '1Y', 'ALL'] as const
type Timeframe = typeof TIMEFRAMES[number]

// Map timeframe label to a query param your backend understands
const TIMEFRAME_PARAM: Record<Timeframe, string> = {
  '1D': '1d',
  '1W': '1w',
  '1M': '1m',
  '3M': '3m',
  '1Y': '1y',
  'ALL': 'all',
}

export default function StockPage() {
  const params = useParams()
  const symbol = (params.symbol as string).toUpperCase()

  const [activeTimeframe, setActiveTimeframe] = useState<Timeframe>('1M')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const mainRef = useRef<HTMLDivElement>(null)
  const volumeRef = useRef<HTMLDivElement>(null)
  const macdRef = useRef<HTMLDivElement>(null)
  const rsiRef = useRef<HTMLDivElement>(null)

  // Keep a ref to the cleanup fn so we can tear down on timeframe change
  const cleanupRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    // Tear down any existing charts before re-initialising
    cleanupRef.current?.()
    cleanupRef.current = null

    if (
      !mainRef.current ||
      !volumeRef.current ||
      !macdRef.current ||
      !rsiRef.current
    )
      return

    let destroyed = false
    const charts: any[] = []

    const init = async () => {
      setLoading(true)
      setError(null)

      try {
        // --- Fetch data --------------------------------------------------
        const res = await fetch(
          `http://localhost:8080/api/stocks/${symbol}/history?timeframe=${TIMEFRAME_PARAM[activeTimeframe]}`
        )
        if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`)
        const json = await res.json()

        if (destroyed) return // component unmounted while fetching

        const raw: any[] = Array.isArray(json) ? json : json.data ?? []

        // --- Normalise candles ------------------------------------------
        const candles = raw
          .map((d: any) => ({
            time: d.date ?? d.time ?? d.businessDate ?? d.tradedDate,
            open: Number(d.open ?? d.o ?? d.openPrice ?? 0),
            high: Number(d.high ?? d.h ?? d.highPrice ?? 0),
            low: Number(d.low ?? d.l ?? d.lowPrice ?? 0),
            close: Number(d.close ?? d.c ?? d.closePrice ?? d.ltp ?? 0),
            volume: Number(d.volume ?? d.v ?? d.totalVolume ?? d.qty ?? 0),
          }))
          .filter(
            (d) =>
              d.time &&
              d.open > 0 &&
              d.high > 0 &&
              d.low > 0 &&
              d.close > 0
          )
          .sort((a, b) => (a.time > b.time ? 1 : -1))

        if (candles.length === 0) throw new Error('No valid candle data returned.')

        // --- Create charts -----------------------------------------------
        const { createChart, CandlestickSeries, HistogramSeries, LineSeries } =
          await import('lightweight-charts')

        if (destroyed) return

        const width = mainRef.current!.clientWidth

        const sharedOptions = {
          width,
          layout: { background: { color: '#111' }, textColor: '#aaa' },
          grid: {
            vertLines: { color: '#1a1a1a' },
            horzLines: { color: '#1a1a1a' },
          },
          timeScale: {
            borderColor: '#333',
            timeVisible: true,
            rightOffset: 5,
          },
          rightPriceScale: { borderColor: '#333' },
          crosshair: { mode: 1 },
        }

        const mainChart = createChart(mainRef.current!, {
          ...sharedOptions,
          height: 320,
        })
        const candleSeries = mainChart.addSeries(CandlestickSeries, {
          upColor: '#22c55e',
          downColor: '#ef4444',
          borderUpColor: '#22c55e',
          borderDownColor: '#ef4444',
          wickUpColor: '#22c55e',
          wickDownColor: '#ef4444',
        })

        const volumeChart = createChart(volumeRef.current!, {
          ...sharedOptions,
          height: 100,
        })
        const volumeSeries = volumeChart.addSeries(HistogramSeries, {
          priceFormat: { type: 'volume' },
          priceScaleId: '',
        })
        volumeChart.priceScale('').applyOptions({
          scaleMargins: { top: 0.1, bottom: 0 },
        })

        const macdChart = createChart(macdRef.current!, {
          ...sharedOptions,
          height: 100,
        })
        const macdLine = macdChart.addSeries(LineSeries, {
          color: '#3b82f6',
          lineWidth: 1,
        })
        const signalLine = macdChart.addSeries(LineSeries, {
          color: '#f97316',
          lineWidth: 1,
        })
        const macdHist = macdChart.addSeries(HistogramSeries, {})

        const rsiChart = createChart(rsiRef.current!, {
          ...sharedOptions,
          height: 100,
        })
        const rsiLine = rsiChart.addSeries(LineSeries, {
          color: '#a855f7',
          lineWidth: 1,
        })

        charts.push(mainChart, volumeChart, macdChart, rsiChart)

        // Sync time-scales across all panes
        charts.forEach((source) => {
          source
            .timeScale()
            .subscribeVisibleLogicalRangeChange((range: any) => {
              if (!range) return
              charts.forEach((target) => {
                if (target !== source)
                  target.timeScale().setVisibleLogicalRange(range)
              })
            })
        })

        // --- Set candle data --------------------------------------------
        candleSeries.setData(
          candles.map(({ time, open, high, low, close }) => ({
            time,
            open,
            high,
            low,
            close,
          }))
        )

        // --- Volume (uses pre-normalised volume field) -------------------
        volumeSeries.setData(
          candles.map((d) => ({
            time: d.time,
            value: d.volume,
            color: d.close >= d.open ? '#22c55e88' : '#ef444488',
          }))
        )

        // --- Indicators --------------------------------------------------
        const closes = candles.map((d) => d.close)

        /** Exponential Moving Average */
        const ema = (data: number[], period: number): number[] => {
          const k = 2 / (period + 1)
          const result: number[] = []
          for (let i = 0; i < data.length; i++) {
            if (i === 0) {
              result.push(data[0])
            } else {
              result.push(data[i] * k + result[i - 1] * (1 - k))
            }
          }
          return result
        }

        // MACD — needs at least 26 + 9 = 35 data points
        if (closes.length > 35) {
          const ema12 = ema(closes, 12)
          const ema26 = ema(closes, 26)
          // macdValues has the same length as closes
          const macdValues = closes.map((_, i) => ema12[i] - ema26[i])

          // Signal line is EMA-9 of macdValues starting from index 26
          const macdFrom26 = macdValues.slice(26)
          const signal = ema(macdFrom26, 9)

          macdLine.setData(
            candles.slice(26).map((d, i) => ({
              time: d.time,
              value: macdValues[i + 26],
            }))
          )

          // Signal and histogram start at index 26 + 8 = 34 (EMA-9 needs 9 points)
          signalLine.setData(
            candles.slice(26 + 8).map((d, i) => ({
              time: d.time,
              value: signal[i + 8],
            }))
          )

          macdHist.setData(
            candles.slice(26 + 8).map((d, i) => {
              const macdVal = macdValues[i + 26 + 8]
              const signalVal = signal[i + 8]
              const diff = macdVal - signalVal
              return {
                time: d.time,
                value: diff,
                color: diff >= 0 ? '#22c55e88' : '#ef444488',
              }
            })
          )
        }

        // RSI(14) — fixed: compare consecutive closes, not within a slice
        if (closes.length > 14) {
          const rsiData: { time: any; value: number }[] = []
          for (let i = 14; i < closes.length; i++) {
            let gains = 0
            let losses = 0
            for (let j = i - 13; j <= i; j++) {
              const diff = closes[j] - closes[j - 1]
              if (diff > 0) gains += diff
              else losses -= diff // losses are positive
            }
            const avgGain = gains / 14
            const avgLoss = losses / 14
            const rs = avgLoss === 0 ? Infinity : avgGain / avgLoss
            rsiData.push({
              time: candles[i].time,
              value: avgLoss === 0 ? 100 : 100 - 100 / (1 + rs),
            })
          }
          rsiLine.setData(rsiData)
        }

        charts.forEach((c) => c.timeScale().fitContent())

        // --- Resize handler ---------------------------------------------
        const onResize = () => {
          const w = mainRef.current?.clientWidth ?? width
          charts.forEach((c) => c.applyOptions({ width: w }))
        }
        window.addEventListener('resize', onResize)

        cleanupRef.current = () => {
          window.removeEventListener('resize', onResize)
          charts.forEach((c) => c.remove())
        }

        setLoading(false)
      } catch (err: any) {
        if (!destroyed) {
          setError(err.message ?? 'Failed to load chart data.')
          setLoading(false)
        }
      }
    }

    init()

    return () => {
      destroyed = true
      cleanupRef.current?.()
      cleanupRef.current = null
    }
  }, [symbol, activeTimeframe])

  const paneLabel = (label: string) => (
    <div
      style={{
        padding: '4px 12px',
        fontSize: '11px',
        color: '#555',
        background: '#111',
        borderTop: '1px solid #1a1a1a',
      }}
    >
      {label}
    </div>
  )

  return (
    <div style={{ background: '#0a0a0a', minHeight: '100vh', color: 'white' }}>
      {/* Header */}
      <div
        style={{
          background: '#111',
          padding: '12px 20px',
          display: 'flex',
          alignItems: 'center',
          gap: '16px',
          borderBottom: '1px solid #222',
        }}
      >
        <Link
          href="/"
          style={{ color: '#C1440E', textDecoration: 'none', fontSize: '14px' }}
        >
          ← Back
        </Link>
        <span style={{ fontSize: '20px', fontWeight: 'bold' }}>{symbol}</span>
        <span style={{ color: '#555', fontSize: '14px' }}>NEPSE</span>

        <div style={{ marginLeft: 'auto', display: 'flex', gap: '4px' }}>
          {TIMEFRAMES.map((tf) => (
            <button
              key={tf}
              onClick={() => setActiveTimeframe(tf)}
              style={{
                padding: '4px 10px',
                fontSize: '12px',
                borderRadius: '4px',
                border: 'none',
                cursor: 'pointer',
                background: activeTimeframe === tf ? '#C1440E' : '#222',
                color: activeTimeframe === tf ? 'white' : '#888',
              }}
            >
              {tf}
            </button>
          ))}
        </div>
      </div>

      {/* Chart area */}
      <div style={{ padding: '16px' }}>
        {/* Loading overlay */}
        {loading && (
          <div
            style={{
              textAlign: 'center',
              padding: '60px 0',
              color: '#555',
              fontSize: '14px',
            }}
          >
            Loading chart data…
          </div>
        )}

        {/* Error message */}
        {!loading && error && (
          <div
            style={{
              textAlign: 'center',
              padding: '60px 0',
              color: '#ef4444',
              fontSize: '14px',
            }}
          >
            {error}
          </div>
        )}

        {/* Charts — always mounted so refs are available; hidden while loading */}
        <div
          style={{
            borderRadius: '12px',
            overflow: 'hidden',
            border: '1px solid #222',
            display: loading || error ? 'none' : 'block',
          }}
        >
          <div ref={mainRef} />
          {paneLabel('Volume')}
          <div ref={volumeRef} />
          {paneLabel('MACD (12, 26, 9)')}
          <div ref={macdRef} />
          {paneLabel('RSI (14)')}
          <div ref={rsiRef} />
        </div>
      </div>
    </div>
  )
}
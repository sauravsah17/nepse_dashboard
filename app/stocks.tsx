export type Stock = {
  symbol: string
  name: string
  ltp: number
  change: number
  changePercent: number
  sector: string
  volume: number
  high: number
  low: number
}

export async function fetchStocks(): Promise<Stock[]> {
  const res = await fetch('http://localhost:8080/api/stocks', { cache: 'no-store' })
  const json = await res.json()
  const raw = json.data ?? json

  return raw.map((d: any) => ({
    symbol: d.symbol ?? d.scrip ?? d.ticker,
    name: d.name ?? d.companyName ?? d.symbol,
    ltp: d.ltp ?? d.lastTradedPrice ?? d.close,
    change: d.change ?? d.pointChange ?? 0,
    changePercent: d.changePercent ?? d.percentageChange ?? d.perChange ?? 0,
    sector: d.sector ?? d.sectorName ?? '',
    volume: d.volume ?? d.totalVolume ?? d.qty ?? 0,
    high: d.high ?? d.highPrice ?? 0,
    low: d.low ?? d.lowPrice ?? 0,
  }))
}
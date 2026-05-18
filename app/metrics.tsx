import { fetchStocks } from './stocks'

export default async function Metrics() {
  const stocks = await fetchStocks()

  const totalTurnover = stocks.reduce((sum, s) => sum + s.volume, 0)
  const totalTrades = stocks.reduce((sum, s) => sum + s.volume, 0)
  const gainers = stocks.filter(s => s.change > 0).length
  const losers = stocks.filter(s => s.change < 0).length

  const data = [
    { label: 'Total Stocks', value: stocks.length.toString(), change: 'listed today', up: null },
    { label: 'Gainers', value: gainers.toString(), change: 'stocks up today', up: true },
    { label: 'Losers', value: losers.toString(), change: 'stocks down today', up: false },
    { label: 'Total Volume', value: totalTurnover.toLocaleString(), change: 'shares traded', up: null },
  ]

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1px', background: '#222', borderBottom: '1px solid #222' }}>
      {data.map((item) => (
        <div key={item.label} style={{ background: '#111', padding: '20px 24px' }}>
          <div style={{ fontSize: '11px', color: '#666', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: '8px' }}>
            {item.label}
          </div>
          <div style={{ fontSize: '26px', fontWeight: '700', color: 'white', letterSpacing: '-0.5px' }}>
            {item.value}
          </div>
          <div style={{ fontSize: '12px', marginTop: '6px', color: item.up === true ? '#22c55e' : item.up === false ? '#ef4444' : '#555' }}>
            {item.change}
          </div>
        </div>
      ))}
    </div>
  )
}
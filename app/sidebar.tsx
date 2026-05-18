import Link from 'next/link'
import { fetchStocks } from './stocks'

export default async function Sidebar() {
  const stocks = await fetchStocks()

  const gainers = [...stocks].sort((a, b) => b.changePercent - a.changePercent).slice(0, 5)
  const losers = [...stocks].sort((a, b) => a.changePercent - b.changePercent).slice(0, 5)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>

      <div style={{ background: '#111', borderRadius: '12px', padding: '16px' }}>
        <div style={{ color: '#888', fontSize: '11px', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: '12px' }}>Top Gainers</div>
        {gainers.map((s) => (
          <div key={s.symbol} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #1a1a1a' }}>
            <div>
              <div style={{ color: 'white', fontWeight: '600', fontSize: '13px' }}>{s.symbol}</div>
              <div style={{ color: '#555', fontSize: '11px' }}>{s.sector}</div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ color: 'white', fontSize: '13px' }}>₨{s.ltp}</div>
              <div style={{ color: '#22c55e', fontSize: '12px' }}>+{s.changePercent}%</div>
            </div>
          </div>
        ))}
      </div>

      <div style={{ background: '#111', borderRadius: '12px', padding: '16px' }}>
        <div style={{ color: '#888', fontSize: '11px', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: '12px' }}>Top Losers</div>
        {losers.map((s) => (
          <div key={s.symbol} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #1a1a1a' }}>
            <div>
              <div style={{ color: 'white', fontWeight: '600', fontSize: '13px' }}>{s.symbol}</div>
              <div style={{ color: '#555', fontSize: '11px' }}>{s.sector}</div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ color: 'white', fontSize: '13px' }}>₨{s.ltp}</div>
              <div style={{ color: '#ef4444', fontSize: '12px' }}>{s.changePercent}%</div>
            </div>
          </div>
        ))}
      </div>

    </div>
  )
}
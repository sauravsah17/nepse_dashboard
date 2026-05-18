import Link from 'next/link'

const navItems = [
  { label: 'Market Overview', href: '/' },
  { label: 'Live Trading', href: '#' },
  { label: 'Stock Heat Map', href: '#' },
  { label: "Today's Share Price", href: '#' },
  { label: 'Floorsheet', href: '#' },
  { label: 'AGM / SGM', href: '#' },
  { label: 'Proposed Dividend', href: '#' },
  { label: 'Sectorwise Share Price', href: '#' },
  { label: 'Indices / Sub-Indices', href: '#' },
  { label: 'Datewise Indices', href: '#' },
  { label: 'Top Brokers', href: '#' },
  { label: 'NEPSE Candlestick Chart', href: '/stocks/NEPSE' },
  { label: 'Index History Data', href: '#' },
]

export default function Navbar() {
  return (
    <nav style={{ background: '#C1440E', display: 'flex', overflowX: 'auto', whiteSpace: 'nowrap' }}>
      <div style={{ color: 'white', padding: '12px 16px', fontWeight: 'bold', borderRight: '1px solid rgba(255,255,255,0.3)' }}>
        NEPSE
      </div>
      {navItems.map((item) => (
        <Link key={item.label} href={item.href} style={{
          color: 'white',
          textDecoration: 'none',
          padding: '12px 14px',
          fontSize: '13px',
          display: 'inline-block',
          opacity: item.href === '#' ? 0.7 : 1,
        }}>
          {item.label}
        </Link>
      ))}
    </nav>
  )
}
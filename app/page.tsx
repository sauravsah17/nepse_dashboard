import Navbar from './navbar'
import Metrics from './metrics'
import Chart from './chart'
import Sidebar from './sidebar'

export default function Home() {
  return (
    <div style={{ background: '#0a0a0a', minHeight: '100vh' }}>
      <Navbar />
      <Metrics />
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 280px', gap: '0', padding: '16px', gap: '16px' }}>
        <Chart />
        <Sidebar />
      </div>
    </div>
  )
}

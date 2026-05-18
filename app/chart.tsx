'use client'

import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'

const data = [
  { day: 'Jan', price: 2650 },
  { day: 'Feb', price: 2700 },
  { day: 'Mar', price: 2680 },
  { day: 'Apr', price: 2750 },
  { day: 'May', price: 2800 },
  { day: 'Jun', price: 2780 },
  { day: 'Jul', price: 2820 },
  { day: 'Aug', price: 2847 },
]

export default function Chart() {
  return (
    <div style={{ background: '#111', margin: '16px', borderRadius: '12px', padding: '20px' }}>
      <div style={{ color: 'white', fontWeight: '600', marginBottom: '16px' }}>NEPSE Index Chart</div>
      <ResponsiveContainer width="100%" height={300}>
        <LineChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="#222" />
          <XAxis dataKey="day" stroke="#555" />
          <YAxis stroke="#555" domain={[2600, 2900]} />
          <Tooltip contentStyle={{ background: '#1a1a1a', border: '1px solid #333', color: 'white' }} />
          <Line type="monotone" dataKey="price" stroke="#C1440E" strokeWidth={2} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

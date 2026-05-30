import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line
} from 'recharts'
import { format, subDays, startOfDay, eachDayOfInterval } from 'date-fns'

const C_DETECTED = '#10b981'
const C_UNDETECTED = '#64748b'
const C_PENDING = '#f59e0b'
const C_ERROR = '#f43f5e'

function ChartShell({ title, subtitle, children }) {
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white/80 p-4 shadow-sm dark:border-slate-700/80 dark:bg-slate-900/70">
      <h3 className="font-['Outfit',sans-serif] text-sm font-bold text-slate-900 dark:text-slate-100">
        {title}
      </h3>
      <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
      <div className="h-64 w-full">{children}</div>
    </div>
  )
}

export default function Charts({ weekLogs }) {
  const dataHourly = (() => {
    const h = Array.from({ length: 24 }, (_, i) => ({ hour: i, count: 0 }))
    const t0 = startOfDay(new Date())
    for (const row of weekLogs) {
      const t = row.at
      if (!t) continue
      if (t < t0 || t >= new Date(t0.getTime() + 86400000)) continue
      h[t.getHours()].count += 1
    }
    return h
  })()

  const dataPie = (() => {
    const m = { detected: 0, undetected: 0, pending: 0, error: 0 }
    for (const row of weekLogs) {
      const s = String(row.status || 'undetected')
      if (m[s] == null) m.undetected += 1
      else m[s] += 1
    }
    const out = [
      { name: 'detected', value: m.detected, color: C_DETECTED },
      { name: 'undetected', value: m.undetected, color: C_UNDETECTED },
      { name: 'pending', value: m.pending, color: C_PENDING },
      { name: 'error', value: m.error, color: C_ERROR }
    ].filter((d) => d.value > 0)
    if (out.length === 0) {
      return [{ name: 'empty', value: 1, color: '#e2e8f0' }]
    }
    return out
  })()

  const dataDay = (() => {
    const end = new Date()
    const start = subDays(startOfDay(end), 6)
    const days = eachDayOfInterval({ start, end: startOfDay(end) })
    const counts = Object.fromEntries(days.map((d) => [format(d, 'yyyy-MM-dd'), 0]))
    for (const row of weekLogs) {
      const t = row.at
      if (!t) continue
      if (t < start || t > new Date()) continue
      const k = format(t, 'yyyy-MM-dd')
      if (counts[k] == null) continue
      counts[k] += 1
    }
    return days.map((d) => ({ day: format(d, 'EEE d'), value: counts[format(d, 'yyyy-MM-dd')] || 0 }))
  })()

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="lg:col-span-1">
        <ChartShell title="Hourly activity" subtitle="Detections per hour — today (local)">
          <ResponsiveContainer>
            <BarChart data={dataHourly} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" opacity={0.15} />
              <XAxis
                dataKey="hour"
                fontSize={10}
                tick={{ fill: 'var(--text-muted, #94a3b8)' }}
                label={{ value: 'Hour (0-23)', position: 'bottom', fontSize: 9, fill: '#94a3b8' }}
              />
              <YAxis allowDecimals={false} width={32} fontSize={10} tick={{ fill: '#94a3b8' }} />
              <Tooltip
                contentStyle={{
                  background: 'rgba(15,23,42,0.92)',
                  border: '1px solid #334155',
                  borderRadius: 10,
                  color: '#f8fafc'
                }}
                formatter={(v) => [v, 'Detections']}
                labelFormatter={(h) => `Hour ${h}`}
              />
              <Bar dataKey="count" fill="url(#barG)" radius={[4, 4, 0, 0]}>
                <defs>
                  <linearGradient id="barG" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0ea5e9" stopOpacity={0.95} />
                    <stop offset="100%" stopColor="#0ea5e9" stopOpacity={0.25} />
                  </linearGradient>
                </defs>
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartShell>
      </div>
      <div>
        <ChartShell title="Status mix" subtitle="7-day share (recharts donut)">
          <ResponsiveContainer>
            <PieChart>
              <Pie
                data={dataPie}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius="58%"
                outerRadius="80%"
                paddingAngle={1}
              >
                {dataPie.map((entry, i) => (
                  <Cell
                    key={`c-${i}`}
                    fill={
                      entry.name === 'empty'
                        ? '#1e293b'
                        : entry.color || C_DETECTED
                    }
                  />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  background: 'rgba(15,23,42,0.92)',
                  border: '1px solid #334155',
                  borderRadius: 10
                }}
                itemStyle={{ color: '#e2e8f0' }}
                formatter={(v, _n, p) => {
                  const total = dataPie.reduce((a, b) => a + b.value, 0) || 1
                  return [`${v} (${((v / total) * 100).toFixed(0)}%)`, p.payload.name]
                }}
              />
            </PieChart>
          </ResponsiveContainer>
        </ChartShell>
      </div>
      <div>
        <ChartShell title="Daily trend" subtitle="Last 7 days, smooth line">
          <ResponsiveContainer>
            <LineChart data={dataDay} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" opacity={0.15} />
              <XAxis dataKey="day" fontSize={9} tick={{ fill: '#94a3b8' }} />
              <YAxis allowDecimals={false} width={32} fontSize={10} tick={{ fill: '#94a3b8' }} />
              <Tooltip
                contentStyle={{
                  background: 'rgba(15,23,42,0.92)',
                  border: '1px solid #334155',
                  borderRadius: 10,
                  color: '#f8fafc'
                }}
              />
              <Line
                type="monotone"
                dataKey="value"
                stroke="#8b5cf6"
                strokeWidth={2.2}
                dot={false}
                activeDot={{ r: 4 }}
                fillOpacity={0.1}
                strokeLinecap="round"
              />
            </LineChart>
          </ResponsiveContainer>
        </ChartShell>
      </div>
    </div>
  )
}

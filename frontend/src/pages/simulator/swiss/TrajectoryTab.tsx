import { useEffect, useMemo, useState } from 'react'
import type { EChartsOption } from 'echarts'
import { request } from '../../../api/client'
import BaseChart from '../../../components/charts/BaseChart'
import { SwissEmpty, SwissError, SwissSection } from '../../../components/swiss'
import { formatNumber } from '../../../utils/format'
import { errorMessage } from '../../products/labels'
import './TrajectoryTab.css'

type Point = { period: string; baseline_kgco2e: number; scenario_kgco2e: number }
type Saved = {
  selected: string | null
  baselines: Array<{ run_id: string; count: number }>
  scenarios: Array<{ id: string; name: string; baseline_total: number | null; reduction: number | null; forecast: Point[] }>
}

const tonnes = (amount: number | null) => amount === null ? '—' : formatNumber(amount / 1000, 3)

export default function TrajectoryTab({ companyId }: { companyId: number }) {
  const [requested, setRequested] = useState('')
  const [data, setData] = useState<Saved | null>(null)
  const [error, setError] = useState('')
  const [attempt, retry] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setData(null)
    setError('')
    request<Saved>({
      url: `/api/v1/simulator/company/${companyId}/saved-trajectories`,
      params: requested ? { baseline_run_id: requested } : undefined,
      signal: controller.signal,
    }).then(value => {
      if (!controller.signal.aborted) setData(value)
    }).catch(reason => {
      if (!controller.signal.aborted) setError(errorMessage(reason))
    })
    return () => controller.abort()
  }, [companyId, requested, attempt])

  const chart = useMemo<EChartsOption | null>(() => {
    if (!data) return null
    const months = [...new Set(data.scenarios.flatMap(s => s.forecast.map(p => p.period)))].sort()
    if (!months.length) return null
    const curves = data.scenarios.filter(s => s.forecast.length).flatMap(s => {
      const byMonth = new Map(s.forecast.map(p => [p.period, p]))
      const name = `${s.name} (${s.id})`
      return (['baseline_kgco2e', 'scenario_kgco2e'] as const).map(field => ({
        type: 'line' as const, showSymbol: false,
        name: name + (field === 'baseline_kgco2e' ? ' · 基准' : ' · 干预后'),
        lineStyle: { type: field === 'baseline_kgco2e' ? 'dashed' as const : 'solid' as const },
        data: months.map(m => { const p = byMonth.get(m); return p ? p[field] / 1000 : null }),
      }))
    })
    return {
      tooltip: { trigger: 'axis', renderMode: 'richText' },
      legend: { type: 'scroll', top: 0 }, grid: { top: 60, left: 12, right: 20, bottom: 10, containLabel: true },
      xAxis: { type: 'category', data: months }, yAxis: { type: 'value', name: 'tCO₂e' }, series: curves,
    }
  }, [data])

  if (error) return <SwissError message={error} onRetry={() => retry(n => n + 1)} />
  if (!data) return <p role="status">正在读取已保存的方案…</p>
  if (!data.selected) return <SwissEmpty title="尚无已保存方案" description="在减排工作台选择核算基线，调整参数并保存情景。" />

  return <SwissSection title="同一基线下的方案对比">
    <label className="dash-category">核算基线
      <select value={data.selected} onChange={e => setRequested(e.target.value)}>
        {data.baselines.map(b => <option key={b.run_id} value={b.run_id}>{b.run_id} · {b.count} 个方案</option>)}
      </select>
    </label>
    <p>虚线为保存时的基准，实线为干预后的月度排放。各方案仅展示实际保存的月份。</p>
    {chart && <BaseChart option={chart} height={320} ariaLabel="各方案保存的月度基准和干预排放，单位吨二氧化碳当量" />}
    <table className="dash-mini"><thead><tr><th>方案</th><th>基线排放（吨）</th><th>基线期减排（吨）</th><th>保存的外推区间</th></tr></thead>
      <tbody>{data.scenarios.map(s => <tr key={s.id}><td>{s.name}</td><td>{tonnes(s.baseline_total)}</td><td>{tonnes(s.reduction)}</td>
        <td>{s.forecast.length ? `${s.forecast[0].period} 至 ${s.forecast.at(-1)?.period}` : '无逐月轨迹'}</td></tr>)}</tbody>
    </table>
  </SwissSection>
}

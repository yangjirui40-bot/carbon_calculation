import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import {
  AppstoreOutlined, AuditOutlined, BarChartOutlined, BarsOutlined, CalculatorOutlined,
  FileDoneOutlined, FileTextOutlined, FundOutlined, GoldOutlined, HddOutlined,
  InteractionOutlined, ProfileOutlined, SettingOutlined, TeamOutlined, ThunderboltOutlined,
} from '@ant-design/icons'
import './SwissRail.css'

export type SwissRailItem = { key: string; label: string; to: string; disabled?: boolean }
export type SwissRailGroup = { key: string; label: string; items: SwissRailItem[] }

const icons = {
  workspace: AppstoreOutlined,
  dashboard: BarChartOutlined,
  documents: FileTextOutlined,
  records: ProfileOutlined,
  factors: HddOutlined,
  calculations: CalculatorOutlined,
  eiolca: FundOutlined,
  products: GoldOutlined,
  reports: FileDoneOutlined,
  simulator: ThunderboltOutlined,
  'supply-chain': InteractionOutlined,
  'supply-chain-suppliers': TeamOutlined,
  audit: AuditOutlined,
}

export type SwissRailProps = {
  items?: SwissRailItem[]
  groups?: SwissRailGroup[]
  activeKey?: string
}

export default function SwissRail({ items, groups, activeKey }: SwissRailProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [groupOverrides, setGroupOverrides] = useState<Record<string, boolean>>({})
  const needle = query.trim().toLocaleLowerCase()
  const activeGroup = groups?.find(group => group.items.some(item => item.key === activeKey))?.key
  const visibleItems = items?.filter(item => item.label.toLocaleLowerCase().includes(needle))
  const visibleGroups = groups?.map(group => ({
    ...group,
    items: group.items.filter(item => item.label.toLocaleLowerCase().includes(needle)),
  })).filter(group => group.items.length > 0)
  const visibleCount = (visibleItems?.length ?? 0) + (visibleGroups?.reduce((total, group) => total + group.items.length, 0) ?? 0)

  function renderItems(list: SwissRailItem[]) {
    return list.map((item) => {
      const Icon = icons[item.key as keyof typeof icons] ?? SettingOutlined
      if (item.disabled) {
        return <span key={item.key} className="swiss-rail__link" aria-disabled="true"><Icon />{item.label}</span>
      }
      return (
        <NavLink
          key={item.key}
          onClick={() => setOpen(false)}
          to={item.to}
          className={({ isActive }) =>
            (activeKey === undefined ? isActive : activeKey === item.key) ? 'swiss-rail__link is-active' : 'swiss-rail__link'
          }
        >
          <Icon aria-hidden="true" />
          {item.label}
        </NavLink>
      )
    })
  }

  return (
    <nav className="swiss-rail-nav" aria-label="主导航">
      <button className="swiss-rail__mobile-toggle" type="button" aria-expanded={open}
        aria-controls="carbon-navigation" onClick={() => setOpen(!open)}>
        <BarsOutlined /> 模块导航
        <span>{open ? '收起' : '展开'}</span>
      </button>
      <div id="carbon-navigation" className="swiss-rail__navigation-items" data-open={open}>
        <label className="swiss-rail__search">
          <span>查找功能</span>
          <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="如：因子、报告、模拟" />
        </label>
        {visibleItems && renderItems(visibleItems)}
        {visibleGroups?.map((group) => (
          <div className="swiss-rail__group" key={group.key}>
            <button className="swiss-rail__group-label" type="button"
              aria-expanded={Boolean(needle) || (groupOverrides[group.key] ?? group.key === activeGroup)}
              disabled={Boolean(needle)}
              onClick={() => setGroupOverrides(current => ({ ...current,
                [group.key]: !(current[group.key] ?? group.key === activeGroup),
              }))}>
              <span>{group.label}</span><small>{group.items.length}</small><span className="swiss-rail__chevron" aria-hidden="true">⌄</span>
            </button>
            {(needle || (groupOverrides[group.key] ?? group.key === activeGroup)) && renderItems(group.items)}
          </div>
        ))}
        {needle && visibleCount === 0 && <p className="swiss-rail__empty">未找到对应功能，可换个关键词。</p>}
      </div>
    </nav>
  )
}


import Orders from './Orders'
import Customers from './Customers'
import { useState } from 'react'
import {
  LayoutDashboard,
  ClipboardList,
  WashingMachine,
  Users,
  ChartNoAxesCombined,
  Wallet,
  Megaphone,
  FolderOpen,
  Settings,
  LogOut,
  Banknote,
  TrendingUp,
  Menu,
  X,
} from 'lucide-react'
import './Dashboard.css'

type DashboardProps = {
  staff: {
    full_name: string
    username: string
    role: 'OWNER' | 'ADMIN'
    is_active: boolean
  }
  onLogout: () => Promise<void>
}

const navigation = [
  { name: 'Overview', icon: LayoutDashboard },
  { name: 'Orders', icon: ClipboardList },
  { name: 'Workflow', icon: WashingMachine },
  { name: 'Customers', icon: Users },
  { name: 'Revenue', icon: ChartNoAxesCombined },
  { name: 'Expenses', icon: Wallet },
  { name: 'Marketing', icon: Megaphone },
  { name: 'Documents', icon: FolderOpen },
  { name: 'Settings', icon: Settings },
]

export default function Dashboard({
  staff,
  onLogout,
}: DashboardProps) {

  const isOwner = staff.role === 'OWNER'

  const [activePage, setActivePage] = useState(
    isOwner ? 'Overview' : 'Orders'
  )

  const [menuOpen, setMenuOpen] = useState(false)

  const allowedPages = isOwner
    ? navigation
    : navigation.filter(item =>
        ['Orders', 'Workflow', 'Customers',
         'Revenue', 'Expenses'].includes(item.name)
      )

  const metrics = [
    { label: "Today's Revenue", icon: Banknote },
    { label: 'Monthly Revenue', icon: ChartNoAxesCombined },
    { label: 'Active Orders', icon: ClipboardList },
    { label: 'Monthly Expenses', icon: Wallet },
    { label: 'Total Customers', icon: Users },
    { label: 'Monthly Net Income', icon: TrendingUp },
  ]

  return (
    <div className="dashboard">

      {menuOpen && (
        <div
          className="sidebar-overlay"
          onClick={() => setMenuOpen(false)}
        />
      )}

      <aside className={
        `dashboard-sidebar ${menuOpen ? 'open' : ''}`
      }>

        <div className="sidebar-brand">
          <img
            src="/lesari-logo.png"
            alt="Lesari Laundry"
          />
          <h2>Lesari Laundry</h2>
          <span>Management System</span>
        </div>

        <nav className="dashboard-nav">
          {allowedPages.map(item => {
            const Icon = item.icon

            return (
              <button
                key={item.name}
                className={
                  activePage === item.name
                    ? 'nav-item active'
                    : 'nav-item'
                }
                onClick={() => {
                  setActivePage(item.name)
                  setMenuOpen(false)
                }}
              >
                <Icon size={19} />
                {item.name}
              </button>
            )
          })}
        </nav>

        <div className="sidebar-account">
          <strong>{staff.full_name}</strong>
          <span>{staff.role}</span>

          <button
            className="logout-button"
            onClick={onLogout}
          >
            <LogOut size={18} />
            Sign out
          </button>
        </div>

      </aside>

      <main className="dashboard-main">

        <header className="dashboard-header">

          <button
            className="mobile-menu-button"
            aria-label="Toggle navigation"
            onClick={() => setMenuOpen(!menuOpen)}
          >
            {menuOpen ? <X /> : <Menu />}
          </button>

          <div>
            <h1>
              {activePage === 'Overview'
                ? 'Business Overview'
                : activePage}
            </h1>
            <p>Welcome back, {staff.full_name}.</p>
          </div>

          <span className="role-label">
            {staff.role}
          </span>

        </header>

        {activePage === 'Overview' && isOwner ? (
          <>

            <div className="dashboard-notice">
              Dashboard preview — business data
              has not been connected yet.
            </div>

            <div className="metrics-grid">
              {metrics.map(metric => {
                const Icon = metric.icon

                return (
                  <div
                    className="metric-card"
                    key={metric.label}
                  >
                    <Icon size={23} />
                    <p>{metric.label}</p>
                    <h2>—</h2>
                    <small>Awaiting data</small>
                  </div>
                )
              })}
            </div>

            <div className="dashboard-panels">

              <section className="dashboard-panel">
                <h2>Revenue Performance</h2>
                <div className="empty-state">
                  Revenue data will appear here.
                </div>
              </section>

              <section className="dashboard-panel">
                <h2>Laundry Workflow</h2>

                {[
                  'Waiting',
                  'Washing',
                  'Drying',
                  'Ironing',
                  'Ready for Pickup',
                ].map(stage => (
                  <div
                    className="workflow-row"
                    key={stage}
                  >
                    <span>{stage}</span>
                    <strong>—</strong>
                  </div>
                ))}
              </section>

            </div>
          </>
        ) : activePage === 'Customers' ? (
        <Customers />
            ) : activePage === 'Orders' ? (
        <Orders />
        ) : (
        <section className="dashboard-panel">
                <h2>{activePage}</h2>
                <div className="empty-state">
                    This module is under development.
                </div>
            </section>
        )}

      </main>
    </div>
  )
}

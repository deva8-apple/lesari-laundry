import Workflow from './Workflow'
import Orders from './Orders'
import Customers from './Customers'
import LanguageSwitcher from './LanguageSwitcher'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import i18n from '../i18n'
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

// These dashboard-specific translations use the existing shared i18n
// instance. The original en.json and id.json files can stay unchanged.
const english = {
  overview: 'Overview',
  orders: 'Orders',
  workflow: 'Workflow',
  customers: 'Customers',
  revenue: 'Revenue',
  expenses: 'Expenses',
  marketing: 'Marketing',
  documents: 'Documents',
  settings: 'Settings',
  system: 'Management System',
  businessOverview: 'Business Overview',
  welcome: 'Welcome back, {{name}}.',
  owner: 'OWNER',
  admin: 'ADMIN',
  signOut: 'Sign out',
  openMenu: 'Open navigation',
  closeMenu: 'Close navigation',
  todayRevenue: "Today's Revenue",
  monthlyRevenue: 'Monthly Revenue',
  activeOrders: 'Active Orders',
  monthlyExpenses: 'Monthly Expenses',
  totalCustomers: 'Total Customers',
  monthlyNetIncome: 'Monthly Net Income',
  preview: 'Dashboard preview — business data has not been connected yet.',
  awaitingData: 'Awaiting data',
  revenuePerformance: 'Revenue Performance',
  revenueEmpty: 'Revenue data will appear here.',
  laundryWorkflow: 'Laundry Workflow',
  waiting: 'Waiting',
  washing: 'Washing',
  drying: 'Drying',
  ironing: 'Ironing',
  ready: 'Ready for Pickup',
  development: 'This module is under development.',
}

const indonesian: Record<keyof typeof english, string> = {
  overview: 'Ringkasan',
  orders: 'Pesanan',
  workflow: 'Proses Laundry',
  customers: 'Pelanggan',
  revenue: 'Rekap Pendapatan',
  expenses: 'Pengeluaran',
  marketing: 'Pemasaran',
  documents: 'Dokumen',
  settings: 'Pengaturan',
  system: 'Sistem Manajemen',
  businessOverview: 'Ringkasan Bisnis',
  welcome: 'Selamat datang kembali, {{name}}.',
  owner: 'PEMILIK',
  admin: 'ADMIN',
  signOut: 'Keluar',
  openMenu: 'Buka menu',
  closeMenu: 'Tutup menu',
  todayRevenue: 'Pendapatan Hari Ini',
  monthlyRevenue: 'Pendapatan Bulan Ini',
  activeOrders: 'Pesanan Aktif',
  monthlyExpenses: 'Pengeluaran Bulan Ini',
  totalCustomers: 'Total Pelanggan',
  monthlyNetIncome: 'Laba Bersih Bulan Ini',
  preview: 'Pratinjau dashboard — data bisnis belum terhubung.',
  awaitingData: 'Menunggu data',
  revenuePerformance: 'Performa Pendapatan',
  revenueEmpty: 'Data pendapatan akan ditampilkan di sini.',
  laundryWorkflow: 'Proses Laundry',
  waiting: 'Menunggu',
  washing: 'Sedang Dicuci',
  drying: 'Pengeringan',
  ironing: 'Penyetrikaan',
  ready: 'Siap Diambil',
  development: 'Modul ini sedang dikembangkan.',
}

i18n.addResourceBundle('en', 'dashboard', english, true, true)
i18n.addResourceBundle('id', 'dashboard', indonesian, true, true)

// Stable internal page names: translating labels never changes access rules.
const navigation = [
  { name: 'Overview', label: 'overview', icon: LayoutDashboard },
  { name: 'Orders', label: 'orders', icon: ClipboardList },
  { name: 'Workflow', label: 'workflow', icon: WashingMachine },
  { name: 'Customers', label: 'customers', icon: Users },
  { name: 'Revenue', label: 'revenue', icon: ChartNoAxesCombined },
  { name: 'Expenses', label: 'expenses', icon: Wallet },
  { name: 'Marketing', label: 'marketing', icon: Megaphone },
  { name: 'Documents', label: 'documents', icon: FolderOpen },
  { name: 'Settings', label: 'settings', icon: Settings },
] as const

type Page = typeof navigation[number]['name']

export default function Dashboard({
  staff,
  onLogout,
}: DashboardProps) {
  const { t } = useTranslation('dashboard')
  const isOwner = staff.role === 'OWNER'

  const [activePage, setActivePage] = useState<Page>(
    isOwner ? 'Overview' : 'Orders'
  )
  const [menuOpen, setMenuOpen] = useState(false)

  const allowedPages = isOwner
    ? navigation
    : navigation.filter(item =>
        ['Orders', 'Workflow', 'Customers', 'Expenses'].includes(item.name)
      )

  // If permissions change while mounted, render an allowed page.
  const currentPage = allowedPages.some(item => item.name === activePage)
    ? activePage
    : 'Orders'

  const pageKey = navigation.find(item => item.name === currentPage)?.label
    ?? 'orders'
  const roleLabel = t(isOwner ? 'owner' : 'admin')

  const metrics = [
    { label: 'todayRevenue', icon: Banknote },
    { label: 'monthlyRevenue', icon: ChartNoAxesCombined },
    { label: 'activeOrders', icon: ClipboardList },
    { label: 'monthlyExpenses', icon: Wallet },
    { label: 'totalCustomers', icon: Users },
    { label: 'monthlyNetIncome', icon: TrendingUp },
  ]

  return (
    <div className="dashboard">
      {menuOpen && (
        <div
          className="sidebar-overlay"
          onClick={() => setMenuOpen(false)}
        />
      )}

      <aside className={`dashboard-sidebar ${menuOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <img src="/lesari-logo.png" alt="Lesari Laundry" />
          <h2>Lesari Laundry</h2>
          <span>{t('system')}</span>
        </div>

        <nav className="dashboard-nav">
          {allowedPages.map(item => {
            const Icon = item.icon
            return (
              <button
                key={item.name}
                className={currentPage === item.name ? 'nav-item active' : 'nav-item'}
                onClick={() => {
                  setActivePage(item.name)
                  setMenuOpen(false)
                }}
              >
                <Icon size={19} />
                {t(item.label)}
              </button>
            )
          })}
        </nav>

        <div className="sidebar-account">
          <strong>{staff.full_name}</strong>
          <span>{roleLabel}</span>

          <button className="logout-button" onClick={onLogout}>
            <LogOut size={18} />
            {t('signOut')}
          </button>
        </div>
      </aside>

      <main className="dashboard-main">
        <header className="dashboard-header" style={{ flexWrap: 'wrap', gap: 12 }}>
          <button
            className="mobile-menu-button"
            aria-label={t(menuOpen ? 'closeMenu' : 'openMenu')}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(!menuOpen)}
          >
            {menuOpen ? <X /> : <Menu />}
          </button>

          <div style={{ minWidth: 0, flex: '1 1 160px' }}>
            <h1>{currentPage === 'Overview' ? t('businessOverview') : t(pageKey)}</h1>
            <p>{t('welcome', { name: staff.full_name })}</p>
          </div>

          <div style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'flex-end',
            gap: 10,
            marginLeft: 'auto',
            maxWidth: '100%',
          }}>
            <LanguageSwitcher />
            <span className="role-label">{roleLabel}</span>
          </div>
        </header>

        {currentPage === 'Overview' && isOwner ? (
          <>
            <div className="dashboard-notice">{t('preview')}</div>

            <div className="metrics-grid">
              {metrics.map(metric => {
                const Icon = metric.icon
                return (
                  <div className="metric-card" key={metric.label}>
                    <Icon size={23} />
                    <p>{t(metric.label)}</p>
                    <h2>—</h2>
                    <small>{t('awaitingData')}</small>
                  </div>
                )
              })}
            </div>

            <div className="dashboard-panels">
              <section className="dashboard-panel">
                <h2>{t('revenuePerformance')}</h2>
                <div className="empty-state">{t('revenueEmpty')}</div>
              </section>

              <section className="dashboard-panel">
                <h2>{t('laundryWorkflow')}</h2>
                {['waiting', 'washing', 'drying', 'ironing', 'ready'].map(stage => (
                  <div className="workflow-row" key={stage}>
                    <span>{t(stage)}</span>
                    <strong>—</strong>
                  </div>
                ))}
              </section>
            </div>
          </>
        ) : currentPage === 'Customers' ? (
          <Customers />
        ) : currentPage === 'Orders' ? (
          <Orders />
        ) : currentPage === 'Workflow' ? (
          <Workflow />
        ) : (
          <section className="dashboard-panel">
            <h2>{t(pageKey)}</h2>
            <div className="empty-state">{t('development')}</div>
          </section>
        )}
      </main>
    </div>
  )
}

import { useState, useEffect, useRef } from 'react'
import type { FormEvent } from 'react'
import {
  Plus,
  Search,
  ClipboardList,
  RefreshCw,
  X,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import './Orders.css'
import { useTranslation } from 'react-i18next'
import i18n from '../i18n'


// Orders-specific translations share the same language setting as Dashboard.
const english = {
  "title": "Laundry Orders",
  "description": "Manage laundry transactions.",
  "newOrder": "New Order",
  "visibleOrders": "Visible Orders",
  "activeOrders": "Active Orders",
  "unpaidOrders": "Unpaid Orders",
  "searchOrders": "Search order or customer...",
  "refresh": "Refresh orders",
  "loading": "Loading orders...",
  "loadDisplayError": "Unable to display orders.",
  "noOrders": "No matching orders",
  "createHint": "Create a new laundry order to get started.",
  "orderNumber": "Order Number",
  "customer": "Customer",
  "service": "Service",
  "weight": "Weight",
  "total": "Total",
  "payment": "Payment",
  "workflow": "Workflow",
  "date": "Date",
  "paid": "Paid",
  "unpaid": "Unpaid",
  "createOrder": "Create Laundry Order",
  "close": "Close",
  "closePending": "Order confirmation is pending. Check order history before creating another order. Close anyway?",
  "searchCustomer": "Search Customer",
  "customerPlaceholder": "Customer name or WhatsApp",
  "selectCustomer": "Select Customer *",
  "chooseCustomer": "Choose customer",
  "registerFirst": "Register a customer in the Customers menu before creating an order.",
  "serviceLabel": "Laundry Service *",
  "chooseService": "Choose service",
  "weightLabel": "Laundry Weight (kg) *",
  "weightExample": "Example: 3.5 or 3,5",
  "specialInstructions": "Special Instructions",
  "notesPlaceholder": "Additional laundry instructions...",
  "unitPrice": "Price per kg",
  "estimatedTotal": "Estimated Total",
  "priceHint": "Final price is calculated by the database.",
  "creating": "Creating order...",
  "retry": "Retry Same Order",
  "unknownCustomer": "Unknown customer",
  "errorLoad": "Unable to load order data.",
  "errorSelect": "Please select a customer and service.",
  "errorWeight": "Enter a valid weight with up to 3 decimal places.",
  "errorCreate": "Order could not be confirmed. Retry this same request or check order history before leaving.",
  "errorConfirmation": "Order confirmation unavailable. Retry the same request.",
  "errorConnection": "Connection interrupted. Retry to avoid creating a duplicate order.",
  "success": "Laundry order created successfully.",
  "service.wash": "Wash Only",
  "service.washIron": "Wash & Iron",
  "service.iron": "Iron Only",
  "service.express": "Express Laundry",
  "stage.WAITING": "Waiting",
  "stage.WASHING": "Washing",
  "stage.DRYING": "Drying",
  "stage.IRONING": "Ironing",
  "stage.READY": "Ready for Pickup",
  "stage.COLLECTED": "Collected",
  "stage.DELIVERED": "Delivered"
}

const indonesian: Record<keyof typeof english, string> = {
  "title": "Pesanan Laundry",
  "description": "Kelola transaksi laundry.",
  "newOrder": "Pesanan Baru",
  "visibleOrders": "Pesanan Terlihat",
  "activeOrders": "Pesanan Aktif",
  "unpaidOrders": "Pesanan Belum Lunas",
  "searchOrders": "Cari nomor pesanan atau pelanggan...",
  "refresh": "Muat ulang pesanan",
  "loading": "Memuat pesanan...",
  "loadDisplayError": "Pesanan tidak dapat ditampilkan.",
  "noOrders": "Tidak ada pesanan yang sesuai",
  "createHint": "Buat pesanan laundry baru untuk memulai.",
  "orderNumber": "Nomor Pesanan",
  "customer": "Pelanggan",
  "service": "Layanan",
  "weight": "Berat",
  "total": "Total",
  "payment": "Pembayaran",
  "workflow": "Tahapan",
  "date": "Tanggal",
  "paid": "Lunas",
  "unpaid": "Belum Lunas",
  "createOrder": "Buat Pesanan Laundry",
  "close": "Tutup",
  "closePending": "Konfirmasi pesanan belum diterima. Periksa riwayat pesanan sebelum membuat pesanan lain. Tetap tutup?",
  "searchCustomer": "Cari Pelanggan",
  "customerPlaceholder": "Nama pelanggan atau WhatsApp",
  "selectCustomer": "Pilih Pelanggan *",
  "chooseCustomer": "Pilih pelanggan",
  "registerFirst": "Daftarkan pelanggan di menu Pelanggan terlebih dahulu.",
  "serviceLabel": "Jenis Layanan *",
  "chooseService": "Pilih layanan",
  "weightLabel": "Berat Laundry (kg) *",
  "weightExample": "Contoh: 3,5 atau 3.5",
  "specialInstructions": "Catatan Khusus",
  "notesPlaceholder": "Instruksi tambahan untuk laundry...",
  "unitPrice": "Harga per kg",
  "estimatedTotal": "Estimasi Total",
  "priceHint": "Harga akhir dihitung oleh sistem.",
  "creating": "Menyimpan pesanan...",
  "retry": "Coba Lagi Pesanan Ini",
  "unknownCustomer": "Pelanggan tidak diketahui",
  "errorLoad": "Data pesanan gagal dimuat. Tekan Muat ulang untuk mencoba lagi.",
  "errorSelect": "Pilih pelanggan dan jenis layanan terlebih dahulu.",
  "errorWeight": "Masukkan berat yang valid (maksimal 3 angka desimal).",
  "errorCreate": "Pesanan belum terkonfirmasi. Coba lagi pesanan yang sama atau periksa riwayat sebelum keluar.",
  "errorConfirmation": "Konfirmasi pesanan belum tersedia. Coba lagi pesanan yang sama.",
  "errorConnection": "Koneksi terputus. Coba lagi pesanan yang sama agar tidak terjadi pesanan ganda.",
  "success": "Pesanan laundry berhasil dibuat.",
  "service.wash": "Cuci Saja",
  "service.washIron": "Cuci & Setrika",
  "service.iron": "Setrika Saja",
  "service.express": "Laundry Kilat",
  "stage.WAITING": "Menunggu",
  "stage.WASHING": "Sedang Dicuci",
  "stage.DRYING": "Pengeringan",
  "stage.IRONING": "Penyetrikaan",
  "stage.READY": "Siap Diambil",
  "stage.COLLECTED": "Sudah Diambil",
  "stage.DELIVERED": "Sudah Diantar"
}

i18n.addResourceBundle('en', 'orders', english, true, true)
i18n.addResourceBundle('id', 'orders', indonesian, true, true)

// Historical order snapshots store service names rather than a stable code.
const serviceKeys: Record<string, string> = {
  'wash only': 'service.wash',
  'wash': 'service.wash',
  'cuci saja': 'service.wash',
  'cuci only': 'service.wash',
  'cuci_only': 'service.wash',
  'wash & iron': 'service.washIron',
  'wash and iron': 'service.washIron',
  'wash + iron': 'service.washIron',
  'wash & ironing': 'service.washIron',
  'cuci & setrika': 'service.washIron',
  'cuci dan setrika': 'service.washIron',
  'cuci_setrika': 'service.washIron',
  'iron only': 'service.iron',
  'ironing only': 'service.iron',
  'setrika saja': 'service.iron',
  'setrika_only': 'service.iron',
  'express laundry': 'service.express',
  'express': 'service.express',
  'laundry kilat': 'service.express',
  'laundry express': 'service.express',
}
type Customer = {
  id: string
  full_name: string
  whatsapp_e164: string
}

type Service = {
  id: string
  service_name: string
  price_per_kg: number
}

type Order = {
  id: string
  order_number: string
  customer_id: string
  service_name: string
  weight_kg: number
  unit_price: number
  total_amount: number
  payment_status: string
  workflow_status: string
  created_at: string
}

type OrderRequest = {
  p_customer_id: string
  p_service_id: string
  p_weight_kg: number
  p_request_id: string
  p_notes: string | null
}

const rupiah = (amount: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount)

async function fetchAll<T>(
  table: string,
  columns: string,
  activeOnly = false
): Promise<T[]> {
  const rows: T[] = []
  const pageSize = 500
  let offset = 0

  while (true) {
    let query = supabase
      .from(table)
      .select(columns)

    if (activeOnly) {
      query = query.eq('is_active', true)
    }

    const { data, error } = await query
      .order('id')
      .range(offset, offset + pageSize - 1)

    if (error) throw error

    rows.push(...((data || []) as unknown as T[]))

    if (!data || data.length < pageSize) break

    offset += pageSize
  }

  return rows
}

export default function Orders() {
  const { t, i18n: language } = useTranslation('orders')
  const serviceName = (name: string) => {
    const key = serviceKeys[name.trim().toLowerCase()]
    return key ? t(key) : name
  }
  const stageName = (status: string) =>
    t('stage.' + status, { defaultValue: status })
  const localizedDate = (value: string) =>
    new Date(value).toLocaleDateString(
      language.resolvedLanguage === 'id' ? 'id-ID' : 'en-GB',
      { timeZone: 'Asia/Makassar' }
    )

  const [orders, setOrders] = useState<Order[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])
  const [services, setServices] = useState<Service[]>([])

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [showForm, setShowForm] = useState(false)

  const [error, setError] = useState('')
  const [formError, setFormError] = useState('')
  const [success, setSuccess] = useState('')

  const [search, setSearch] = useState('')
  const [customerSearch, setCustomerSearch] = useState('')

  const [customerId, setCustomerId] = useState('')
  const [serviceId, setServiceId] = useState('')
  const [weight, setWeight] = useState('')
  const [notes, setNotes] = useState('')

  const [pendingRequest, setPendingRequest] =
    useState<OrderRequest | null>(null)

  const savingRef = useRef(false)

  async function loadData() {
    setLoading(true)
    setError('')

    try {
      const [
        customerData,
        serviceData,
        orderData,
      ] = await Promise.all([
        fetchAll<Customer>(
          'customers',
          'id, full_name, whatsapp_e164'
        ),
        fetchAll<Service>(
          'service_prices',
          'id, service_name, price_per_kg',
          true
        ),
        fetchAll<Order>(
          'orders',
          `id, order_number, customer_id,
           service_name, weight_kg, unit_price,
           total_amount, payment_status,
           workflow_status, created_at`
        ),
      ])

      setCustomers(
        customerData.sort((a, b) =>
          a.full_name.localeCompare(b.full_name)
        )
      )

      setServices(serviceData)

      setOrders(
        orderData.sort((a, b) =>
          b.created_at.localeCompare(a.created_at)
        )
      )
    } catch {
      setError('errorLoad')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  const selectedService = services.find(
    service => service.id === serviceId
  )

  // Staff may enter 3,5 or 3.5. The database still receives numeric kilograms.
  const normalizedWeight = weight.trim().replace(',', '.')
  const weightNumber = Number(normalizedWeight)
  const validWeight =
    /^\d+(\.\d{1,3})?$/.test(normalizedWeight) &&
    Number.isFinite(weightNumber) &&
    weightNumber > 0 &&
    weightNumber <= 99999.999

  const totalAmount = Math.round(
    (validWeight ? weightNumber : 0) *
    (selectedService?.price_per_kg || 0)
  )

  function customerName(id: string) {
    return customers.find(
      customer => customer.id === id
    )?.full_name || t('unknownCustomer')
  }

  function openOrderForm() {
    setCustomerId('')
    setServiceId('')
    setWeight('')
    setNotes('')
    setCustomerSearch('')
    setFormError('')
    setSuccess('')
    setPendingRequest(null)
    setShowForm(true)
  }

  async function createOrder(
    e: FormEvent<HTMLFormElement>
  ) {
    e.preventDefault()

    if (savingRef.current) return

    setFormError('')

    if (!pendingRequest) {
      if (!customerId || !serviceId) {
        setFormError(
          'errorSelect'
        )
        return
      }

      if (!validWeight) {
        setFormError(
          'errorWeight'
        )
        return
      }
    }

    const request = pendingRequest || {
      p_customer_id: customerId,
      p_service_id: serviceId,
      p_weight_kg: weightNumber,
      p_request_id: crypto.randomUUID(),
      p_notes: notes.trim() || null,
    }

    setPendingRequest(request)
    savingRef.current = true
    setSaving(true)

    try {
      const { data, error } = await supabase.rpc(
        'create_laundry_order',
        request
      )

      if (error) {
        // Keep the diagnostic visible in DevTools without showing raw DB errors to staff.
        console.warn('[Lesari Orders] create_laundry_order failed', { code: error.code, message: error.message })
        setFormError('errorCreate')
        return
      }

      if (!data) {
        setFormError(
          'errorConfirmation'
        )
        return
      }

      setPendingRequest(null)
      setShowForm(false)
      setSuccess('success')

      await loadData()
    } catch {
      setFormError(
        'errorConnection'
      )
    } finally {
      setSaving(false)
      savingRef.current = false
    }
  }

  const filteredCustomers = customers.filter(
    customer =>
      customer.full_name.toLowerCase().includes(
        customerSearch.toLowerCase()
      ) ||
      customer.whatsapp_e164.includes(customerSearch)
  )

  const filteredOrders = orders.filter(order =>
    [
      order.order_number,
      customerName(order.customer_id),
      order.service_name,
      serviceName(order.service_name),
      language.t(serviceKeys[order.service_name.trim().toLowerCase()] || 'service.unknown', {
        ns: 'orders', lng: 'en', defaultValue: order.service_name,
      }),
      language.t(serviceKeys[order.service_name.trim().toLowerCase()] || 'service.unknown', {
        ns: 'orders', lng: 'id', defaultValue: order.service_name,
      }),
      order.workflow_status,
      stageName(order.workflow_status),
      language.t('stage.' + order.workflow_status, { ns: 'orders', lng: 'en', defaultValue: order.workflow_status }),
      language.t('stage.' + order.workflow_status, { ns: 'orders', lng: 'id', defaultValue: order.workflow_status }),
      order.payment_status,
      order.payment_status === 'PAID_PUBLISHED' ? english.paid + ' ' + indonesian.paid : english.unpaid + ' ' + indonesian.unpaid,
    ].join(' ').toLowerCase().includes(
      search.toLowerCase().trim()
    )
  )

  const unpaidOrders = orders.filter(
    order => order.payment_status === 'DRAFT_UNPAID'
  )

  const activeOrders = orders.filter(
    order => !['COLLECTED', 'DELIVERED'].includes(
      order.workflow_status
    )
  )

  const formLocked = saving || pendingRequest !== null

  return (
    <div className="orders-page">

      <div className="orders-toolbar">
        <div>
          <h2>{t('title')}</h2>
          <p>{t('description')}</p>
        </div>

        <button
          className="order-primary"
          onClick={openOrderForm}
          disabled={loading || !!error}
        >
          <Plus size={18} />
          {t('newOrder')}
        </button>
      </div>

      <div className="order-stats">
        {([
          ['visibleOrders', orders.length],
          ['activeOrders', activeOrders.length],
          ['unpaidOrders', unpaidOrders.length],
        ] as const).map(([label, value]) => (
          <div
            className="order-stat-card"
            key={label}
          >
            <p>{t(label)}</p>
            <h2>{loading || error ? '—' : value}</h2>
          </div>
        ))}
      </div>

      {error && (
        <div className="error-message">{t(error)}</div>
      )}

      {success && (
        <div className="order-success">{t(success)}</div>
      )}

      <section className="order-table-card">

        <div className="order-search-row">
          <div className="order-search">
            <Search size={19} />

            <input
              aria-label={t('searchOrders')}
              placeholder={t('searchOrders')}
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>

          <button
            className="order-refresh"
            onClick={loadData}
            disabled={loading}
            aria-label={t('refresh')}
          >
            <RefreshCw size={18} />
          </button>
        </div>

        {loading ? (
          <div className="order-empty">{t('loading')}</div>
        ) : error ? (
          <div className="order-empty">{t('loadDisplayError')}</div>
        ) : filteredOrders.length === 0 ? (
          <div className="order-empty">
            <ClipboardList size={42} />
            <h3>{t('noOrders')}</h3>
            <p>{t('createHint')}</p>
          </div>
        ) : (
          <div className="order-table-scroll">
            <table className="order-table">
              <thead>
                <tr>
                  <th>{t('orderNumber')}</th>
                  <th>{t('customer')}</th>
                  <th>{t('service')}</th>
                  <th>{t('weight')}</th>
                  <th>{t('total')}</th>
                  <th>{t('payment')}</th>
                  <th>{t('workflow')}</th>
                  <th>{t('date')}</th>
                </tr>
              </thead>

              <tbody>
                {filteredOrders.map(order => (
                  <tr key={order.id}>
                    <td>
                      <strong>{order.order_number}</strong>
                    </td>

                    <td>{customerName(order.customer_id)}</td>

                    <td>{serviceName(order.service_name)}</td>

                    <td>{order.weight_kg} kg</td>

                    <td>
                      <strong>
                        {rupiah(order.total_amount)}
                      </strong>
                    </td>

                    <td>
                      <span className={
                        order.payment_status === 'PAID_PUBLISHED'
                          ? 'order-paid'
                          : 'order-unpaid'
                      }>
                        {t(order.payment_status === 'PAID_PUBLISHED' ? 'paid' : 'unpaid')}
                      </span>
                    </td>

                    <td>
                      <span className="order-stage">
                        {stageName(order.workflow_status)}
                      </span>
                    </td>

                    <td>
                      {localizedDate(order.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

      </section>

      {showForm && (
        <div className="order-modal-overlay">
          <section
            className="order-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="order-form-title"
          >

            <div className="order-modal-header">
              <h2 id="order-form-title">{t('createOrder')}</h2>

              <button
                className="order-close"
                disabled={saving}
                aria-label={t('close')}
                onClick={() => {
                  if (
                    pendingRequest &&
                    !window.confirm(
                      t('closePending')
                    )
                  ) return

                  setShowForm(false)
                  loadData()
                }}
              >
                <X size={22} />
              </button>
            </div>

            <form onSubmit={createOrder}>

              <label htmlFor="order-customer-search">{t('searchCustomer')}</label>

              <input
                id="order-customer-search"
                placeholder={t('customerPlaceholder')}
                value={customerSearch}
                disabled={formLocked}
                onChange={e =>
                  setCustomerSearch(e.target.value)
                }
              />

              <label htmlFor="order-customer">{t('selectCustomer')}</label>

              <select
                id="order-customer"
                value={customerId}
                disabled={formLocked}
                onChange={e =>
                  setCustomerId(e.target.value)
                }
                required
              >
                <option value="">{t('chooseCustomer')}</option>

                {customers
                  .filter(customer =>
                    customer.id === customerId ||
                    filteredCustomers.some(
                      item => item.id === customer.id
                    )
                  )
                  .map(customer => (
                    <option
                      key={customer.id}
                      value={customer.id}
                    >
                      {customer.full_name} — {customer.whatsapp_e164}
                    </option>
                  ))}
              </select>

              {customers.length === 0 && (
                <p className="order-hint">{t('registerFirst')}</p>
              )}

              <label htmlFor="order-service">{t('serviceLabel')}</label>

              <select
                id="order-service"
                value={serviceId}
                disabled={formLocked}
                onChange={e =>
                  setServiceId(e.target.value)
                }
                required
              >
                <option value="">{t('chooseService')}</option>

                {services.map(service => (
                  <option
                    key={service.id}
                    value={service.id}
                  >
                    {serviceName(service.service_name)} — {rupiah(service.price_per_kg)}/kg
                  </option>
                ))}
              </select>

              <label htmlFor="order-weight">{t('weightLabel')}</label>

              <input
                id="order-weight"
                type="text"
                inputMode="decimal"
                placeholder={t('weightExample')}
                value={weight}
                disabled={formLocked}
                onChange={e => setWeight(e.target.value)}
                required
              />

              <label htmlFor="order-notes">{t('specialInstructions')}</label>

              <textarea
                id="order-notes"
                rows={3}
                placeholder={t('notesPlaceholder')}
                value={notes}
                disabled={formLocked}
                onChange={e => setNotes(e.target.value)}
              />

              <div className="order-calculation">

                <div>
                  <span>{t('unitPrice')}</span>
                  <strong>
                    {rupiah(
                      selectedService?.price_per_kg || 0
                    )}
                  </strong>
                </div>

                <div>
                  <span>{t('weight')}</span>
                  <strong>{validWeight ? weightNumber : 0} kg</strong>
                </div>

                <div className="order-total">
                  <span>{t('estimatedTotal')}</span>
                  <strong>{rupiah(totalAmount)}</strong>
                </div>

                <small>{t('priceHint')}</small>

              </div>

              {formError && (
                <div className="error-message">
                  {t(formError)}
                </div>
              )}

              <button
                type="submit"
                className="order-primary"
                disabled={
                  saving ||
                  (!pendingRequest &&
                    (!customerId ||
                     !serviceId ||
                     weightNumber <= 0))
                }
              >
                {t(saving ? 'creating' : pendingRequest ? 'retry' : 'createOrder')}
              </button>

            </form>

          </section>
        </div>
      )}

    </div>
  )
}

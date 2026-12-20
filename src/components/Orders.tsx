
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
      setError('Unable to load order data.')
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

  const weightNumber = Number(weight)

  const totalAmount = Math.round(
    Math.max(0, weightNumber || 0) *
    (selectedService?.price_per_kg || 0)
  )

  function customerName(id: string) {
    return customers.find(
      customer => customer.id === id
    )?.full_name || 'Unknown customer'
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
          'Please select a customer and service.'
        )
        return
      }

      if (
        !/^\d+(\.\d{1,3})?$/.test(weight) ||
        !Number.isFinite(weightNumber) ||
        weightNumber <= 0 ||
        weightNumber > 99999.999
      ) {
        setFormError(
          'Enter a valid weight with up to 3 decimal places.'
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
        setFormError(
          error.message +
          ' — Retry the same request or verify order history before leaving.'
        )
        return
      }

      if (!data) {
        setFormError(
          'Order confirmation unavailable. Retry the same request.'
        )
        return
      }

      setPendingRequest(null)
      setShowForm(false)
      setSuccess('Laundry order created successfully.')

      await loadData()
    } catch {
      setFormError(
        'Connection interrupted. Retry to avoid creating a duplicate order.'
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
      order.workflow_status,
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
          <h2>Laundry Orders</h2>
          <p>Manage laundry transactions.</p>
        </div>

        <button
          className="order-primary"
          onClick={openOrderForm}
          disabled={loading || !!error}
        >
          <Plus size={18} />
          New Order
        </button>
      </div>

      <div className="order-stats">
        {[
          ['Visible Orders', orders.length],
          ['Active Orders', activeOrders.length],
          ['Unpaid Orders', unpaidOrders.length],
        ].map(([label, value]) => (
          <div
            className="order-stat-card"
            key={label}
          >
            <p>{label}</p>
            <h2>{loading || error ? '—' : value}</h2>
          </div>
        ))}
      </div>

      {error && (
        <div className="error-message">{error}</div>
      )}

      {success && (
        <div className="order-success">{success}</div>
      )}

      <section className="order-table-card">

        <div className="order-search-row">
          <div className="order-search">
            <Search size={19} />

            <input
              placeholder="Search order or customer..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>

          <button
            className="order-refresh"
            onClick={loadData}
            disabled={loading}
            aria-label="Refresh orders"
          >
            <RefreshCw size={18} />
          </button>
        </div>

        {loading ? (
          <div className="order-empty">
            Loading orders...
          </div>
        ) : error ? (
          <div className="order-empty">
            Unable to display orders.
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="order-empty">
            <ClipboardList size={42} />
            <h3>No matching orders</h3>
            <p>Create a new laundry order to get started.</p>
          </div>
        ) : (
          <div className="order-table-scroll">
            <table className="order-table">
              <thead>
                <tr>
                  <th>Order Number</th>
                  <th>Customer</th>
                  <th>Service</th>
                  <th>Weight</th>
                  <th>Total</th>
                  <th>Payment</th>
                  <th>Workflow</th>
                  <th>Date</th>
                </tr>
              </thead>

              <tbody>
                {filteredOrders.map(order => (
                  <tr key={order.id}>
                    <td>
                      <strong>{order.order_number}</strong>
                    </td>

                    <td>{customerName(order.customer_id)}</td>

                    <td>{order.service_name}</td>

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
                        {order.payment_status === 'PAID_PUBLISHED'
                          ? 'Paid'
                          : 'Unpaid'}
                      </span>
                    </td>

                    <td>
                      <span className="order-stage">
                        {order.workflow_status}
                      </span>
                    </td>

                    <td>
                      {new Date(
                        order.created_at
                      ).toLocaleDateString('en-GB', {
                        timeZone: 'Asia/Makassar',
                      })}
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
              <h2 id="order-form-title">
                Create Laundry Order
              </h2>

              <button
                className="order-close"
                disabled={saving}
                aria-label="Close"
                onClick={() => {
                  if (
                    pendingRequest &&
                    !window.confirm(
                      'Order confirmation is pending. Check order history before creating another order. Close anyway?'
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

              <label>Search Customer</label>

              <input
                placeholder="Customer name or WhatsApp"
                value={customerSearch}
                disabled={formLocked}
                onChange={e =>
                  setCustomerSearch(e.target.value)
                }
              />

              <label htmlFor="order-customer">
                Select Customer *
              </label>

              <select
                id="order-customer"
                value={customerId}
                disabled={formLocked}
                onChange={e =>
                  setCustomerId(e.target.value)
                }
                required
              >
                <option value="">
                  Choose customer
                </option>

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
                <p className="order-hint">
                  Register a customer in the Customers
                  menu before creating an order.
                </p>
              )}

              <label htmlFor="order-service">
                Laundry Service *
              </label>

              <select
                id="order-service"
                value={serviceId}
                disabled={formLocked}
                onChange={e =>
                  setServiceId(e.target.value)
                }
                required
              >
                <option value="">
                  Choose service
                </option>

                {services.map(service => (
                  <option
                    key={service.id}
                    value={service.id}
                  >
                    {service.service_name} — {rupiah(service.price_per_kg)}/kg
                  </option>
                ))}
              </select>

              <label htmlFor="order-weight">
                Laundry Weight (kg) *
              </label>

              <input
                id="order-weight"
                type="number"
                min="0.001"
                max="99999.999"
                step="0.001"
                placeholder="Example: 3.5"
                value={weight}
                disabled={formLocked}
                onChange={e => setWeight(e.target.value)}
                required
              />

              <label htmlFor="order-notes">
                Special Instructions
              </label>

              <textarea
                id="order-notes"
                rows={3}
                placeholder="Additional laundry instructions..."
                value={notes}
                disabled={formLocked}
                onChange={e => setNotes(e.target.value)}
              />

              <div className="order-calculation">

                <div>
                  <span>Price per kg</span>
                  <strong>
                    {rupiah(
                      selectedService?.price_per_kg || 0
                    )}
                  </strong>
                </div>

                <div>
                  <span>Weight</span>
                  <strong>{weightNumber || 0} kg</strong>
                </div>

                <div className="order-total">
                  <span>Estimated Total</span>
                  <strong>{rupiah(totalAmount)}</strong>
                </div>

                <small>
                  Final price is calculated by the database.
                </small>

              </div>

              {formError && (
                <div className="error-message">
                  {formError}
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
                {saving
                  ? 'Creating order...'
                  : pendingRequest
                    ? 'Retry Same Order'
                    : 'Create Laundry Order'}
              </button>

            </form>

          </section>
        </div>
      )}

    </div>
  )
}

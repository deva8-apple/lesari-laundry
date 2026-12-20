
import { useState, useEffect } from 'react'
import type { FormEvent } from 'react'
import {
  Users,
  UserPlus,
  Search,
  X,
  RefreshCw,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import './Customers.css'

type Customer = {
  id: string
  full_name: string
  whatsapp_e164: string
  address: string | null
  acquisition_source: string
  acquisition_details: string | null
  created_at: string
}

const sources = [
  { value: 'GOOGLE', label: 'Google Search / Maps' },
  { value: 'SOCIAL_MEDIA', label: 'Social Media' },
  { value: 'FRIEND_FAMILY', label: 'Friend / Family' },
  { value: 'SIGNBOARD', label: 'Signboard / Billboard' },
  { value: 'PASSING_BY', label: 'Passing By' },
  { value: 'FLYERS', label: 'Flyers' },
  { value: 'ACCOMMODATION_REFERRAL', label: 'Hotel / Villa / Kos Referral' },
  { value: 'DELIVERY_APP', label: 'Grab / Gojek / Other Apps' },
  { value: 'OTHER', label: 'Other' },
]

function normalizePhone(value: string) {
  let phone = value.trim().replace(/[\s()-]/g, '')

  if (phone.startsWith('0')) {
    phone = '+62' + phone.slice(1)
  } else if (phone.startsWith('62')) {
    phone = '+' + phone
  }

  return phone
}

export default function Customers() {
  const [customers, setCustomers] = useState<Customer[]>([])
  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [formError, setFormError] = useState('')
  const [success, setSuccess] = useState('')

  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [source, setSource] = useState('')
  const [details, setDetails] = useState('')

  async function loadCustomers() {
    setLoading(true)
    setError('')

    try {
      const allCustomers: Customer[] = []
      const pageSize = 500
      let offset = 0

      while (true) {
        const { data, error } = await supabase
          .from('customers')
          .select(`
            id,
            full_name,
            whatsapp_e164,
            address,
            acquisition_source,
            acquisition_details,
            created_at
          `)
          .order('created_at', { ascending: false })
          .order('id', { ascending: false })
          .range(offset, offset + pageSize - 1)

        if (error) throw error

        allCustomers.push(...(data || []))

        if (!data || data.length < pageSize) break

        offset += pageSize
      }

      setCustomers(allCustomers)
    } catch {
      setError('Unable to load customers. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadCustomers()
  }, [])

  function resetForm() {
    setFullName('')
    setPhone('')
    setAddress('')
    setSource('')
    setDetails('')
    setFormError('')
  }

  async function registerCustomer(
    e: FormEvent<HTMLFormElement>
  ) {
    e.preventDefault()

    if (saving) return

    setFormError('')
    setSuccess('')

    const normalizedPhone = normalizePhone(phone)

    if (!fullName.trim()) {
      setFormError('Please enter the customer name.')
      return
    }

    if (!/^\+[1-9]\d{7,14}$/.test(normalizedPhone)) {
      setFormError('Please enter a valid international WhatsApp number.')
      return
    }

    if (!source) {
      setFormError('Please select an acquisition source.')
      return
    }

    setSaving(true)

    try {
      const { error } = await supabase
        .from('customers')
        .insert({
          full_name: fullName.trim(),
          whatsapp_e164: normalizedPhone,
          address: address.trim() || null,
          acquisition_source: source,
          acquisition_details: details.trim() || null,
        })

      if (error) {
        if (error.code === '23505') {
          setFormError(
            'This WhatsApp number is already registered.'
          )
        } else {
          setFormError(
            'Registration failed: ' + error.message
          )
        }

        return
      }

      setSuccess('Customer registered successfully.')
      resetForm()
      setShowForm(false)

      await loadCustomers()
    } catch {
      setFormError(
        'Connection failed. Please check whether the customer was saved before retrying.'
      )
    } finally {
      setSaving(false)
    }
  }

  const searchTerm = search.toLowerCase().trim()
  const phoneSearch = normalizePhone(search)

  const filteredCustomers = customers.filter(customer =>
    customer.full_name.toLowerCase().includes(searchTerm) ||
    customer.whatsapp_e164.includes(searchTerm) ||
    customer.whatsapp_e164.includes(phoneSearch)
  )

  const currentMonth = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Makassar',
    year: 'numeric',
    month: '2-digit',
  })

  const newCustomers = customers.filter(customer =>
    currentMonth.format(new Date(customer.created_at)) ===
    currentMonth.format(new Date())
  ).length

  function sourceLabel(value: string) {
    return sources.find(item => item.value === value)?.label
      || value
  }

  return (
    <div className="customers-page">

      <div className="customers-toolbar">
        <div>
          <h2>Customer Database</h2>
          <p>Manage Lesari Laundry customers.</p>
        </div>

        <button
          className="customer-add-button"
          onClick={() => {
            resetForm()
            setSuccess('')
            setShowForm(true)
          }}
        >
          <UserPlus size={18} />
          New Customer
        </button>
      </div>

      <div className="customer-stats">
        <div className="customer-stat-card">
          <Users size={24} />
          <p>Total Customers</p>
          <h2>{loading || error ? '—' : customers.length}</h2>
        </div>

        <div className="customer-stat-card">
          <UserPlus size={24} />
          <p>Registered This Month</p>
          <h2>{loading || error ? '—' : newCustomers}</h2>
        </div>

        <div className="customer-stat-card">
          <RefreshCw size={24} />
          <p>Repeat Customers</p>
          <h2>—</h2>
          <small>Awaiting order data</small>
        </div>
      </div>

      {error && (
        <div className="error-message">{error}</div>
      )}

      {success && (
        <div className="customer-success">{success}</div>
      )}

      <section className="customer-table-card">

        <div className="customer-search-row">
          <div className="customer-search">
            <Search size={19} />

            <input
              placeholder="Search name or WhatsApp..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>

          <button
            className="customer-refresh"
            onClick={loadCustomers}
            disabled={loading}
            aria-label="Refresh customers"
          >
            <RefreshCw size={18} />
          </button>
        </div>

        {loading ? (
          <div className="customer-empty">
            Loading customers...
          </div>
        ) : error ? (
          <div className="customer-empty">
            Customer data could not be loaded.
          </div>
        ) : filteredCustomers.length === 0 ? (
          <div className="customer-empty">
            <Users size={40} />

            <h3>
              {search
                ? 'No matching customers'
                : 'No customers registered yet'}
            </h3>

            <p>
              {search
                ? 'Try another name or phone number.'
                : 'Register your first customer to get started.'}
            </p>
          </div>
        ) : (
          <div className="customer-table-scroll">
            <table className="customer-table">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>WhatsApp</th>
                  <th>Address</th>
                  <th>Acquisition Source</th>
                  <th>Registered</th>
                </tr>
              </thead>

              <tbody>
                {filteredCustomers.map(customer => (
                  <tr key={customer.id}>
                    <td>
                      <strong>{customer.full_name}</strong>
                    </td>

                    <td>
                      <a
                        href={`https://wa.me/${customer.whatsapp_e164.slice(1)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {customer.whatsapp_e164}
                      </a>
                    </td>

                    <td>{customer.address || '—'}</td>

                    <td>
                      {sourceLabel(customer.acquisition_source)}
                      {customer.acquisition_details && (
                        <small>
                          {customer.acquisition_details}
                        </small>
                      )}
                    </td>

                    <td>
                      {new Date(
                        customer.created_at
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
        <div className="customer-modal-overlay">
          <section
            className="customer-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="customer-form-title"
          >

            <div className="customer-modal-header">
              <h2 id="customer-form-title">
                Register Customer
              </h2>

              <button
                className="customer-close"
                onClick={() => setShowForm(false)}
                disabled={saving}
                aria-label="Close"
              >
                <X size={22} />
              </button>
            </div>

            <form onSubmit={registerCustomer}>

              <label htmlFor="customer-name">
                Full Name *
              </label>

              <input
                id="customer-name"
                placeholder="Enter customer name"
                value={fullName}
                onChange={e => setFullName(e.target.value)}
                required
              />

              <label htmlFor="customer-phone">
                WhatsApp Number *
              </label>

              <input
                id="customer-phone"
                type="tel"
                placeholder="081234567890"
                value={phone}
                onChange={e => setPhone(e.target.value)}
                required
              />

              <label htmlFor="customer-address">
                Address
              </label>

              <textarea
                id="customer-address"
                placeholder="Enter customer address"
                value={address}
                onChange={e => setAddress(e.target.value)}
                rows={3}
              />

              <label htmlFor="customer-source">
                How did you hear about us? *
              </label>

              <select
                id="customer-source"
                value={source}
                onChange={e => setSource(e.target.value)}
                required
              >
                <option value="">Select source</option>

                {sources.map(item => (
                  <option
                    key={item.value}
                    value={item.value}
                  >
                    {item.label}
                  </option>
                ))}
              </select>

              <label htmlFor="customer-details">
                Additional Details
              </label>

              <input
                id="customer-details"
                placeholder="Referral name, location, etc."
                value={details}
                onChange={e => setDetails(e.target.value)}
              />

              {formError && (
                <div className="error-message">
                  {formError}
                </div>
              )}

              <button
                type="submit"
                className="customer-add-button"
                disabled={saving}
              >
                {saving
                  ? 'Registering...'
                  : 'Register Customer'}
              </button>

            </form>

          </section>
        </div>
      )}

    </div>
  )
}

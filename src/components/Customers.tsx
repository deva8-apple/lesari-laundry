import { useState, useEffect, useRef } from 'react'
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
import { useTranslation } from 'react-i18next'
import i18n from '../i18n'

// Customer-specific translations use the same language setting as Dashboard.
const english = {
  "title": "Customer Database",
  "description": "Manage Lesari Laundry customers.",
  "newCustomer": "New Customer",
  "total": "Total Customers",
  "registeredMonth": "Registered This Month",
  "repeat": "Repeat Customers",
  "awaitingOrders": "Awaiting order data",
  "search": "Search name or WhatsApp...",
  "refresh": "Refresh customers",
  "loading": "Loading customers...",
  "loadDisplayError": "Customer data could not be loaded.",
  "noMatch": "No matching customers",
  "noCustomers": "No customers registered yet",
  "searchHint": "Try another name or phone number.",
  "registerHint": "Register your first customer to get started.",
  "customer": "Customer",
  "whatsapp": "WhatsApp",
  "address": "Address",
  "acquisition": "Acquisition Source",
  "registered": "Registered",
  "register": "Register Customer",
  "close": "Close",
  "fullName": "Full Name *",
  "namePlaceholder": "Enter customer name",
  "phone": "WhatsApp Number *",
  "phoneHint": "Use 08… or +62… for Indonesia; include the country code for other countries. Format validation does not verify WhatsApp registration.",
  "addressPlaceholder": "Enter customer address",
  "hearAbout": "How did you hear about us? *",
  "chooseSource": "Select source",
  "details": "Additional Details",
  "detailsPlaceholder": "Referral name, location, etc.",
  "signboardDetails": "Off-site sign or billboard location (optional)",
  "otherDetails": "Describe the source (optional)",
  "saving": "Registering...",
  "errorLoad": "Unable to load customers. Please try again.",
  "errorName": "Please enter the customer name.",
  "errorPhone": "Please enter a valid international WhatsApp number.",
  "errorSource": "Please select an acquisition source.",
  "errorDuplicate": "This WhatsApp number is already registered.",
  "errorRegister": "Registration failed. Check the data and try again.",
  "errorConnection": "Connection failed. Please check whether the customer was saved before retrying.",
  "success": "Customer registered successfully.",
  "source.GOOGLE": "Google Search / Maps",
  "source.SOCIAL_MEDIA": "Social Media (Instagram / TikTok / Facebook)",
  "source.FRIEND_FAMILY": "Friend / Family",
  "source.SIGNBOARD": "Signboard / Billboard",
  "source.PASSING_BY": "Passing by",
  "source.FLYERS": "Flyers / Local Promotion",
  "source.ACCOMMODATION_REFERRAL": "Hotel / Villa / Kos Referral",
  "source.DELIVERY_APP": "Grab / Gojek / Other Apps",
  "source.OTHER": "Other",
  "sourceForm.SIGNBOARD": "Off-site Sign / Billboard",
  "sourceForm.PASSING_BY": "Passing by the Shop / Storefront Sign"
}

const indonesian: Record<keyof typeof english, string> = {
  "title": "Data Pelanggan",
  "description": "Kelola data pelanggan Lesari Laundry.",
  "newCustomer": "Pelanggan Baru",
  "total": "Total Pelanggan",
  "registeredMonth": "Pelanggan Baru Bulan Ini",
  "repeat": "Pelanggan Berulang",
  "awaitingOrders": "Menunggu data pesanan",
  "search": "Cari nama atau nomor WhatsApp...",
  "refresh": "Muat ulang pelanggan",
  "loading": "Memuat data pelanggan...",
  "loadDisplayError": "Data pelanggan tidak dapat ditampilkan.",
  "noMatch": "Pelanggan tidak ditemukan",
  "noCustomers": "Belum ada pelanggan terdaftar",
  "searchHint": "Coba nama atau nomor HP lainnya.",
  "registerHint": "Daftarkan pelanggan pertama untuk memulai.",
  "customer": "Pelanggan",
  "whatsapp": "WhatsApp",
  "address": "Alamat",
  "acquisition": "Sumber Informasi",
  "registered": "Tanggal Registrasi",
  "register": "Daftarkan Pelanggan",
  "close": "Tutup",
  "fullName": "Nama Lengkap *",
  "namePlaceholder": "Masukkan nama pelanggan",
  "phone": "Nomor WhatsApp *",
  "phoneHint": "Gunakan 08… atau +62… untuk Indonesia; nomor luar negeri gunakan kode negara. Pemeriksaan format belum memastikan nomor terdaftar di WhatsApp.",
  "addressPlaceholder": "Masukkan alamat pelanggan",
  "hearAbout": "Dari mana Anda mengetahui Lesari Laundry? *",
  "chooseSource": "Pilih sumber informasi",
  "details": "Keterangan Tambahan",
  "detailsPlaceholder": "Nama pemberi rekomendasi, lokasi, dll.",
  "signboardDetails": "Lokasi plang atau billboard di luar toko (opsional)",
  "otherDetails": "Jelaskan sumber informasi (opsional)",
  "saving": "Mendaftarkan...",
  "errorLoad": "Data pelanggan gagal dimuat. Tekan Muat ulang untuk mencoba lagi.",
  "errorName": "Masukkan nama pelanggan.",
  "errorPhone": "Masukkan nomor WhatsApp dengan format yang valid, termasuk kode negara.",
  "errorSource": "Pilih sumber informasi terlebih dahulu.",
  "errorDuplicate": "Nomor WhatsApp ini sudah terdaftar. Cari pelanggan yang sudah ada.",
  "errorRegister": "Registrasi gagal. Periksa data dan coba lagi.",
  "errorConnection": "Koneksi gagal. Periksa apakah pelanggan sudah tersimpan sebelum mencoba lagi.",
  "success": "Pelanggan berhasil didaftarkan.",
  "source.GOOGLE": "Google Search / Google Maps",
  "source.SOCIAL_MEDIA": "Media Sosial (Instagram / TikTok / Facebook)",
  "source.FRIEND_FAMILY": "Teman / Keluarga",
  "source.SIGNBOARD": "Plang / Billboard",
  "source.PASSING_BY": "Lewat Depan Toko",
  "source.FLYERS": "Brosur / Flyer / Promo Lokal",
  "source.ACCOMMODATION_REFERRAL": "Rekomendasi Hotel / Villa / Kos",
  "source.DELIVERY_APP": "Grab / Gojek / Aplikasi Lain",
  "source.OTHER": "Lainnya",
  "sourceForm.SIGNBOARD": "Plang / Billboard di Luar Lokasi Toko",
  "sourceForm.PASSING_BY": "Lewat Depan Toko / Melihat Plang Toko"
}

i18n.addResourceBundle('en', 'customers', english, true, true)
i18n.addResourceBundle('id', 'customers', indonesian, true, true)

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
  { value: 'GOOGLE' },
  { value: 'SOCIAL_MEDIA' },
  { value: 'FRIEND_FAMILY' },
  { value: 'SIGNBOARD' },
  { value: 'PASSING_BY' },
  { value: 'FLYERS' },
  { value: 'ACCOMMODATION_REFERRAL' },
  { value: 'DELIVERY_APP' },
  { value: 'OTHER' },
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
  const { t, i18n: language } = useTranslation('customers')
  const savingRef = useRef(false)
  const localizedDate = (value: string) =>
    new Date(value).toLocaleDateString(
      language.resolvedLanguage === 'id' ? 'id-ID' : 'en-GB',
      { timeZone: 'Asia/Makassar' }
    )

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
      setError('errorLoad')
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

    if (savingRef.current) return

    setFormError('')
    setSuccess('')

    const normalizedPhone = normalizePhone(phone)

    if (!fullName.trim()) {
      setFormError('errorName')
      return
    }

    if (!/^\+[1-9]\d{7,14}$/.test(normalizedPhone)) {
      setFormError('errorPhone')
      return
    }

    if (!source) {
      setFormError('errorSource')
      return
    }

    savingRef.current = true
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
          setFormError('errorDuplicate')
        } else {
          console.warn('[Lesari Customers] registration failed', { code: error.code, message: error.message })
          setFormError('errorRegister')
        }

        return
      }

      setSuccess('success')
      resetForm()
      setShowForm(false)

      await loadCustomers()
    } catch {
      setFormError('errorConnection')
    } finally {
      savingRef.current = false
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
    return t('source.' + value, { defaultValue: value })
  }

  return (
    <div className="customers-page">

      <div className="customers-toolbar">
        <div>
          <h2>{t('title')}</h2>
          <p>{t('description')}</p>
        </div>

        <button
          className="customer-add-button"
          disabled={saving}
          onClick={() => {
            resetForm()
            setSuccess('')
            setShowForm(true)
          }}
        >
          <UserPlus size={18} />
          {t('newCustomer')}
        </button>
      </div>

      <div className="customer-stats">
        <div className="customer-stat-card">
          <Users size={24} />
          <p>{t('total')}</p>
          <h2>{loading || error ? '—' : customers.length}</h2>
        </div>

        <div className="customer-stat-card">
          <UserPlus size={24} />
          <p>{t('registeredMonth')}</p>
          <h2>{loading || error ? '—' : newCustomers}</h2>
        </div>

        <div className="customer-stat-card">
          <RefreshCw size={24} />
          <p>{t('repeat')}</p>
          <h2>—</h2>
          <small>{t('awaitingOrders')}</small>
        </div>
      </div>

      {error && (
        <div className="error-message">{t(error)}</div>
      )}

      {success && (
        <div className="customer-success">{t(success)}</div>
      )}

      <section className="customer-table-card">

        <div className="customer-search-row">
          <div className="customer-search">
            <Search size={19} />

            <input
              aria-label={t('search')}
              placeholder={t('search')}
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>

          <button
            className="customer-refresh"
            onClick={loadCustomers}
            disabled={loading}
            aria-label={t('refresh')}
          >
            <RefreshCw size={18} />
          </button>
        </div>

        {loading ? (
          <div className="customer-empty">{t('loading')}</div>
        ) : error ? (
          <div className="customer-empty">{t('loadDisplayError')}</div>
        ) : filteredCustomers.length === 0 ? (
          <div className="customer-empty">
            <Users size={40} />

            <h3>
              {t(search ? 'noMatch' : 'noCustomers')}
            </h3>

            <p>
              {t(search ? 'searchHint' : 'registerHint')}
            </p>
          </div>
        ) : (
          <div className="customer-table-scroll">
            <table className="customer-table">
              <thead>
                <tr>
                  <th>{t('customer')}</th>
                  <th>{t('whatsapp')}</th>
                  <th>{t('address')}</th>
                  <th>{t('acquisition')}</th>
                  <th>{t('registered')}</th>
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
                      {localizedDate(customer.created_at)}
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
              <h2 id="customer-form-title">{t('register')}</h2>

              <button
                className="customer-close"
                onClick={() => setShowForm(false)}
                disabled={saving}
                aria-label={t('close')}
              >
                <X size={22} />
              </button>
            </div>

            <form onSubmit={registerCustomer}>

              <label htmlFor="customer-name">{t('fullName')}</label>

              <input
                id="customer-name"
                placeholder={t('namePlaceholder')}
                value={fullName}
                disabled={saving}
                onChange={e => setFullName(e.target.value)}
                required
              />

              <label htmlFor="customer-phone">{t('phone')}</label>

              <input
                id="customer-phone"
                type="tel"
                autoComplete="tel"
                aria-describedby="customer-phone-hint"
                placeholder="081234567890"
                value={phone}
                disabled={saving}
                onChange={e => setPhone(e.target.value)}
                required
              />

              <small id="customer-phone-hint" style={{ display: 'block', color: '#64748B', marginBottom: 8 }}>
                {t('phoneHint')}
              </small>

              <label htmlFor="customer-address">{t('address')}</label>

              <textarea
                id="customer-address"
                placeholder={t('addressPlaceholder')}
                value={address}
                disabled={saving}
                onChange={e => setAddress(e.target.value)}
                rows={3}
              />

              <label htmlFor="customer-source">{t('hearAbout')}</label>

              <select
                id="customer-source"
                value={source}
                disabled={saving}
                onChange={e => setSource(e.target.value)}
                required
              >
                <option value="">{t('chooseSource')}</option>

                {sources.map(item => (
                  <option
                    key={item.value}
                    value={item.value}
                  >
                    {t('sourceForm.' + item.value, { defaultValue: sourceLabel(item.value) })}
                  </option>
                ))}
              </select>

              <label htmlFor="customer-details">{t('details')}</label>

              <input
                id="customer-details"
                placeholder={t(
                  source === 'SIGNBOARD' ? 'signboardDetails'
                    : source === 'OTHER' ? 'otherDetails'
                    : 'detailsPlaceholder'
                )}
                value={details}
                disabled={saving}
                onChange={e => setDetails(e.target.value)}
              />

              {formError && (
                <div className="error-message">
                  {t(formError)}
                </div>
              )}

              <button
                type="submit"
                className="customer-add-button"
                disabled={saving}
              >
                {t(saving ? 'saving' : 'register')}
              </button>

            </form>

          </section>
        </div>
      )}

    </div>
  )
}

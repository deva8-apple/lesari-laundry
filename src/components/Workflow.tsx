import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Search, RefreshCw, Clock, PackageCheck, ChevronRight, X, Undo2, History, ArrowLeftRight } from 'lucide-react'
import { supabase } from '../lib/supabase'
import './Workflow.css'
import { useTranslation } from 'react-i18next'
import LanguageSwitcher from './LanguageSwitcher'

type Stage = 'ALL' | 'WAITING' | 'WASHING' | 'DRYING' | 'IRONING' | 'READY'
type Age = 'all' | '0-3' | '4-7' | '8-14' | '15-30' | '31+' | 'unknown'
type Card = {
  order_id: string
  order_number: string
  customer_id: string
  customer_name: string
  phone_last4: string
  service_code: string
  service_name: string
  weight_kg: number
  workflow_status: string
  payment_status: string
  created_at: string
  ready_at: string | null
  collected_at: string | null
  delivered_at: string | null
  notes: string | null
  waiting_days: number | null
  aging_bucket: Age | null
  next_stage: string | null
  open_batch_id: string | null
  batch_number: string | null
  batch_count: number | null
  workflow_revision: number
}
type Detail = Card & {
  total_amount: number
  outstanding_amount: number | null
}
type CustomerMatch = { id: string; full_name: string; phone_last4: string }
type Summary = Record<Exclude<Stage, 'ALL'> | Exclude<Age, 'all'> | 'ready_kg', number>
type Target = { customerId: string | null; orderNumber: string | null; label: string }
type PendingBulk = { key: string; requestId: string }
type AdvanceInput = { order_id: string; expected_status: string; expected_revision: number }
type UndoInfo = { action_id: string; count: number; undo_until: string; undone_at: string | null; server_now: string }
type UndoState = { actionId: string; count: number; deadline: number }
type Activity = {
  id: string; from_stage: string; to_stage: string; event_type: string;
  reason: string | null; occurred_at: string; actor_name: string
}
type ActivityData = { events: Activity[]; correction_targets: string[]; workflow_revision: number }
const ACTIVITY_SIZE = 30
const PAGE_SIZE = 40
const HISTORY_SIZE = 20

const stages: Exclude<Stage, 'ALL'>[] = ['WAITING', 'WASHING', 'DRYING', 'IRONING', 'READY']
const ages: Exclude<Age,'all'>[] = ['0-3','4-7','8-14','15-30','31+','unknown']
const reasonKeys: Record<string,string> = {
  'Incorrect order selected': 'reason.incorrect',
  'Accidentally advanced': 'reason.accidental',
  'Rewash required': 'reason.rewash',
  'Quality control issue': 'reason.quality',
  'Other': 'reason.other',
  'Instant undo': 'reason.undo',
}
type Message = { key: string; values?: Record<string,string|number>; hint?: string }
const msg = (key: string, values?: Record<string,string|number>, hint?: string): Message => ({key,values,hint})
const rp = (amount: number) => new Intl.NumberFormat('id-ID', {
  style: 'currency', currency: 'IDR', maximumFractionDigits: 0,
}).format(amount)
const isPaid = (row: Card) => row.payment_status === 'PAID_PUBLISHED'
const knownErrors: Record<string,string> = {
  "Collected or delivered orders cannot be changed here.": "error.collected",
  "This order belongs to an open legacy batch.": "error.legacyBatch",
  "Select valid orders.": "error.invalidSelection",
  "Select 1 to 50 orders.": "error.selectLimit",
  "Invalid selection or missing revision. Refresh first.": "error.revision",
  "Duplicate order ID.": "error.duplicate",
  "Request ID conflict": "error.requestConflict",
  "Order not found.": "error.notFound",
  "An order changed. Refresh first; no selected orders were advanced.": "error.changed",
  "No valid next stage.": "error.nextStage",
  "Undo action not found or not yours.": "error.undoMissing",
  "Only your latest advance is eligible for instant undo.": "error.latestOnly",
  "The 30-second undo window has expired. Use manual correction.": "error.undoExpired",
  "Order missing; no changes restored.": "error.undoOrderMissing",
  "An affected order has changed. No orders were undone; use manual correction.": "error.undoChanged",
  "Action membership is inconsistent.": "error.inconsistent",
  "Undo expired while checking orders. Use manual correction.": "error.undoCheckExpired",
  "Enter a correction reason (3 to 500 characters).": "error.reasonLength",
  "Order changed. Reopen details before correcting.": "error.correctChanged",
  "Choose an earlier valid stage for this service.": "error.invalidStage",
  "Admin can correct only one stage backward; ask the owner for more.": "error.adminLimit",
  "Invalid activity cursor.": "error.cursor",
  "Advance confirmation unavailable. Check the refreshed orders.": "error.confirmation",
  "This request was already undone. Select the current orders again.": "error.alreadyUndone"
}
const errorText = (error: unknown, hint?: string): Message => {
  const message = error && typeof error === 'object' && 'message' in error
    && typeof error.message === 'string' ? error.message : ''
  return msg(knownErrors[message] || (message ? 'error.generic' : 'error.connection'), undefined, hint)
}

export default function Workflow() {
  const { t, i18n } = useTranslation()
  const stageName = (value: string) => t('stage.'+value,{defaultValue:value})
  const serviceName = (row: Card) => t('service.'+row.service_code,{defaultValue:row.service_name})
  const dateTime = (value: string | null) => value
    ? new Intl.DateTimeFormat(i18n.resolvedLanguage === 'id' ? 'id-ID' : 'en-GB', {
      timeZone: 'Asia/Makassar', dateStyle: 'medium', timeStyle: 'short',
    }).format(new Date(value)) + ' WITA' : '—'
  const renderMessage = (message: Message) => {
    const values = {...message.values}
    if (typeof values.stage === 'string') values.stage = stageName(values.stage)
    return t(message.key,values) + (message.hint ? ' '+t(message.hint) : '')
  }
  // Stored operational notes remain in their original language. Translate the
  // known preset prefix only, leaving the free-text note intact.
  const reasonLabel = (value: string) => {
    const key = Object.keys(reasonKeys).find(r => value===r || value.startsWith(r+': '))
    return key ? t(reasonKeys[key])+value.slice(key.length) : value
  }
  const [mode, setMode] = useState<'active' | 'history'>('active')
  const [stage, setStage] = useState<Stage>('ALL')
  const [age, setAge] = useState<Age>('all')
  const [search, setSearch] = useState('')
  const [activeQuery, setActiveQuery] = useState('')
  const [offset, setOffset] = useState(0)
  const [rows, setRows] = useState<Card[]>([])
  const [summary, setSummary] = useState<Summary | null>(null)
  const [loading, setLoading] = useState(true)
  const [refresh, setRefresh] = useState(0)
  const [error, setError] = useState<Message | null>(null)
  const [actionMessage, setActionMessage] = useState<Message | null>(null)
  const [actionError, setActionError] = useState<Message | null>(null)
  const [busy, setBusy] = useState(false)
  const [selected, setSelected] = useState<string[]>([])
  const mutation = useRef(false)
  const pendingBulk = useRef<PendingBulk | null>(null)
  const [undo, setUndo] = useState<UndoState | null>(null)
  const [undoSeconds, setUndoSeconds] = useState(0)
  const undoSequence = useRef(0)

  function acceptUndo(data: UndoInfo | null, started: number) {
    if (!data || data.undone_at || !data.undo_until) {
      setUndo(null); setUndoSeconds(0); return
    }
    // Use server-reported remaining time, conservatively subtract round-trip.
    // The database independently enforces the real 30-second deadline.
    const remaining = Math.max(0, Date.parse(data.undo_until) - Date.parse(data.server_now)
      - Math.max(0, Date.now() - started))
    if (!Number.isFinite(remaining) || remaining <= 0) {
      setUndo(null); setUndoSeconds(0); return
    }
    setUndo({ actionId: data.action_id, count: data.count, deadline: Date.now() + remaining })
    setUndoSeconds(Math.ceil(remaining/1000))
  }

  useEffect(() => {
    const seq = ++undoSequence.current
    const started = Date.now()
    async function restoreUndo() {
      try {
        const result = await supabase.rpc('get_recent_workflow_undo')
        if (seq !== undoSequence.current || result.error) return
        acceptUndo(result.data as UndoInfo | null, started)
      } catch { /* No undo banner if the recovery request fails. */ }
    }
    void restoreUndo()
    return () => { undoSequence.current++ }
  }, [])

  useEffect(() => {
    if (!undo) return
    function tick() {
      const seconds = Math.max(0,Math.ceil((undo!.deadline-Date.now())/1000))
      setUndoSeconds(seconds)
      if (seconds === 0) setUndo(null)
    }
    tick()
    const timer = window.setInterval(tick, 250)
    return () => window.clearInterval(timer)
  }, [undo])

  const [historySearch, setHistorySearch] = useState('')
  const [matches, setMatches] = useState<CustomerMatch[]>([])
  const [target, setTarget] = useState<Target | null>(null)
  const [history, setHistory] = useState<Card[]>([])
  const [historyBusy, setHistoryBusy] = useState(false)
  const [historyError, setHistoryError] = useState<Message | null>(null)
  const [historyMessage, setHistoryMessage] = useState<Message | null>(null)
  const [hasMoreHistory, setHasMoreHistory] = useState(false)
  const historySequence = useRef(0)

  const [detail, setDetail] = useState<Detail | null>(null)
  const [detailOpen, setDetailOpen] = useState(false)
  const [detailBusy, setDetailBusy] = useState(false)
  const [detailError, setDetailError] = useState<Message | null>(null)
  const detailSequence = useRef(0)
  const [activity, setActivity] = useState<Activity[]>([])
  const [activityBusy, setActivityBusy] = useState(false)
  const [activityError, setActivityError] = useState<Message | null>(null)
  const [activityMore, setActivityMore] = useState(false)
  const [correctionTargets, setCorrectionTargets] = useState<string[]>([])
  const [correctStage, setCorrectStage] = useState('')
  const [correctReason, setCorrectReason] = useState('')
  const [correctNote, setCorrectNote] = useState('')
  const [correctSaving, setCorrectSaving] = useState(false)
  const [correctError, setCorrectError] = useState<Message | null>(null)
  const [correctSuccess, setCorrectSuccess] = useState<Message | null>(null)

  // Refreshing automatically clears selection so stale rows cannot be submitted.
  // Ignore responses from an old filter if the user switches stages mid-request.
  useEffect(() => {
    if (mode !== 'active') return
    let cancelled = false
    async function load() {
      setLoading(true); setError(null); setSelected([])
      try {
        const [cards, stats] = await Promise.all([
          supabase.rpc('list_workflow_orders', {
            p_stage: stage, p_query: activeQuery, p_age: age, p_offset: offset,
          }),
          supabase.rpc('get_workflow_summary'),
        ])
        if (cards.error) throw cards.error
        if (stats.error) throw stats.error
        if (!cancelled) {
          setRows((cards.data || []) as Card[])
          setSummary(stats.data as Summary)
        }
      } catch (err) {
        if (!cancelled) {
          setRows([]); setSummary(null)
          setError(errorText(err))
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => { cancelled = true }
  }, [mode, stage, age, activeQuery, offset, refresh])

  function chooseStage(value: Stage, aging: Age = 'all') {
    if (busy) return
    setStage(value); setAge(aging); setOffset(0); setSelected([])
    setActionMessage(null); setActionError(null)
  }

  function searchActive(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    setOffset(0); setActiveQuery(search.trim()); setRefresh(n => n + 1)
    setSelected([])
  }

  // Selection is independent of service and stage. Only unbatched orders
  // with a valid next stage can advance. Ready orders need signed handover.
  const selectionAllowed = (row: Card) => !!row.next_stage && !row.open_batch_id && Number.isSafeInteger(row.workflow_revision)
  const eligibleRows = rows.filter(selectionAllowed)
  const selectedRows = eligibleRows.filter(r => selected.includes(r.order_id))
  const canAdvance = selectedRows.length > 0 && selectedRows.length <= 50 &&
    selectedRows.length === selected.length

  const nextCounts = selectedRows.reduce<Record<string, number>>((counts, row) => {
    if (row.next_stage) counts[row.next_stage] = (counts[row.next_stage] || 0) + 1
    return counts
  }, {})
  const nextSummary = Object.entries(nextCounts)
    .map(([next, count]) => count + ' → ' + stageName(next)).join(' · ')

  function toggleSelection(row: Card) {
    if (busy || loading || !selectionAllowed(row)) return
    setSelected(old => {
      if (old.includes(row.order_id)) return old.filter(id => id !== row.order_id)
      if (old.length >= 50) return old
      return [...old, row.order_id]
    })
  }

  function selectVisibleOrders() {
    if (busy || loading) return
    setSelected(eligibleRows.slice(0, 50).map(r => r.order_id))
  }

  async function mutate(run: () => Promise<{ error: unknown }>, message: Message) {
    if (mutation.current) return
    mutation.current = true
    setBusy(true); setActionError(null); setActionMessage(null)
    try {
      const result = await run()
      if (result.error) throw result.error
      setActionMessage(message)
    } catch (err) {
      setActionError(errorText(err,'error.retryHint'))
    } finally {
      mutation.current = false
      setLoading(true); setBusy(false); setSelected([])
      setRefresh(n => n + 1)
    }
  }

  function payloadFor(selectedOrders: Card[]): AdvanceInput[] {
    return selectedOrders.map(row => ({
      order_id: row.order_id,
      expected_status: row.workflow_status,
      expected_revision: row.workflow_revision,
    })).sort((a,b) => a.order_id.localeCompare(b.order_id))
  }

  function advanceOrders(selectedOrders: Card[], message: Message) {
    if (busy || loading || mutation.current || !selectedOrders.length) return
    const orders = payloadFor(selectedOrders)
    const key = JSON.stringify(orders)
    if (!pendingBulk.current || pendingBulk.current.key !== key) {
      pendingBulk.current = { key, requestId: crypto.randomUUID() }
    }
    const requestId = pendingBulk.current.requestId
    undoSequence.current++
    const started = Date.now()
    void mutate(async () => {
      const result = await supabase.rpc('advance_workflow_selection', {
        p_orders: orders, p_request_id: requestId,
      })
      if (!result.error) {
        const data = result.data as UndoInfo | null
        if (!data?.action_id) throw new Error('Advance confirmation unavailable. Check the refreshed orders.')
        pendingBulk.current = null
        if (data.undone_at) throw new Error('This request was already undone. Select the current orders again.')
        acceptUndo(data,started)
      }
      return result
    }, message)
  }

  function advanceOne(row: Card) {
    if (!selectionAllowed(row) || !row.next_stage || busy || loading) return
    if (!window.confirm(t('confirm.one',{order:row.order_number,stage:stageName(row.next_stage)}))) return
    advanceOrders([row], msg('success.one',{stage:row.next_stage}))
  }

  function advanceBatch(row: Card) {
    if (!row.open_batch_id || !row.next_stage || busy || loading) return
    if (!window.confirm(t('confirm.batch',{quantity:row.batch_count ?? t('workflow.all'),batch:row.batch_number ?? '',stage:stageName(row.next_stage)}))) return
    void mutate(async () => await supabase.rpc('advance_laundry_batch', {
      p_batch_id: row.open_batch_id, p_expected_status: row.workflow_status,
    }), msg('success.batch',{stage:row.next_stage}))
  }

  function advanceSelected() {
    if (!canAdvance || busy || loading || mutation.current) return
    const preview = selectedRows.slice(0,8).map(row =>
      row.order_number + ': ' + stageName(row.workflow_status) + ' → ' + stageName(row.next_stage || '')
    ).join('\n')
    if (!window.confirm(
      t('confirm.bulk',{count:selectedRows.length}) + '\n\n' + nextSummary + '\n\n' + preview +
      (selectedRows.length > 8 ? '\n' + t('confirm.more',{count:selectedRows.length-8}) : '')
      + '\n\n' + t('confirm.bulkHint')
    )) return
    advanceOrders(selectedRows, msg('success.bulk',{count:selectedRows.length}))
  }

  function undoLatest() {
    if (!undo || Date.now() >= undo.deadline || busy || mutation.current) return
    const action = undo
    undoSequence.current++
    // No second confirmation: this is the deliberately fast recovery action.
    void mutate(async () => {
      const result = await supabase.rpc('undo_workflow_action',{ p_action_id: action.actionId })
      if (!result.error) {
        setUndo(null); setUndoSeconds(0)
        if (mode === 'history' && target) await loadHistory(target)
      }
      return result
    }, msg('success.undo',{count:action.count}))
  }

  function switchMode(next: 'active' | 'history') {
    if (busy) return
    setMode(next); setSelected([]); setActionMessage(null); setActionError(null)
    setDetailOpen(false); detailSequence.current++
    if (next === 'active') setRefresh(n => n + 1)
  }

  async function loadHistory(nextTarget: Target, append = false) {
    const call = ++historySequence.current
    setHistoryBusy(true); setHistoryError(null); setHistoryMessage(null)
    if (!append) { setHistory([]); setTarget(nextTarget); setHasMoreHistory(false) }
    const last = append ? history[history.length - 1] : null
    try {
      const result = await supabase.rpc('lookup_workflow_history', {
        p_customer_id: nextTarget.customerId,
        p_order_number: nextTarget.orderNumber,
        p_before_at: last?.created_at ?? null, p_before_id: last?.order_id ?? null,
      })
      if (result.error) throw result.error
      if (call !== historySequence.current) return
      const list = (result.data || []) as Card[]
      setHistory(old => append ? [...old, ...list.filter(r => !old.some(o => o.order_id === r.order_id))] : list)
      setHasMoreHistory(list.length === HISTORY_SIZE)
      if (!list.length) setHistoryMessage(msg(append ? 'history.noOlder' : 'history.noOrders'))
    } catch (err) {
      if (call === historySequence.current) setHistoryError(errorText(err))
    } finally {
      if (call === historySequence.current) setHistoryBusy(false)
    }
  }

  async function searchHistory(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (historyBusy) return
    const q = historySearch.trim()
    setHistoryError(null); setHistoryMessage(null); setMatches([])
    setTarget(null); setHistory([]); setHasMoreHistory(false)
    if (q.length < 3) { setHistoryError(msg('history.minQuery')); return }
    if (/^LS-/i.test(q)) {
      await loadHistory({ customerId: null, orderNumber: q.toUpperCase(), label: q.toUpperCase() })
      return
    }
    const call = ++historySequence.current
    setHistoryBusy(true)
    try {
      const result = await supabase.rpc('search_workflow_customers', { p_query: q })
      if (result.error) throw result.error
      if (call !== historySequence.current) return
      const list = (result.data || []) as CustomerMatch[]
      setMatches(list)
      setHistoryMessage(msg(list.length ? 'history.chooseCustomer' : 'history.noCustomers'))
    } catch (err) {
      if (call === historySequence.current) setHistoryError(errorText(err))
    } finally {
      if (call === historySequence.current) setHistoryBusy(false)
    }
  }

  async function loadActivity(orderId: string, call: number, expectedRevision: number, append = false) {
    setActivityBusy(true); setActivityError(null)
    const last = append ? activity[activity.length-1] : null
    try {
      const result = await supabase.rpc('get_workflow_activity', {
        p_order_id: orderId, p_before_at: last?.occurred_at ?? null,
        p_before_id: last?.id ?? null,
      })
      if (result.error) throw result.error
      if (call !== detailSequence.current) return
      const data = result.data as ActivityData
      const events = data.events || []
      setActivity(old => append ? [...old,...events.filter(e=>!old.some(o=>o.id===e.id))] : events)
      setActivityMore(events.length === ACTIVITY_SIZE)
      if (data.workflow_revision !== expectedRevision) {
        setCorrectionTargets([])
        setActivityError(msg('activity.stale'))
      } else {
        setCorrectionTargets(data.correction_targets || [])
        if (!append) setCorrectStage(data.correction_targets?.slice(-1)[0] || '')
      }
    } catch (err) {
      if (call === detailSequence.current) {
        setActivityError(errorText(err))
        setCorrectionTargets([])
      }
    } finally {
      if (call === detailSequence.current) setActivityBusy(false)
    }
  }

  async function openDetail(row: Card, keepSuccess = false) {
    const call = ++detailSequence.current
    setDetail(null); setDetailOpen(true); setDetailBusy(true); setDetailError(null)
    setActivity([]); setActivityMore(false); setActivityError(null); setCorrectionTargets([])
    setCorrectStage(''); setCorrectReason(''); setCorrectNote(''); setCorrectError(null)
    if (!keepSuccess) setCorrectSuccess(null)
    try {
      const result = await supabase.rpc('get_workflow_order_detail', { p_order_id: row.order_id })
      if (result.error) throw result.error
      if (!result.data) throw new Error('Order not found.')
      if (call === detailSequence.current) {
        setDetail(result.data as Detail)
        void loadActivity(row.order_id,call,(result.data as Detail).workflow_revision)
      }
    } catch (err) {
      if (call === detailSequence.current) setDetailError(errorText(err))
    } finally {
      if (call === detailSequence.current) setDetailBusy(false)
    }
  }

  async function submitCorrection(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!detail || busy || mutation.current || !correctionTargets.includes(correctStage)) return
    const reason = correctReason === 'Other' ? correctNote.trim()
      : [correctReason,correctNote.trim()].filter(Boolean).join(': ')
    if (!correctReason || reason.length < 3 || reason.length > 500) {
      setCorrectError(msg('correction.invalidReason'))
      return
    }
    const row = detail
    if (!window.confirm(t('confirm.correct',{order:row.order_number,stage:stageName(correctStage)}))) return
    mutation.current = true; setBusy(true); setCorrectSaving(true)
    setCorrectError(null); setCorrectSuccess(null)
    try {
      const result = await supabase.rpc('correct_workflow_stage', {
        p_order_id: row.order_id, p_expected_status: row.workflow_status,
        p_expected_revision: row.workflow_revision,
        p_target_stage: correctStage, p_reason: reason,
      })
      if (result.error) throw result.error
      setCorrectSuccess(msg('correction.success'))
      await openDetail(row,true)
      if (mode === 'history' && target) await loadHistory(target)
      else { setLoading(true); setRefresh(n=>n+1) }
    } catch (err) {
      setCorrectError(errorText(err,'correction.refreshHint'))
    } finally {
      mutation.current = false; setCorrectSaving(false); setBusy(false)
    }
  }

  function closeDetail() {
    if (correctSaving) return
    detailSequence.current++
    setDetailOpen(false); setDetail(null)
  }

  function renderCard(row: Card, historical = false) {
    return (
      <article className="wf-order-card" key={row.order_id}>
        <div className="wf-order-top">
          {!historical && row.next_stage && !row.open_batch_id && (
            <input type="checkbox" className="wf-checkbox"
              aria-label={t('workflow.selectOrder',{order:row.order_number})}
              checked={selected.includes(row.order_id)}
              disabled={busy || loading || !selectionAllowed(row)}
              onChange={() => toggleSelection(row)} />
          )}
          <div className="wf-order-identity">
            <strong>{row.customer_name}</strong>
            <span>{row.order_number} · WhatsApp •••• {row.phone_last4}</span>
          </div>
          <span className={'wf-chip ' + (isPaid(row) ? 'wf-green' : 'wf-amber')}>
            {t(isPaid(row) ? 'payment.paidRecorded' : 'payment.unpaid')}
          </span>
        </div>
        <div className="wf-order-info">
          <strong>{serviceName(row)}</strong>
          <span>{row.weight_kg} kg</span>
          {row.service_code === 'EXPRESS' && <span className="wf-chip wf-amber">{t('workflow.express')}</span>}
        </div>
        <div className="wf-chip-row">
          <span className={'wf-chip ' + (row.workflow_status === 'READY' ? 'wf-green' : 'wf-blue')}>
            {stageName(row.workflow_status)}
          </span>
          {row.batch_number && <span className="wf-chip wf-neutral">{row.batch_number}</span>}
          {row.workflow_status === 'READY' && (
            <span className={'wf-chip ' + (row.waiting_days === null || row.waiting_days > 7 ? 'wf-amber' : 'wf-neutral')}>
              {row.waiting_days === null ? t('workflow.readyMissing') : t('workflow.waitingDays',{count:row.waiting_days})}
            </span>
          )}
        </div>
        <p className="wf-muted">{t('workflow.receivedAt',{date:dateTime(row.created_at)})}</p>
        {row.ready_at && <p className="wf-muted">{t('workflow.readyAt',{date:dateTime(row.ready_at)})}</p>}
        {row.collected_at && <p className="wf-muted">{t('workflow.collectedAt',{date:dateTime(row.collected_at)})}</p>}
        {row.delivered_at && <p className="wf-muted">{t('workflow.deliveredAt',{date:dateTime(row.delivered_at)})}</p>}
        {row.notes && <p className="wf-notes">{row.notes}</p>}
        <div className="wf-card-actions">
          <button className="wf-secondary" disabled={busy} onClick={() => void openDetail(row)}>
            {t('workflow.viewDetails')} <ChevronRight size={16} />
          </button>
          {!historical && row.next_stage && (
            <button className="wf-primary" disabled={busy || loading}
              onClick={() => row.open_batch_id ? advanceBatch(row) : advanceOne(row)}>
              {row.open_batch_id ? t('workflow.advanceBatch',{quantity:row.batch_count ?? t('workflow.all')}) : t('action.'+row.next_stage,{defaultValue:stageName(row.next_stage)})}
              <ChevronRight size={16} />
            </button>
          )}
        </div>
        {row.workflow_status === 'READY' && !historical && (
          <div className="wf-ready-note">
            <PackageCheck size={17} />
            {t(isPaid(row) ? 'workflow.awaitHandover' : 'workflow.awaitPayHandover')}
          </div>
        )}
      </article>
    )
  }

  const totalActive = summary ? stages.reduce((sum, s) => sum + summary[s], 0) : null

  return (
    <section className="wf-page">
      <div className="wf-toolbar">
        <div><h2>{t('workflow.title')}</h2><p>{t('workflow.description')}</p></div>
        <div style={{display:'flex',gap:8,flexWrap:'wrap',alignItems:'center'}}><LanguageSwitcher disabled={busy || correctSaving} />
        <button className="wf-secondary" disabled={busy || (mode === 'active' ? loading : historyBusy || !target)}
          onClick={() => mode === 'active' ? setRefresh(n => n + 1) : target && void loadHistory(target)}>
          <RefreshCw size={17} /> {t('common.refresh')}
        </button></div>
      </div>

      <div className="wf-tabs" aria-label={t('workflow.sections')}>
        <button className={mode === 'active' ? 'wf-tab wf-tab-active' : 'wf-tab'}
          disabled={busy} onClick={() => switchMode('active')}>{t('workflow.active')}</button>
        <button className={mode === 'history' ? 'wf-tab wf-tab-active' : 'wf-tab'}
          disabled={busy} onClick={() => switchMode('history')}>{t('workflow.history')}</button>
      </div>

      {undo && undoSeconds > 0 && (
        <div className="wf-batch-bar" role="status" style={{ position:'sticky',top:8,zIndex:6,background:'#F0FDF4',borderColor:'#BBF7D0' }}>
          <div><strong>{t('workflow.advanced',{count:undo.count})}</strong><p style={{color:'#166534'}}>{t('workflow.undoTimer',{seconds:undoSeconds})}</p></div>
          <button className="wf-secondary" disabled={busy} onClick={undoLatest}><Undo2 size={17}/> {t('common.undo')}</button>
        </div>
      )}

      {mode === 'active' ? (
        <>
          <div className="wf-stages">
            <button disabled={busy} className={'wf-stat ' + (stage === 'ALL' ? 'wf-stat-active' : '')}
              onClick={() => chooseStage('ALL')}>
              <span>{t('stage.ALL')}</span><strong>{totalActive ?? '—'}</strong>
            </button>
            {stages.map(s => (
              <button key={s} disabled={busy}
                className={'wf-stat ' + (stage === s ? 'wf-stat-active' : '')}
                onClick={() => chooseStage(s)}>
                <span>{stageName(s)}</span><strong>{summary?.[s] ?? '—'}</strong>
              </button>
            ))}
          </div>
          <section className="wf-panel">
            <div className="wf-panel-title">
              <div><h3><Clock size={19} /> {t('workflow.awaitPickup')}</h3>
                <p>{t('workflow.readySummary',{orders:summary?.READY ?? '—',kg:summary?.ready_kg ?? '—'})}</p>
              </div>
              <button className="wf-secondary" disabled={busy} onClick={() => chooseStage('READY')}>{t('workflow.viewReady')}</button>
            </div>
            <div className="wf-aging">
              {ages.map(a => (
                <button key={a} disabled={busy}
                  className={'wf-age ' + (stage === 'READY' && age === a ? 'wf-stat-active' : '')}
                  onClick={() => chooseStage('READY', a)}>
                  <span>{t('age.'+a)}</span><strong>{summary?.[a] ?? '—'}</strong>
                  <small>{t('ageHint.'+a)}</small>
                </button>
              ))}
            </div>
            <p className="wf-muted">{t('workflow.agingNote')}</p>
          </section>

          <form className="wf-search-form" onSubmit={searchActive}>
            <div className="wf-search-input">
              <Search size={18} />
              <input aria-label={t('workflow.searchActive')} value={search} maxLength={100}
                placeholder={t('workflow.searchPlaceholder')} disabled={busy}
                onChange={e => setSearch(e.target.value)} />
            </div>
            <button className="wf-primary" disabled={busy} type="submit">{t('common.search')}</button>
            {activeQuery && <button type="button" className="wf-secondary" disabled={busy}
              onClick={() => { setSearch(''); setActiveQuery(''); setOffset(0); setRefresh(n => n+1) }}>{t('common.clear')}</button>}
          </form>

          <div className="wf-result-header" style={{ flexWrap: 'wrap' }}>
            <div><h3>{stageName(stage)}</h3>
              <p>{age !== 'all' ? t('workflow.agingFilter',{age:t('age.'+age)}) : t('workflow.selectHint')}</p>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'flex-end' }}>
              {eligibleRows.length > 0 && !loading && (
                <button className="wf-secondary" disabled={busy || selectedRows.length === eligibleRows.length}
                  onClick={selectVisibleOrders}>{t('workflow.selectPage')}</button>
              )}
              {selected.length > 0 && <button className="wf-secondary" onClick={() => setSelected([])} disabled={busy}>{t('workflow.clearSelection')}</button>}
            </div>
          </div>
          {selected.length > 0 && (
            <div className="wf-batch-bar" style={{ position: undo && undoSeconds>0 ? 'static' : 'sticky', top: 8, zIndex: 5 }}>
              <div><strong>{t('workflow.selected',{count:selected.length})}</strong>
                <p>{t('workflow.totalKg',{kg:selectedRows.reduce((s,r)=>s+Number(r.weight_kg),0).toFixed(3)})}</p>
                <p>{nextSummary}</p></div>
              <button className="wf-primary" disabled={!canAdvance || busy || loading} onClick={advanceSelected}>
                {busy ? t('common.saving') : t('workflow.advanceSelected',{count:selectedRows.length})}
              </button>
            </div>
          )}

          {actionMessage && <div className="wf-success" role="status">{renderMessage(actionMessage)}</div>}
          {actionError && <div className="error-message" role="alert">{renderMessage(actionError)}</div>}
          {error && <div className="error-message" role="alert">{renderMessage(error)}</div>}
          {loading ? <div className="wf-empty">{t('workflow.loading')}</div> : error ? (
            <div className="wf-empty">{t('workflow.loadFailed')}</div>
          ) : !rows.length ? (
            <div className="wf-empty">{t('workflow.noMatches')}</div>
          ) : (
            <div className="wf-cards">{rows.map(r => renderCard(r))}</div>
          )}
          {!loading && !error && (offset > 0 || rows.length === PAGE_SIZE) && (
            <div className="wf-pagination">
              <button className="wf-secondary" disabled={busy || offset === 0}
                onClick={() => { setSelected([]); setOffset(n => Math.max(0,n-PAGE_SIZE)) }}>{t('common.previous')}</button>
              <span>{t('workflow.page',{page:Math.floor(offset/PAGE_SIZE)+1})}</span>
              <button className="wf-secondary" disabled={busy || rows.length < PAGE_SIZE}
                onClick={() => { setSelected([]); setOffset(n => n+PAGE_SIZE) }}>{t('common.next')}</button>
            </div>
          )}
        </>
      ) : (
        <>
          <section className="wf-panel">
            <h3>{t('history.title')}</h3>
            <p className="wf-muted">{t('history.description')}</p>
            <form className="wf-search-form" onSubmit={searchHistory}>
              <div className="wf-search-input">
                <Search size={18} />
                <input aria-label={t('history.search')} placeholder={t('history.placeholder')}
                  value={historySearch} maxLength={100} onChange={e=>setHistorySearch(e.target.value)}
                  disabled={historyBusy} />
              </div>
              <button className="wf-primary" type="submit" disabled={historyBusy}>{t('common.search')}</button>
            </form>
            {matches.length > 0 && (
              <div className="wf-matches">
                {matches.map(c=>(
                  <button key={c.id} className="wf-match" disabled={historyBusy}
                    onClick={() => void loadHistory({
                      customerId:c.id, orderNumber:null, label:c.full_name+' · •••• '+c.phone_last4,
                    })}>
                    <span><strong>{c.full_name}</strong><small>WhatsApp •••• {c.phone_last4}</small></span>
                    <ChevronRight size={18} />
                  </button>
                ))}
              </div>
            )}
            {historyMessage && <p className="wf-muted" role="status">{renderMessage(historyMessage)}</p>}
          </section>
          {historyError && <div role="alert" className="error-message">{renderMessage(historyError)}</div>}
          {actionMessage && <div role="status" className="wf-success">{renderMessage(actionMessage)}</div>}
          {actionError && <div role="alert" className="error-message">{renderMessage(actionError)}</div>}
          {historyBusy && <div className="wf-empty">{t('history.searching')}</div>}
          {target && (
            <>
              <div className="wf-result-header"><div><h3>{target.label}</h3>
                <p>{t('history.loaded',{count:history.length})}</p></div></div>
              <div className="wf-cards">{history.map(r=>renderCard(r,true))}</div>
              {hasMoreHistory && <button className="wf-secondary wf-load-more" disabled={historyBusy}
                onClick={() => void loadHistory(target,true)}>{t('history.loadOlder')}</button>}
            </>
          )}
        </>
      )}

      {detailOpen && (
        <div className="wf-modal-overlay" onClick={closeDetail}>
          <section className="wf-modal" role="dialog" aria-modal="true" aria-label={t('detail.title')}
            onClick={e=>e.stopPropagation()} onKeyDown={e=>{ if(e.key==='Escape') closeDetail() }}>
            <div className="wf-modal-header"><h3>{t('detail.title')}</h3>
              <button className="wf-secondary" aria-label={t('detail.close')} autoFocus disabled={correctSaving} onClick={closeDetail}><X size={19}/></button>
            </div>
            {detailBusy && <div className="wf-empty">{t('detail.loading')}</div>}
            {detailError && <div className="error-message" role="alert">{renderMessage(detailError)}</div>}
            {detail && (
              <>
                <h3>{detail.order_number}</h3>
                <dl className="wf-details">
                  <dt>{t('detail.customer')}</dt><dd>{detail.customer_name}</dd>
                  <dt>{t('detail.service')}</dt><dd>{serviceName(detail)}</dd>
                  <dt>{t('detail.weight')}</dt><dd>{detail.weight_kg} kg</dd>
                  <dt>{t('detail.total')}</dt><dd>{rp(detail.total_amount)}</dd>
                  <dt>{t('detail.payment')}</dt><dd>{t(isPaid(detail) ? 'payment.paidRecorded' : 'payment.unpaid')}</dd>
                  <dt>{t('detail.outstanding')}</dt><dd>{detail.outstanding_amount === null ? '—' : rp(detail.outstanding_amount)}</dd>
                  <dt>{t('detail.workflow')}</dt><dd>{stageName(detail.workflow_status)}</dd>
                  <dt>{t('detail.received')}</dt><dd>{dateTime(detail.created_at)}</dd>
                  <dt>{t('detail.ready')}</dt><dd>{dateTime(detail.ready_at)}</dd>
                  <dt>{t('detail.collected')}</dt><dd>{dateTime(detail.collected_at)}</dd>
                  <dt>{t('detail.delivered')}</dt><dd>{dateTime(detail.delivered_at)}</dd>
                </dl>
                {correctSuccess && <div className="wf-success" role="status">{renderMessage(correctSuccess)}</div>}
                {correctionTargets.length > 0 && (
                  <form onSubmit={submitCorrection} style={{ borderTop:'1px solid #E2E8F0',paddingTop:16,marginTop:16 }}>
                    <h3 style={{ display:'flex',alignItems:'center',gap:8 }}><ArrowLeftRight size={18}/> {t('correction.title')}</h3>
                    <p className="wf-muted">{t('correction.hint')}</p>
                    <label htmlFor="wf-correct-stage">{t('correction.returnTo')}</label>
                    <select id="wf-correct-stage" value={correctStage}
                      onChange={e=>setCorrectStage(e.target.value)} disabled={correctSaving}
                      style={{ width:'100%',padding:12,border:'1px solid #CBD5E1',borderRadius:8,background:'#FFFFFF',color:'#0F172A',marginBottom:14 }}>
                      {correctionTargets.map(t=><option key={t} value={t}>{stageName(t)}</option>)}
                    </select>
                    <label htmlFor="wf-correct-reason">{t('correction.reason')}</label>
                    <select id="wf-correct-reason" value={correctReason} onChange={e=>setCorrectReason(e.target.value)}
                      disabled={correctSaving}
                      style={{ width:'100%',padding:12,border:'1px solid #CBD5E1',borderRadius:8,background:'#FFFFFF',color:'#0F172A',marginBottom:14 }}>
                      <option value="">{t('correction.chooseReason')}</option>
                      {['Incorrect order selected','Accidentally advanced','Rewash required','Quality control issue','Other'].map(r=>
                        <option key={r} value={r}>{reasonLabel(r)}</option>)}
                    </select>
                    <label htmlFor="wf-correct-note">{t(correctReason === 'Other' ? 'correction.explain' : 'correction.extra')}</label>
                    <textarea id="wf-correct-note" value={correctNote} onChange={e=>setCorrectNote(e.target.value)}
                      rows={2} maxLength={440} disabled={correctSaving} placeholder={t('correction.placeholder')}
                      style={{ width:'100%',padding:12,border:'1px solid #CBD5E1',borderRadius:8,background:'#FFFFFF',color:'#0F172A',marginBottom:14,fontFamily:'inherit' }}/>
                    {correctError && <div className="error-message" role="alert">{renderMessage(correctError)}</div>}
                    <button type="submit" className="wf-primary" disabled={busy || !correctStage || !correctReason ||
                      (correctReason === 'Other' && correctNote.trim().length<3)}>{t(correctSaving?'common.saving':'correction.confirm')}</button>
                  </form>
                )}
                {!activityBusy && !activityError && !correctionTargets.length && (
                  <p className="wf-muted">{t('correction.notAllowed')}</p>
                )}
                <div style={{ borderTop:'1px solid #E2E8F0',paddingTop:16,marginTop:20 }}>
                  <h3 style={{ display:'flex',alignItems:'center',gap:8 }}><History size={18}/> {t('activity.title')}</h3>
                  {activityBusy && <p className="wf-muted">{t('activity.loading')}</p>}
                  {activityError && <div className="error-message" role="alert">{renderMessage(activityError)}</div>}
                  {!activityBusy && !activityError && activity.length===0 && <p className="wf-muted">{t('activity.empty')}</p>}
                  {activity.map(event=>(
                    <div key={event.id} style={{ borderLeft:'3px solid '+(event.event_type==='ADVANCE'?'#0284C7':'#D97706'),
                      padding:'10px 12px',marginTop:12,background:'#F8FAFC',borderRadius:6 }}>
                      <strong style={{fontSize:14}}>{stageName(event.from_stage)} → {stageName(event.to_stage)}</strong>
                      <p className="wf-muted">{t(event.event_type==='UNDO'?'activity.undo':event.event_type==='CORRECTION'?'activity.correction':'activity.advance')} · {event.actor_name}</p>
                      <p className="wf-muted">{dateTime(event.occurred_at)}</p>
                      {event.reason&&<p style={{fontSize:13,overflowWrap:'anywhere'}}>{reasonLabel(event.reason)}</p>}
                    </div>
                  ))}
                  {activityMore && <button className="wf-secondary wf-load-more" disabled={activityBusy}
                    onClick={()=>void loadActivity(detail.order_id,detailSequence.current,detail.workflow_revision,true)}>{t('activity.loadOlder')}</button>}
                </div>
                <p className="wf-ready-note">{t('activity.note')}</p>
              </>
            )}
          </section>
        </div>
      )}
    </section>
  )
}

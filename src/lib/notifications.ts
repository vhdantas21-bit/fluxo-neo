import { useEffect, useSyncExternalStore } from 'react'
import { fromDateOnly } from '@/lib/dates'
import type { AppData } from '@/types'

/**
 * Notificações do navegador para lembretes e tarefas com horário, enquanto o
 * app está aberto (mesmo em segundo plano, noutra aba). Preferência guardada
 * por aparelho: cada navegador pede a sua própria permissão.
 *
 * - Avisa na hora marcada; se o computador estava em repouso, ainda avisa até
 *   CATCH_UP_MS depois (não dispara avisos antigos ao abrir o app).
 * - Cada aviso sai uma só vez, mesmo com várias abas abertas (registro em
 *   localStorage, partilhado entre abas).
 */

const PREF_KEY = 'fluxo-neo:notify'
const SENT_KEY = 'fluxo-neo:notified'
const CHECK_MS = 20_000
const CATCH_UP_MS = 15 * 60_000

export type NotifyState = 'unsupported' | 'denied' | 'off' | 'on'

export const notificationsSupported = () => typeof window !== 'undefined' && 'Notification' in window

function readPref(): boolean {
  try {
    return localStorage.getItem(PREF_KEY) === '1'
  } catch {
    return false
  }
}

const listeners = new Set<() => void>()
function emit() {
  for (const l of listeners) l()
}
function subscribe(l: () => void) {
  listeners.add(l)
  const onStorage = (e: StorageEvent) => e.key === PREF_KEY && l()
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(l)
    window.removeEventListener('storage', onStorage)
  }
}
function snapshot(): NotifyState {
  if (!notificationsSupported()) return 'unsupported'
  if (Notification.permission === 'denied') return 'denied'
  return readPref() && Notification.permission === 'granted' ? 'on' : 'off'
}

export function useNotifyState(): NotifyState {
  return useSyncExternalStore(subscribe, snapshot, () => 'off')
}

/** Liga as notificações (pede permissão se ainda não foi dada). */
export async function enableNotifications(): Promise<NotifyState> {
  if (!notificationsSupported()) return 'unsupported'
  const perm = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission
  if (perm === 'granted') {
    try {
      localStorage.setItem(PREF_KEY, '1')
    } catch {
      /* sem armazenamento: vale só nesta sessão */
    }
  }
  emit()
  return snapshot()
}

export function disableNotifications() {
  try {
    localStorage.removeItem(PREF_KEY)
  } catch {
    /* nada */
  }
  emit()
}

/** Mostra uma notificação; clicar nela abre/foca o app em `url`. */
export async function showNotification(title: string, body: string, url: string, tag?: string) {
  const options: NotificationOptions = { body, tag, icon: '/icon-192.png', badge: '/icon-192.png', data: { url } }
  // Pelo service worker quando houver (obrigatório no Android); senão, direto.
  try {
    const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : undefined
    if (reg) return await reg.showNotification(title, options)
  } catch {
    /* cai para a notificação direta */
  }
  const n = new Notification(title, options)
  n.onclick = () => {
    window.focus()
    window.dispatchEvent(new CustomEvent('fluxo:navigate', { detail: url }))
    n.close()
  }
}

/** Marca o aviso como enviado; devolve false se outra aba (ou esta) já enviou. */
function claim(key: string): boolean {
  try {
    const sent: string[] = JSON.parse(localStorage.getItem(SENT_KEY) ?? '[]')
    if (sent.includes(key)) return false
    sent.push(key)
    localStorage.setItem(SENT_KEY, JSON.stringify(sent.slice(-300)))
    return true
  } catch {
    return true
  }
}

interface Due {
  key: string
  at: number
  title: string
  body: string
  url: string
}

const hm = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' })

/** O que tem hora marcada: lembretes pendentes e tarefas com horário (no dia do prazo). */
export function dueItems(data: AppData): Due[] {
  const out: Due[] = []
  for (const r of data.reminders ?? []) {
    if (r.done) continue
    const at = new Date(r.remindAt).getTime()
    if (!Number.isFinite(at)) continue
    out.push({ key: `rem:${r.id}:${r.remindAt}`, at, title: r.title, body: `Lembrete · ${hm.format(at)}`, url: '/agenda' })
  }
  for (const t of data.tasks) {
    if (t.archivedAt || t.status === 'done' || !t.dueDate || !t.startTime) continue
    const d = fromDateOnly(t.dueDate)
    const [h, m] = t.startTime.split(':').map(Number)
    d.setHours(h, m, 0, 0)
    const at = d.getTime()
    out.push({
      key: `task:${t.id}:${t.dueDate}T${t.startTime}`,
      at,
      title: t.title,
      body: `Tarefa · começa às ${t.startTime}${t.endTime ? ` (até ${t.endTime})` : ''}`,
      url: '/agenda',
    })
  }
  return out
}

/** Verifica periodicamente e avisa o que chegou na hora. Montado uma vez no AppShell. */
export function useNotificationScheduler(data: AppData) {
  const state = useNotifyState()
  useEffect(() => {
    if (state !== 'on') return
    const tick = () => {
      const now = Date.now()
      for (const it of dueItems(data)) {
        if (it.at > now || now - it.at > CATCH_UP_MS) continue
        if (claim(it.key)) void showNotification(it.title, it.body, it.url, it.key)
      }
    }
    tick()
    const timer = window.setInterval(tick, CHECK_MS)
    const onVisible = () => document.visibilityState === 'visible' && tick()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [data, state])
}

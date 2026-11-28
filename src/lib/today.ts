import { useSyncExternalStore } from 'react'
import { todayISO } from './dates'

/**
 * Data de hoje que muda sozinha na virada do dia (meia-noite), também quando
 * o computador acorda ou a aba volta a ficar visível — com o app aberto,
 * "hoje" no Início, na Agenda e no Resumo da semana acompanha o calendário.
 */
let today = todayISO()
const listeners = new Set<() => void>()
let timer: number | undefined

function check() {
  const t = todayISO()
  if (t !== today) {
    today = t
    listeners.forEach((l) => l())
  }
}

function schedule() {
  window.clearTimeout(timer)
  const now = new Date()
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 2)
  timer = window.setTimeout(() => {
    check()
    schedule()
  }, next.getTime() - now.getTime())
}

const onWake = () => {
  if (document.visibilityState === 'visible') {
    check()
    schedule()
  }
}

function subscribe(cb: () => void) {
  if (listeners.size === 0) {
    schedule()
    document.addEventListener('visibilitychange', onWake)
    window.addEventListener('focus', onWake)
  }
  listeners.add(cb)
  return () => {
    listeners.delete(cb)
    if (listeners.size === 0) {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onWake)
      window.removeEventListener('focus', onWake)
    }
  }
}

export function useToday() {
  return useSyncExternalStore(subscribe, () => today)
}

import type { AppData, Category, Profile, Project, Reminder, Task } from '@/types'
import { setSyncState } from '@/lib/syncState'
import { OfflineError, isNetworkError, type DataRepository } from './repository'

/**
 * Camada offline sobre o repositório do Supabase.
 *
 * - Cada gravação entra numa fila (outbox) guardada NESTE aparelho e é enviada
 *   pela ordem em que foi feita. Sem rede, a fila espera; nada se perde ao
 *   fechar ou recarregar a página.
 * - Uma cópia dos dados (cache) é mantida a cada carga e a cada alteração, para
 *   o app abrir e funcionar sem internet.
 * - Falha de REDE: a operação fica na fila e é repetida quando a conexão volta
 *   (evento "online" e nova tentativa periódica).
 * - RECUSA do servidor (validação, permissão): a operação sai da fila e o erro
 *   sobe para o DataProvider, que avisa e recarrega o estado real.
 * - Conflitos: a última alteração enviada prevalece (uso pessoal).
 * - Várias abas: a fila e a cópia vivem no armazenamento do aparelho, que é
 *   partilhado. Cada aba relê antes de alterar (nunca grava por cima da outra)
 *   e uma trava (Web Locks) garante que só uma aba envia a fila de cada vez.
 *
 * A cópia e a fila são apagadas ao sair da conta (clearOfflineData).
 */

type Op =
  | { k: 'saveTasks'; tasks: Task[] }
  | { k: 'deleteTasks'; ids: string[] }
  | { k: 'saveProject'; project: Project }
  | { k: 'deleteProject'; id: string }
  | { k: 'saveCategory'; category: Category }
  | { k: 'deleteCategory'; id: string }
  | { k: 'saveProfile'; profile: Profile }
  | { k: 'saveReminder'; reminder: Reminder }
  | { k: 'deleteReminder'; id: string }

/** Operação na fila, com identificador próprio (para ser retirada sem tocar nas de outras abas). */
type QueuedOp = Op & { id: string }

const RETRY_MS = 20_000
const cacheKey = (userId: string) => `fluxo-neo:offline:${userId}:cache`
const outboxKey = (userId: string) => `fluxo-neo:offline:${userId}:outbox`
const lockName = (userId: string, what: 'write' | 'flush') => `fluxo-neo:offline:${userId}:${what}`

function newId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

/** Executa `fn` com uma trava partilhada por todas as abas (sem suporte: executa direto). */
function withLock<T>(name: string, fn: () => T | Promise<T>): Promise<T> {
  const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined
  if (locks?.request) return locks.request(name, () => fn()) as Promise<T>
  return Promise.resolve().then(fn)
}

/** Cópias antigas (antes da Agenda) não têm lembretes nem horários. */
function normalize(d: AppData): AppData {
  return {
    ...d,
    reminders: d.reminders ?? [],
    tasks: d.tasks.map((t) => ({ ...t, startTime: t.startTime ?? null, endTime: t.endTime ?? null })),
  }
}

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}
/** Como `read`, mas distingue "não existe" (null) de "armazenamento inacessível" (undefined). */
function readStored<T>(key: string): T | null | undefined {
  let raw: string | null
  try {
    raw = localStorage.getItem(key)
  } catch {
    return undefined
  }
  if (!raw) return null
  try {
    return JSON.parse(raw) as T
  } catch {
    return null
  }
}
function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* armazenamento cheio ou bloqueado: segue só em memória */
  }
}

/** Usuários cujos dados locais foram apagados: a instância ainda montada não grava mais nada. */
const revoked = new Set<string>()

/**
 * Apaga a cópia local de um usuário (ao sair da conta ou quando a sessão expira).
 * `keepQueue`: mantém só as alterações ainda não enviadas, para não perdê-las
 * se a mesma pessoa entrar de novo (a sessão pode expirar sem ela querer).
 */
export function clearOfflineData(userId: string, opts: { keepQueue?: boolean } = {}) {
  revoked.add(userId)
  try {
    localStorage.removeItem(cacheKey(userId))
    const queue = read<unknown[]>(outboxKey(userId)) ?? []
    if (!opts.keepQueue || queue.length === 0) localStorage.removeItem(outboxKey(userId))
  } catch {
    /* nada a fazer */
  }
  setSyncState({ queued: 0 })
}

/** Aplica uma operação à cópia local, com a mesma semântica do servidor. */
function apply(d: AppData, op: Op): AppData {
  switch (op.k) {
    case 'saveTasks': {
      const byId = new Map(op.tasks.map((t) => [t.id, t]))
      const known = new Set(d.tasks.map((t) => t.id))
      return { ...d, tasks: [...d.tasks.map((t) => byId.get(t.id) ?? t), ...op.tasks.filter((t) => !known.has(t.id))] }
    }
    case 'deleteTasks': {
      const ids = new Set(op.ids)
      return { ...d, tasks: d.tasks.filter((t) => !ids.has(t.id)) }
    }
    case 'saveProject': {
      const exists = d.projects.some((p) => p.id === op.project.id)
      return { ...d, projects: exists ? d.projects.map((p) => (p.id === op.project.id ? op.project : p)) : [...d.projects, op.project] }
    }
    case 'deleteProject':
      return {
        ...d,
        projects: d.projects.filter((p) => p.id !== op.id),
        tasks: d.tasks.map((t) => (t.projectId === op.id ? { ...t, projectId: null } : t)),
      }
    case 'saveCategory': {
      const exists = d.categories.some((c) => c.id === op.category.id)
      return {
        ...d,
        categories: exists ? d.categories.map((c) => (c.id === op.category.id ? op.category : c)) : [...d.categories, op.category],
      }
    }
    case 'deleteCategory':
      return {
        ...d,
        categories: d.categories.filter((c) => c.id !== op.id),
        tasks: d.tasks.map((t) => (t.categoryId === op.id ? { ...t, categoryId: null } : t)),
      }
    case 'saveProfile':
      return { ...d, profile: op.profile }
    case 'saveReminder': {
      const list = d.reminders ?? []
      const exists = list.some((r) => r.id === op.reminder.id)
      return { ...d, reminders: exists ? list.map((r) => (r.id === op.reminder.id ? op.reminder : r)) : [...list, op.reminder] }
    }
    case 'deleteReminder':
      return { ...d, reminders: (d.reminders ?? []).filter((r) => r.id !== op.id) }
  }
}

export class OfflineRepository implements DataRepository {
  readonly kind = 'supabase' as const
  /** Espelho da fila; a verdade é a que está guardada (partilhada entre abas). */
  private outbox: QueuedOp[]
  /** Espelho da cópia, para quando o armazenamento estiver bloqueado. */
  private cache: AppData | null
  private chain: Promise<unknown> = Promise.resolve()

  constructor(
    private readonly inner: DataRepository,
    private readonly userId: string,
  ) {
    revoked.delete(userId) // entrou de novo: volta a guardar a cópia
    this.outbox = this.readOutbox()
    this.cache = this.readCache()
    setSyncState({ queued: this.outbox.length })
  }

  // ---- Persistência local (sempre relida: outra aba pode ter mudado) --------

  private readOutbox(): QueuedOp[] {
    const raw = readStored<(Op & { id?: string })[]>(outboxKey(this.userId))
    if (raw === undefined) return revoked.has(this.userId) ? [] : (this.outbox ?? []) // armazenamento bloqueado: só memória
    if (!raw) return [] // nenhuma fila (ou apagada por outra aba ao sair)
    let migrated = false
    const list = raw.map((o) => {
      if (o.id) return o as QueuedOp
      migrated = true // filas gravadas antes desta versão não tinham id
      return { ...o, id: newId() } as QueuedOp
    })
    if (migrated && !revoked.has(this.userId)) write(outboxKey(this.userId), list)
    return list
  }
  private writeOutbox(list: QueuedOp[]) {
    this.outbox = list
    if (!revoked.has(this.userId)) write(outboxKey(this.userId), list)
    setSyncState({ queued: list.length })
  }
  /** Relê a fila guardada e atualiza o indicador. */
  private refresh(): QueuedOp[] {
    this.outbox = this.readOutbox()
    setSyncState({ queued: this.outbox.length })
    return this.outbox
  }
  private readCache(): AppData | null {
    const cached = readStored<AppData>(cacheKey(this.userId))
    if (cached === undefined) return revoked.has(this.userId) ? null : (this.cache ?? null)
    return cached ? normalize(cached) : null
  }
  private saveCache() {
    if (this.cache && !revoked.has(this.userId)) write(cacheKey(this.userId), this.cache)
  }
  private removeQueued(id: string) {
    return withLock(lockName(this.userId, 'write'), () => this.writeOutbox(this.readOutbox().filter((o) => o.id !== id)))
  }

  private run(op: Op): Promise<void> {
    switch (op.k) {
      case 'saveTasks':
        return this.inner.saveTasks(op.tasks)
      case 'deleteTasks':
        return this.inner.deleteTasks(op.ids)
      case 'saveProject':
        return this.inner.saveProject(op.project)
      case 'deleteProject':
        return this.inner.deleteProject(op.id)
      case 'saveCategory':
        return this.inner.saveCategory(op.category)
      case 'deleteCategory':
        return this.inner.deleteCategory(op.id)
      case 'saveProfile':
        return this.inner.saveProfile(op.profile)
      case 'saveReminder':
        return this.inner.saveReminder(op.reminder)
      case 'deleteReminder':
        return this.inner.deleteReminder(op.id)
    }
  }

  /**
   * Envia a fila, uma operação de cada vez e sempre pela ordem. Devolve quantas
   * foram enviadas. Para (sem erro) ao primeiro problema de rede; uma recusa do
   * servidor descarta a operação e é lançada. Só uma aba envia de cada vez: a
   * outra, quando chega a vez dela, relê a fila e já a encontra vazia.
   */
  flush(): Promise<number> {
    const p = this.chain.then(() =>
      withLock(lockName(this.userId, 'flush'), async () => {
        let sent = 0
        for (;;) {
          const op = this.refresh()[0]
          if (!op) return sent
          if (!navigator.onLine) {
            setSyncState({ online: false })
            return sent
          }
          try {
            await this.run(op)
          } catch (e) {
            if (isNetworkError(e)) {
              setSyncState({ online: false })
              return sent
            }
            await this.removeQueued(op.id)
            throw e
          }
          await this.removeQueued(op.id)
          setSyncState({ online: true })
          sent++
        }
      }),
    )
    this.chain = p.catch(() => undefined)
    return p
  }

  private async enqueue(op: Op) {
    await withLock(lockName(this.userId, 'write'), () => {
      // Acrescenta à fila e à cópia ATUAIS (relidas), nunca à versão desta aba.
      this.writeOutbox([...this.readOutbox(), { ...op, id: newId() }])
      const base = this.readCache()
      if (base) {
        this.cache = apply(base, op)
        this.saveCache()
      }
    })
    await this.flush()
  }

  // ---- DataRepository ------------------------------------------------------

  async load(): Promise<AppData> {
    // Antes de ler do servidor, tenta enviar o que ficou pendente; se ainda
    // houver fila (sem rede), a verdade é a cópia local.
    await this.flush().catch(() => undefined)
    const queued = this.refresh()
    if (queued.length) {
      // Reaplica a fila sobre a cópia (idempotente): mesmo que uma aba antiga
      // tenha gravado uma cópia desatualizada, nada do que está na fila some.
      const base = this.readCache()
      if (base) return (this.cache = queued.reduce(apply, base))
      throw new OfflineError()
    }
    try {
      const fresh = await this.inner.load()
      setSyncState({ online: true })
      this.cache = fresh
      this.saveCache()
      return fresh
    } catch (e) {
      if (!isNetworkError(e)) throw e
      setSyncState({ online: false })
      const base = this.readCache()
      if (base) return (this.cache = base)
      throw new OfflineError()
    }
  }

  saveTasks(tasks: Task[]) {
    return this.enqueue({ k: 'saveTasks', tasks })
  }
  deleteTasks(ids: string[]) {
    return this.enqueue({ k: 'deleteTasks', ids })
  }
  saveProject(project: Project) {
    return this.enqueue({ k: 'saveProject', project })
  }
  deleteProject(id: string) {
    return this.enqueue({ k: 'deleteProject', id })
  }
  saveCategory(category: Category) {
    return this.enqueue({ k: 'saveCategory', category })
  }
  deleteCategory(id: string) {
    return this.enqueue({ k: 'deleteCategory', id })
  }
  saveProfile(profile: Profile) {
    return this.enqueue({ k: 'saveProfile', profile })
  }
  saveReminder(reminder: Reminder) {
    return this.enqueue({ k: 'saveReminder', reminder })
  }
  deleteReminder(id: string) {
    return this.enqueue({ k: 'deleteReminder', id })
  }

  subscribe(onRemoteChange: (deletedId?: string) => void) {
    const unsubscribe = this.inner.subscribe(onRemoteChange)

    // Quando a conexão volta, reenvia a fila e recarrega do servidor (traz o que
    // mudou noutros aparelhos). Enquanto houver fila, tenta de novo periodicamente.
    const retry = async (reloadAfter: boolean) => {
      const sent = await this.flush().catch(() => 0)
      if (reloadAfter || (sent > 0 && !this.outbox.length)) onRemoteChange()
    }
    const onOnline = () => void retry(true)
    window.addEventListener('online', onOnline)
    const timer = window.setInterval(() => {
      if (this.refresh().length) void retry(false)
    }, RETRY_MS)

    // Outra aba mexeu na fila ou na cópia. Sem rede (ou com fila pendente) o
    // servidor não avisa, então esta aba recarrega da cópia partilhada.
    const onStorage = (e: StorageEvent) => {
      if (e.key === outboxKey(this.userId)) this.refresh()
      else if (e.key !== cacheKey(this.userId)) return
      if (!navigator.onLine || this.outbox.length) onRemoteChange()
    }
    window.addEventListener('storage', onStorage)

    return () => {
      window.removeEventListener('storage', onStorage)
      window.removeEventListener('online', onOnline)
      window.clearInterval(timer)
      unsubscribe()
    }
  }
}

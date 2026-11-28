import type { AppData, Category, Profile, Project, Reminder, Task } from '@/types'

/**
 * Contrato da camada de dados. A interface é independente do backend:
 * `LocalRepository` salva no navegador e `SupabaseRepository` salva no
 * PostgreSQL do Supabase, isolado por usuário através de RLS.
 *
 * Futuras funcionalidades (recorrência, colaboração, notificações, IA) devem
 * ser acrescentadas aqui primeiro e depois implementadas em cada backend.
 */
export interface DataRepository {
  readonly kind: 'local' | 'supabase'
  load(): Promise<AppData>
  /** Cria ou atualiza tarefas, incluindo as respetivas subtarefas. */
  saveTasks(tasks: Task[]): Promise<void>
  deleteTasks(ids: string[]): Promise<void>
  saveProject(project: Project): Promise<void>
  /** Exclui o projeto; as tarefas associadas ficam sem projeto. */
  deleteProject(id: string): Promise<void>
  saveCategory(category: Category): Promise<void>
  /** Exclui a categoria; as tarefas associadas ficam sem categoria. */
  deleteCategory(id: string): Promise<void>
  saveProfile(profile: Profile): Promise<void>
  saveReminder(reminder: Reminder): Promise<void>
  deleteReminder(id: string): Promise<void>
  /**
   * Notifica alterações feitas em outro separador ou dispositivo. Em
   * excluições, `deletedId` indica o registro removido (quando conhecido).
   */
  subscribe(onRemoteChange: (deletedId?: string) => void): () => void
}

/** Falha de rede (sem internet ou servidor inalcançável): a operação pode ser repetida depois. */
export class NetworkError extends Error {
  constructor(message = 'Sem conexão com o servidor. Verifique sua internet.') {
    super(message)
    this.name = 'NetworkError'
  }
}

/** Sem conexão e sem cópia local dos dados para mostrar (primeira abertura neste aparelho). */
export class OfflineError extends Error {
  constructor() {
    super('Sem conexão e ainda não há uma cópia dos seus dados neste aparelho.')
    this.name = 'OfflineError'
  }
}

/** Erro causado pela rede (e não por uma recusa do servidor)? */
export function isNetworkError(e: unknown): boolean {
  if (e instanceof NetworkError) return true
  const msg = e instanceof Error ? e.message : String(e)
  if (/failed to fetch|networkerror|load failed|network request failed|fetch failed/i.test(msg)) return true
  // Um TypeError qualquer é erro de programação, não de rede (antes ele prendia a
  // operação na fila para sempre e o app mostrava "Offline" com internet).
  // Só conta como rede se o navegador estiver mesmo sem conexão.
  return e instanceof TypeError && typeof navigator !== 'undefined' && !navigator.onLine
}

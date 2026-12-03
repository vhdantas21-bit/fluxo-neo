import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { clearOfflineData } from '@/data/offlineRepository'
import type { Session, User } from '@supabase/supabase-js'
import { isSupabaseConfigured, supabase } from '@/lib/supabase'

interface AuthApi {
  /** 'local' quando o Supabase não está configurado (sem autenticação). */
  mode: 'local' | 'supabase'
  loading: boolean
  session: Session | null
  user: User | null
  /** Verdadeiro após abrir o link de recuperação de senha. */
  recovering: boolean
  signIn: (email: string, password: string) => Promise<void>
  signUp: (email: string, password: string, name: string) => Promise<{ needsConfirmation: boolean }>
  /** Leva à tela do Google; ao voltar, a sessão é criada sozinha. */
  signInWithGoogle: () => Promise<void>
  /** Erro devolvido pelo Google/Supabase ao voltar para o app (ex.: acesso negado). */
  oauthError: string | null
  clearOAuthError: () => void
  sendPasswordReset: (email: string) => Promise<void>
  updatePassword: (password: string) => Promise<void>
  signOut: () => Promise<void>
  /** Exclui a conta e todos os dados no servidor (sem volta) e sai. */
  deleteAccount: () => Promise<void>
}

const AuthContext = createContext<AuthApi | null>(null)

function translateAuthError(message: string): string {
  const m = message.toLowerCase()
  if (m.includes('invalid login')) return 'Email ou senha incorretos.'
  if (m.includes('email not confirmed')) return 'Confirme seu email antes de entrar.'
  if (m.includes('already registered')) return 'Já existe uma conta com este email.'
  if (m.includes('password should be')) return 'A senha deve ter pelo menos 8 caracteres.'
  if (m.includes('rate limit')) return 'Muitas tentativas. Aguarde um pouco e tente novamente.'
  if (m.includes('fetch')) return 'Sem conexão com o servidor. Verifique sua internet.'
  if (m.includes('provider is not enabled') || m.includes('unsupported provider')) return 'Entrar com o Google ainda não está disponível.'
  if (m.includes('access_denied') || m.includes('access denied')) return 'O acesso pelo Google foi cancelado.'
  if (m.includes('exchange external code') || m.includes('server_error'))
    return 'Não foi possível concluir a entrada com o Google. Tente de novo em instantes ou entre com email e senha.'
  return message
}

/**
 * Lido uma única vez, ao abrir o app: se o retorno do Google trouxe um erro, a
 * rota ainda nem redirecionou para /entrar (o que apagaria os parâmetros).
 */
function readOAuthError(): string | null {
  if (typeof window === 'undefined') return null
  const params = new URLSearchParams(window.location.search)
  const hash = new URLSearchParams(window.location.hash.slice(1))
  const err = params.get('error_description') ?? hash.get('error_description') ?? params.get('error') ?? hash.get('error')
  if (!err) return null
  return translateAuthError(err.replace(/\+/g, ' '))
}
const initialOAuthError = readOAuthError()

function db() {
  if (!supabase) throw new Error('O Supabase não está configurado.')
  return supabase
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(isSupabaseConfigured)
  const [recovering, setRecovering] = useState(false)
  const [oauthError, setOAuthError] = useState<string | null>(initialOAuthError)

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoading(false)
    })
    let lastUserId: string | undefined
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === 'PASSWORD_RECOVERY') setRecovering(true)
      // Sessão encerrada (expirou, revogada ou saída noutra aba): a cópia offline
      // das tarefas não fica no aparelho. Alterações ainda não enviadas ficam
      // guardadas para quando a mesma pessoa entrar de novo.
      if (event === 'SIGNED_OUT' && lastUserId) clearOfflineData(lastUserId, { keepQueue: true })
      lastUserId = s?.user?.id ?? lastUserId
      if (event === 'SIGNED_OUT') lastUserId = undefined
      setSession(s)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  const api = useMemo<AuthApi>(
    () => ({
      mode: isSupabaseConfigured ? 'supabase' : 'local',
      loading,
      session,
      user: session?.user ?? null,
      recovering,
      async signIn(email, password) {
        const { error } = await db().auth.signInWithPassword({ email, password })
        if (error) throw new Error(translateAuthError(error.message))
      },
      async signUp(email, password, name) {
        const { data, error } = await db().auth.signUp({
          email,
          password,
          options: { data: { full_name: name }, emailRedirectTo: `${window.location.origin}/` },
        })
        if (error) throw new Error(translateAuthError(error.message))
        return { needsConfirmation: !data.session }
      },
      async signInWithGoogle() {
        const { error } = await db().auth.signInWithOAuth({
          provider: 'google',
          // select_account: deixa escolher a conta Google mesmo já tendo uma aberta.
          options: { redirectTo: `${window.location.origin}/`, queryParams: { prompt: 'select_account' } },
        })
        if (error) throw new Error(translateAuthError(error.message))
      },
      oauthError,
      clearOAuthError: () => setOAuthError(null),
      async sendPasswordReset(email) {
        const { error } = await db().auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/redefinir-senha`,
        })
        if (error) throw new Error(translateAuthError(error.message))
      },
      async updatePassword(password) {
        const { error } = await db().auth.updateUser({ password })
        if (error) throw new Error(translateAuthError(error.message))
        setRecovering(false)
      },
      async deleteAccount() {
        const client = db()
        const id = session?.user.id
        const { error } = await client.rpc('delete_my_account')
        if (error) {
          if (error.code === 'PGRST202' || error.message.includes('delete_my_account'))
            throw new Error('A exclusão de conta ainda não está disponível. Escreva para fluxoneosupport@gmail.com.')
          throw new Error(translateAuthError(error.message))
        }
        if (id) clearOfflineData(id)
        // A conta já não existe no servidor: encerra só a sessão deste aparelho.
        await client.auth.signOut({ scope: 'local' }).catch(() => undefined)
      },
      async signOut() {
        const { error } = await db().auth.signOut()
        if (error) throw new Error(translateAuthError(error.message))
      },
    }),
    [loading, session, recovering, oauthError],
  )

  return <AuthContext.Provider value={api}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth fora do AuthProvider')
  return ctx
}

import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { MailCheck } from 'lucide-react'
import { useAuth } from '@/auth/AuthProvider'
import { Button } from '@/components/ui/Button'
import { Field, Input } from '@/components/ui/Form'
import { useToast } from '@/components/ui/Toast'
import { Logo } from '@/components/layout/Logo'
import { errorMessage } from '@/lib/utils'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function AuthLayout({ title, subtitle, children, footer }: { title: string; subtitle: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm animate-slide-up">
        <Logo className="mb-10 justify-center" />
        <div className="rounded-2xl border border-line bg-surface p-6 shadow-card sm:p-7">
          <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
          <p className="mt-1 mb-6 text-sm text-fg-subtle">{subtitle}</p>
          {children}
        </div>
        {footer && <div className="mt-6 text-center text-sm text-fg-subtle">{footer}</div>}
        <p className="mt-4 text-center text-xs text-fg-subtle">
          <Link to="/privacidade" className="hover:text-fg">
            Privacidade
          </Link>
          <span className="mx-2" aria-hidden>
            ·
          </span>
          <Link to="/termos" className="hover:text-fg">
            Termos
          </Link>
          <span className="mx-2" aria-hidden>
            ·
          </span>
          <a href="mailto:fluxoneosupport@gmail.com" className="hover:text-fg">
            Suporte
          </a>
        </p>
      </div>
    </div>
  )
}

function FormError({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <p role="alert" className="rounded-lg border border-accent/40 bg-accent/10 px-3 py-2 text-[13px] text-accent-text">
      {message}
    </p>
  )
}

/** "G" oficial do Google, nas cores da marca (as diretrizes do Google pedem o logotipo intacto). */
function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" className="h-[18px] w-[18px]" aria-hidden>
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  )
}

/** Botão "Continuar com o Google" + divisória "ou com email". */
function GoogleSignIn({ onError }: { onError: (message: string | null) => void }) {
  const { signInWithGoogle } = useAuth()
  const [loading, setLoading] = useState(false)
  const go = async () => {
    onError(null)
    setLoading(true)
    try {
      await signInWithGoogle() // sai do app para a página do Google
    } catch (err) {
      onError(errorMessage(err))
      setLoading(false)
    }
  }
  return (
    <>
      <button
        type="button"
        onClick={go}
        disabled={loading}
        aria-busy={loading}
        className="flex h-10 w-full items-center justify-center gap-2.5 rounded-lg border border-line bg-surface-2 text-sm font-medium text-fg transition-colors hover:border-fg/25 hover:bg-fg/5 focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:outline-none disabled:opacity-60"
      >
        {loading ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-fg/25 border-t-fg" aria-hidden /> : <GoogleLogo />}
        Continuar com o Google
      </button>
      <div className="my-5 flex items-center gap-3 text-xs text-fg-subtle" role="separator">
        <span className="h-px flex-1 bg-line" />
        ou com email
        <span className="h-px flex-1 bg-line" />
      </div>
    </>
  )
}

/** Erro trazido do retorno do Google (mostrado uma vez). */
function useOAuthErrorOnce(): [string | null, (m: string | null) => void] {
  const { oauthError, clearOAuthError } = useAuth()
  const [error, setError] = useState<string | null>(oauthError)
  useEffect(() => {
    if (oauthError) clearOAuthError()
  }, [oauthError, clearOAuthError])
  return [error, setError]
}

export function LoginPage() {
  const { signIn } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useOAuthErrorOnce()
  const [loading, setLoading] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!EMAIL_RE.test(email)) return setError('Digite um email válido.')
    if (!password) return setError('Digite a senha.')
    setError(null)
    setLoading(true)
    try {
      await signIn(email.trim(), password)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout
      title="Entrar"
      subtitle="Que bom ter você de volta. Vamos fazer acontecer."
      footer={
        <>
          Ainda não tem conta?{' '}
          <Link to="/cadastro" className="font-medium text-primary-text hover:underline">
            Criar conta
          </Link>
        </>
      }
    >
      <GoogleSignIn onError={setError} />
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <Field label="Email" htmlFor="email">
          <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
        </Field>
        <Field label="Senha" htmlFor="password">
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>
        <div className="-mt-1 text-right">
          <Link to="/recuperar-senha" className="text-[13px] text-primary-text hover:underline">
            Esqueceu a senha?
          </Link>
        </div>
        <FormError message={error} />
        <Button type="submit" variant="primary" loading={loading} className="w-full">
          Entrar
        </Button>
      </form>
    </AuthLayout>
  )
}

export function RegisterPage() {
  const { signUp } = useAuth()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useOAuthErrorOnce()
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return setError('Diga como você quer ser chamado.')
    if (!EMAIL_RE.test(email)) return setError('Digite um email válido.')
    if (password.length < 8) return setError('A senha deve ter pelo menos 8 caracteres.')
    setError(null)
    setLoading(true)
    try {
      const { needsConfirmation } = await signUp(email.trim(), password, name.trim().slice(0, 80))
      if (needsConfirmation) setSent(true)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  if (sent)
    return (
      <AuthLayout title="Confirme seu email" subtitle={`Enviamos um link de confirmação para ${email}.`}>
        <div className="flex flex-col items-center gap-4 text-center">
          <MailCheck size={32} className="text-primary-text" aria-hidden />
          <p className="text-sm text-fg-muted">Abra o link do email para ativar a conta e depois entre.</p>
          <Link to="/entrar" className="text-sm font-medium text-primary-text hover:underline">
            Voltar a entrar
          </Link>
        </div>
      </AuthLayout>
    )

  return (
    <AuthLayout
      title="Criar conta"
      subtitle="Organize suas tarefas e sincronize entre dispositivos."
      footer={
        <>
          Já tem conta?{' '}
          <Link to="/entrar" className="font-medium text-primary-text hover:underline">
            Entrar
          </Link>
        </>
      }
    >
      <GoogleSignIn onError={setError} />
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <Field label="Nome" htmlFor="name">
          <Input id="name" autoComplete="name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} autoFocus />
        </Field>
        <Field label="Email" htmlFor="email">
          <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Senha" htmlFor="password" hint="Mínimo de 8 caracteres.">
          <Input id="password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <FormError message={error} />
        <Button type="submit" variant="primary" loading={loading} className="w-full">
          Criar conta
        </Button>
        <p className="text-center text-xs leading-relaxed text-fg-subtle">
          Ao criar a conta, com email ou com o Google, você concorda com os{' '}
          <Link to="/termos" className="text-primary-text hover:underline">
            Termos de Uso
          </Link>{' '}
          e a{' '}
          <Link to="/privacidade" className="text-primary-text hover:underline">
            Política de Privacidade
          </Link>
          .
        </p>
      </form>
    </AuthLayout>
  )
}

export function ForgotPasswordPage() {
  const { sendPasswordReset } = useAuth()
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!EMAIL_RE.test(email)) return setError('Digite um email válido.')
    setError(null)
    setLoading(true)
    try {
      await sendPasswordReset(email.trim())
      setSent(true)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout
      title="Recuperar senha"
      subtitle={sent ? 'Verifique sua caixa de entrada.' : 'Enviaremos um link para definir uma nova senha.'}
      footer={
        <Link to="/entrar" className="font-medium text-primary-text hover:underline">
          Voltar a entrar
        </Link>
      }
    >
      {sent ? (
        <p className="text-sm text-fg-muted">
          Se existir uma conta com <strong className="text-fg">{email}</strong>, você vai receber um email com instruções em breve.
        </p>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          <Field label="Email" htmlFor="email">
            <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
          </Field>
          <FormError message={error} />
          <Button type="submit" variant="primary" loading={loading} className="w-full">
            Enviar link
          </Button>
        </form>
      )}
    </AuthLayout>
  )
}

export function ResetPasswordPage() {
  const { updatePassword, session } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  if (!session)
    return (
      <AuthLayout title="Link inválido ou expirado" subtitle="Peça um novo link de recuperação.">
        <Link to="/recuperar-senha" className="text-sm font-medium text-primary-text hover:underline">
          Pedir novo link
        </Link>
      </AuthLayout>
    )

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (password.length < 8) return setError('A senha deve ter pelo menos 8 caracteres.')
    if (password !== confirm) return setError('As senhas não coincidem.')
    setError(null)
    setLoading(true)
    try {
      await updatePassword(password)
      toast.success('Senha atualizada.')
      navigate('/', { replace: true })
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout title="Nova senha" subtitle="Escolha uma senha nova para sua conta.">
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <Field label="Nova senha" htmlFor="password" hint="Mínimo de 8 caracteres.">
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoFocus
          />
        </Field>
        <Field label="Confirmar senha" htmlFor="confirm">
          <Input id="confirm" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </Field>
        <FormError message={error} />
        <Button type="submit" variant="primary" loading={loading} className="w-full">
          Salvar senha
        </Button>
      </form>
    </AuthLayout>
  )
}

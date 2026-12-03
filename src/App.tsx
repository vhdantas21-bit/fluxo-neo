import { Suspense, useMemo, type ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AuthProvider, useAuth } from '@/auth/AuthProvider'
import { LocalRepository } from '@/data/localRepository'
import { SupabaseRepository } from '@/data/supabaseRepository'
import { OfflineRepository } from '@/data/offlineRepository'
import { supabase } from '@/lib/supabase'
import { DataProvider } from '@/store/DataProvider'
import { ToastProvider } from '@/components/ui/Toast'
import { ConfirmProvider } from '@/components/ui/Confirm'
import { Spinner } from '@/components/ui/misc'
import { HidePreloadOnMount } from '@/lib/preload'
import { TaskModalProvider } from '@/components/tasks/TaskModalProvider'
import { AppShell } from '@/components/layout/AppShell'
import {
  BacklogPage,
  BoardPage,
  DashboardPage,
  MyDayPage,
  ForgotPasswordPage,
  LoginPage,
  NotFoundPage,
  ProjectDetailPage,
  ProjectsPage,
  RegisterPage,
  ResetPasswordPage,
  SearchPage,
  SettingsPage,
  StatsPage,
  WeekSummaryPage,
  AgendaPage,
  PrivacyPage,
  TermsPage,
  prefetchRoute,
} from '@/pages/lazyPages'

// Baixa a página do endereço de entrada em paralelo com o restante da abertura.
prefetchRoute(window.location.pathname)

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <ConfirmProvider>
          <AuthProvider>
            <AppRoutes />
          </AuthProvider>
        </ConfirmProvider>
      </ToastProvider>
    </BrowserRouter>
  )
}

/** Páginas públicas: abrem com ou sem conta (o Google e a LGPD exigem que sejam acessíveis a todos). */
const PUBLIC_PAGES: Record<string, ReactNode> = { '/privacidade': <PrivacyPage />, '/termos': <TermsPage /> }

function AppRoutes() {
  const { mode, loading, session, recovering } = useAuth()
  const { pathname } = useLocation()
  const publicPage = PUBLIC_PAGES[pathname.replace(/\/+$/, '') || '/']

  if (publicPage)
    return (
      <Suspense fallback={<FullScreenSpinner />}>
        {publicPage}
        <HidePreloadOnMount />
      </Suspense>
    )

  if (loading)
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <Spinner label="Iniciando…" />
      </div>
    )

  // Supabase configurado e sem sessão: só as páginas de autenticação.
  if (mode === 'supabase' && !session)
    return (
      <Suspense fallback={<FullScreenSpinner />}>
        <Routes>
          <Route path="/entrar" element={<LoginPage />} />
          <Route path="/cadastro" element={<RegisterPage />} />
          <Route path="/recuperar-senha" element={<ForgotPasswordPage />} />
          <Route path="/redefinir-senha" element={<ResetPasswordPage />} />
          <Route path="*" element={<RedirectToLogin />} />
        </Routes>
        {/* Só monta quando a página de login já carregou: aí o preload pode sair. */}
        <HidePreloadOnMount />
      </Suspense>
    )

  if (recovering)
    return (
      <Suspense fallback={<FullScreenSpinner />}>
        <Routes>
          <Route path="*" element={<ResetPasswordPage />} />
        </Routes>
        <HidePreloadOnMount />
      </Suspense>
    )

  return (
    <Workspace>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<DashboardPage />} />
          <Route path="meu-dia" element={<MyDayPage />} />
          <Route path="quadro" element={<BoardPage />} />
          <Route path="backlog" element={<BacklogPage />} />
          <Route path="projetos" element={<ProjectsPage />} />
          <Route path="projetos/:id" element={<ProjectDetailPage />} />
          <Route path="semana" element={<WeekSummaryPage />} />
          <Route path="calendario" element={<Navigate to="/" replace />} />
          <Route path="agenda" element={<AgendaPage />} />
          <Route path="estatisticas" element={<StatsPage />} />
          <Route path="configuracoes" element={<SettingsPage />} />
          <Route path="pesquisa" element={<SearchPage />} />
          <Route path="entrar" element={<Navigate to="/" replace />} />
          <Route path="cadastro" element={<Navigate to="/" replace />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Workspace>
  )
}

function FullScreenSpinner() {
  return (
    <div className="flex min-h-dvh items-center justify-center">
      <Spinner label="Carregando…" />
    </div>
  )
}

function RedirectToLogin() {
  const location = useLocation()
  return <Navigate to="/entrar" replace state={{ from: location.pathname }} />
}

/** Escolhe o backend de dados e monta os fornecedores da área de trabalho. */
function Workspace({ children }: { children: ReactNode }) {
  const { mode, user } = useAuth()
  const userId = user?.id
  const repo = useMemo(
    () =>
      mode === 'supabase' && supabase && userId
        ? new OfflineRepository(new SupabaseRepository(supabase, userId), userId)
        : new LocalRepository(),
    [mode, userId],
  )
  return (
    <DataProvider key={userId ?? 'local'} repo={repo}>
      <TaskModalProvider>{children}</TaskModalProvider>
    </DataProvider>
  )
}

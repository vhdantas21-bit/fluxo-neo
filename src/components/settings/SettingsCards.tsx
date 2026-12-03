import { useState } from 'react'
import { Bell, BellOff, BellRing, TriangleAlert } from 'lucide-react'
import { useAuth } from '@/auth/AuthProvider'
import { Button } from '@/components/ui/Button'
import { Field, Input } from '@/components/ui/Form'
import { Modal } from '@/components/ui/Modal'
import { Card } from '@/components/ui/misc'
import { useToast } from '@/components/ui/Toast'
import { disableNotifications, enableNotifications, showNotification, useNotifyState } from '@/lib/notifications'
import { cn, errorMessage } from '@/lib/utils'

/** Liga/desliga os avisos de lembretes e horários neste aparelho. */
export function NotificationsCard() {
  const state = useNotifyState()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const on = state === 'on'

  const toggle = async () => {
    if (on) {
      disableNotifications()
      toast.success('Notificações desligadas neste aparelho.')
      return
    }
    setBusy(true)
    const next = await enableNotifications()
    setBusy(false)
    if (next === 'on') {
      toast.success('Notificações ligadas.')
      void showNotification('Notificações ligadas', 'Você será avisado na hora dos lembretes e das tarefas com horário.', '/agenda', 'fluxo-test')
    } else if (next === 'denied') toast.error('O navegador bloqueou as notificações. Libere nas configurações do site.')
  }

  return (
    <Card>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            {on ? <BellRing size={16} className="text-ember-fg" aria-hidden /> : <Bell size={16} className="text-fg-subtle" aria-hidden />}
            Notificações
          </h2>
          <p className="mt-1 text-[13px] leading-relaxed text-fg-subtle">
            Aviso na hora dos <strong className="font-medium text-fg-muted">lembretes</strong> e das{' '}
            <strong className="font-medium text-fg-muted">tarefas com horário</strong>, enquanto o FLUXO NEO estiver aberto (pode ser noutra aba
            ou minimizado). Vale só para este aparelho.
          </p>
        </div>
        {state !== 'unsupported' && state !== 'denied' && (
          <button
            type="button"
            role="switch"
            aria-checked={on}
            aria-label="Notificações"
            disabled={busy}
            onClick={() => void toggle()}
            className={cn(
              'relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition-colors focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:outline-none disabled:opacity-60',
              on ? 'bg-primary' : 'bg-line-strong',
            )}
          >
            <span className={cn('absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform', on && 'translate-x-5')} />
          </button>
        )}
      </div>
      {state === 'denied' && (
        <p className="mt-3 flex items-start gap-2 rounded-xl border border-accent/30 bg-accent/10 px-3 py-2.5 text-[13px] text-accent-text">
          <BellOff size={15} className="mt-0.5 shrink-0" aria-hidden />
          O navegador está bloqueando as notificações deste site. Clique no cadeado ao lado do endereço, permita “Notificações” e recarregue a
          página.
        </p>
      )}
      {state === 'unsupported' && (
        <p className="mt-3 text-[13px] text-fg-subtle">
          Este navegador não tem notificações. No iPhone, adicione o FLUXO NEO à Tela de Início (Compartilhar → Adicionar à Tela de Início) e abra
          por lá.
        </p>
      )}
      {on && (
        <Button
          size="sm"
          variant="ghost"
          className="mt-3 -ml-2"
          onClick={() => void showNotification('Teste do FLUXO NEO', 'As notificações estão funcionando.', '/agenda', 'fluxo-test')}
        >
          Enviar uma notificação de teste
        </Button>
      )}
    </Card>
  )
}

const CONFIRM_WORD = 'EXCLUIR'

/** Excluir a conta (LGPD): apaga tudo no servidor e sai. Pede para digitar EXCLUIR. */
export function DeleteAccountCard({ onExport }: { onExport: () => void }) {
  const { user, deleteAccount } = useAuth()
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const ok = typed.trim().toUpperCase() === CONFIRM_WORD

  const run = async () => {
    if (!ok) return
    setBusy(true)
    try {
      await deleteAccount()
      toast.success('Sua conta e seus dados foram excluídos.')
    } catch (err) {
      toast.error(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <Card className="border-accent/30">
      <h2 className="flex items-center gap-2 text-sm font-semibold text-accent-text">
        <TriangleAlert size={16} aria-hidden /> Excluir conta
      </h2>
      <p className="mt-1 mb-4 text-[13px] leading-relaxed text-fg-subtle">
        Apaga para sempre a sua conta e tudo o que está nela: tarefas, projetos, categorias, lembretes e perfil. Não dá para desfazer.
      </p>
      <Button variant="danger" onClick={() => setOpen(true)}>
        Excluir minha conta
      </Button>

      <Modal
        open={open}
        onClose={() => {
          if (busy) return
          setOpen(false)
          setTyped('')
        }}
        title="Excluir a conta?"
        description={user?.email ? `Conta: ${user.email}` : undefined}
        size="sm"
        footer={
          <>
            <Button onClick={() => setOpen(false)} disabled={busy}>
              Cancelar
            </Button>
            <Button variant="danger" onClick={() => void run()} disabled={!ok} loading={busy}>
              Excluir para sempre
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4 text-[13px] leading-relaxed text-fg-muted">
          <p>
            Tudo será apagado dos nossos servidores e você sairá do app. Se entrar de novo com o mesmo email ou com o Google, começará uma conta
            nova, vazia.
          </p>
          <p>
            Quer guardar uma cópia antes?{' '}
            <button type="button" onClick={onExport} className="font-medium text-primary-text hover:underline">
              Exportar meus dados (JSON)
            </button>
          </p>
          <Field label={`Para confirmar, digite ${CONFIRM_WORD}`} htmlFor="confirm-delete">
            <Input
              id="confirm-delete"
              data-autofocus
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoComplete="off"
              autoCapitalize="characters"
              onKeyDown={(e) => e.key === 'Enter' && void run()}
            />
          </Field>
        </div>
      </Modal>
    </Card>
  )
}

import { useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { Check, Clock, History, Plus, Sparkles, Sun, X } from 'lucide-react'
import { useData } from '@/store/DataProvider'
import { useTaskModal } from '@/components/tasks/TaskModalProvider'
import { ColorDot, DueChip, PriorityBadge } from '@/components/tasks/TaskBits'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Form'
import { Card, PageHeader } from '@/components/ui/misc'
import { formatLong, fromDateOnly } from '@/lib/dates'
import { useToday } from '@/lib/today'
import { cn } from '@/lib/utils'
import { PRIORITY_WEIGHT, type Task } from '@/types'

/**
 * Meu dia: a lista curta do que você escolheu fazer hoje, separada do quadro
 * inteiro. O que não foi concluído aparece no dia seguinte em "Ficou de ontem",
 * para trazer de volta ou dispensar. Abaixo, sugestões (atrasadas, prazo hoje,
 * em andamento, alta prioridade) para escolher com um clique.
 */
export function MyDayPage() {
  const { data, createTask, moveTask, setMyDay } = useData()
  const { openTask } = useTaskModal()
  const today = useToday()
  const [quick, setQuick] = useState('')

  const active = useMemo(() => data.tasks.filter((t) => !t.archivedAt), [data.tasks])

  const mine = useMemo(
    () =>
      active
        .filter((t) => t.myDay === today)
        .sort(
          (a, b) =>
            Number(a.status === 'done') - Number(b.status === 'done') ||
            (a.startTime ?? '99').localeCompare(b.startTime ?? '99') ||
            PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority] ||
            a.position - b.position,
        ),
    [active, today],
  )
  const leftover = useMemo(() => active.filter((t) => t.myDay && t.myDay < today && t.status !== 'done'), [active, today])
  const suggestions = useMemo(() => {
    const reason = (t: Task): [number, string] | null => {
      if (t.dueDate && t.dueDate < today) return [0, 'Atrasada']
      if (t.dueDate === today) return [1, 'Prazo hoje']
      if (t.status === 'doing') return [2, 'Em andamento']
      if (t.startDate && t.startDate <= today && t.status === 'todo') return [3, 'Começa hoje']
      if (t.priority === 'high' && t.status === 'todo') return [4, 'Alta prioridade']
      return null
    }
    return active
      .filter((t) => t.status !== 'done' && t.status !== 'backlog' && t.myDay !== today && !(t.myDay && t.myDay < today))
      .map((t) => ({ t, r: reason(t) }))
      .filter((x): x is { t: Task; r: [number, string] } => !!x.r)
      .sort((a, b) => a.r[0] - b.r[0] || PRIORITY_WEIGHT[b.t.priority] - PRIORITY_WEIGHT[a.t.priority])
      .slice(0, 8)
  }, [active, today])

  const done = mine.filter((t) => t.status === 'done').length
  const total = mine.length
  const pct = total ? Math.round((done / total) * 100) : 0
  const dateLabel = formatLong(fromDateOnly(today)).replace(/ de \d{4}$/, '')

  const addQuick = (e: FormEvent) => {
    e.preventDefault()
    const title = quick.trim()
    if (!title) return
    createTask({
      title: title.slice(0, 200),
      description: '',
      status: 'todo',
      priority: 'medium',
      startDate: null,
      dueDate: null,
      startTime: null,
      endTime: null,
      myDay: today,
      projectId: null,
      categoryId: null,
      notes: '',
      recurrence: null,
      subtasks: [],
    })
    setQuick('')
  }

  const toggleDone = (t: Task) => moveTask(t.id, t.status === 'done' ? 'todo' : 'done')

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Meu dia" description={dateLabel.charAt(0).toUpperCase() + dateLabel.slice(1)} />

      <section className="surface-panel relative mb-6 overflow-hidden rounded-2xl p-5 sm:p-6 [box-shadow:inset_0_3px_0_var(--color-brand-orange),var(--shadow-card)]">
        <div className="flex items-center gap-5">
          <ProgressRing pct={pct} />
          <div className="min-w-0 flex-1">
            <p className="text-lg font-semibold tracking-tight">
              {total === 0
                ? 'O que vai ser feito hoje?'
                : done === total
                  ? 'Tudo feito por hoje. 🎉'
                  : `${done} de ${total} concluída${total === 1 ? '' : 's'}`}
            </p>
            <p className="mt-0.5 text-sm text-fg-subtle">
              {total === 0
                ? 'Escolha poucas tarefas: as sugestões abaixo ajudam.'
                : done === total
                  ? 'Bom trabalho. Amanhã a lista começa vazia.'
                  : `Falta${total - done === 1 ? '' : 'm'} ${total - done}. Um passo de cada vez.`}
            </p>
          </div>
        </div>
        <form onSubmit={addQuick} className="mt-5 flex gap-2">
          <Input
            value={quick}
            onChange={(e) => setQuick(e.target.value)}
            placeholder="Adicionar uma tarefa ao Meu dia…"
            aria-label="Nova tarefa para hoje"
            maxLength={200}
          />
          <Button type="submit" variant="primary" disabled={!quick.trim()} aria-label="Adicionar">
            <Plus size={16} aria-hidden /> <span className="hidden sm:inline">Adicionar</span>
          </Button>
        </form>
      </section>

      {mine.length > 0 && (
        <Section icon={<Sun size={15} />} title="Hoje" tone="text-ember-fg">
          {mine.map((t) => (
            <Row
              key={t.id}
              task={t}
              onToggle={() => toggleDone(t)}
              onOpen={() => openTask(t.id)}
              action={
                <IconAction label="Tirar do Meu dia" onClick={() => setMyDay([t.id], null)}>
                  <X size={15} />
                </IconAction>
              }
            />
          ))}
        </Section>
      )}

      {leftover.length > 0 && (
        <Section
          icon={<History size={15} />}
          title="Ficou de ontem"
          tone="text-fg-muted"
          actions={
            <>
              <Button size="sm" variant="ghost" onClick={() => setMyDay(leftover.map((t) => t.id), null)}>
                Dispensar
              </Button>
              <Button size="sm" onClick={() => setMyDay(leftover.map((t) => t.id), today)}>
                Trazer tudo para hoje
              </Button>
            </>
          }
        >
          {leftover.map((t) => (
            <Row
              key={t.id}
              task={t}
              muted
              onToggle={() => toggleDone(t)}
              onOpen={() => openTask(t.id)}
              action={
                <IconAction label="Trazer para hoje" onClick={() => setMyDay([t.id], today)}>
                  <Plus size={16} />
                </IconAction>
              }
            />
          ))}
        </Section>
      )}

      <Section icon={<Sparkles size={15} />} title="Sugestões" tone="text-primary-text">
        {suggestions.length === 0 ? (
          <p className="px-2 py-3 text-sm text-fg-subtle">Nada urgente por aqui. Escolha no quadro pelo menu ⋯ da tarefa → “Adicionar ao Meu dia”.</p>
        ) : (
          suggestions.map(({ t, r }) => (
            <Row
              key={t.id}
              task={t}
              reason={r[1]}
              onToggle={() => toggleDone(t)}
              onOpen={() => openTask(t.id)}
              action={
                <IconAction label="Adicionar ao Meu dia" onClick={() => setMyDay([t.id], today)} primary>
                  <Plus size={16} />
                </IconAction>
              }
            />
          ))
        )}
      </Section>
    </div>
  )
}

function ProgressRing({ pct }: { pct: number }) {
  const r = 26
  const c = 2 * Math.PI * r
  return (
    <div className="relative h-16 w-16 shrink-0" role="img" aria-label={`${pct}% do dia concluído`}>
      <svg viewBox="0 0 64 64" className="h-full w-full -rotate-90">
        <circle cx="32" cy="32" r={r} fill="none" strokeWidth="6" className="stroke-surface-3" />
        <circle
          cx="32"
          cy="32"
          r={r}
          fill="none"
          strokeWidth="6"
          strokeLinecap="round"
          stroke="var(--color-brand-orange)"
          strokeDasharray={c}
          strokeDashoffset={c - (c * pct) / 100}
          className="transition-[stroke-dashoffset] duration-700 ease-out"
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center">
        {pct === 100 ? <Check size={22} className="text-ember-fg" aria-hidden /> : <Sun size={20} className="text-ember-fg" aria-hidden />}
      </span>
    </div>
  )
}

function Section({ icon, title, tone, actions, children }: { icon: ReactNode; title: string; tone: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <Card className="mb-5 p-3 sm:p-4">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2 px-2 pt-1">
        <h2 className={cn('flex items-center gap-1.5 text-xs font-semibold tracking-wide uppercase', tone)}>
          <span aria-hidden>{icon}</span> {title}
        </h2>
        {actions && <div className="flex gap-1.5">{actions}</div>}
      </div>
      <ul className="flex flex-col">{children}</ul>
    </Card>
  )
}

function IconAction({ label, onClick, primary, children }: { label: string; onClick: () => void; primary?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn(
        'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors',
        primary ? 'bg-primary/15 text-primary-text hover:bg-primary hover:text-white' : 'text-fg-subtle hover:bg-fg/5 hover:text-fg',
      )}
    >
      {children}
    </button>
  )
}

function Row({
  task,
  onToggle,
  onOpen,
  action,
  reason,
  muted,
}: {
  task: Task
  onToggle: () => void
  onOpen: () => void
  action: ReactNode
  reason?: string
  muted?: boolean
}) {
  const { data } = useData()
  const project = task.projectId ? data.projects.find((p) => p.id === task.projectId) : null
  const done = task.status === 'done'
  return (
    <li className="group flex items-center gap-2 rounded-xl px-2 py-2 hover:bg-fg/[0.04]">
      <button
        type="button"
        onClick={onToggle}
        aria-label={done ? `Reabrir “${task.title}”` : `Concluir “${task.title}”`}
        aria-pressed={done}
        className={cn(
          'flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors',
          done ? 'border-primary bg-primary text-white' : 'border-line-strong hover:border-primary',
        )}
      >
        {done && <Check size={14} strokeWidth={3} aria-hidden />}
      </button>
      <button type="button" onClick={onOpen} className="min-w-0 flex-1 text-left">
        <span className={cn('block truncate text-sm font-medium', done && 'text-fg-subtle line-through', muted && !done && 'text-fg-muted')}>{task.title}</span>
        <span className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-fg-subtle">
          {reason && <span className={cn('font-semibold', reason === 'Atrasada' ? 'text-accent-text' : 'text-primary-text')}>{reason}</span>}
          {task.startTime && (
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Clock size={11} aria-hidden />
              {task.startTime}
              {task.endTime ? `–${task.endTime}` : ''}
            </span>
          )}
          {!done && reason !== 'Atrasada' && reason !== 'Prazo hoje' && <DueChip task={task} />}
          {project && (
            <span className="inline-flex min-w-0 items-center gap-1">
              <ColorDot color={project.color} />
              <span className="truncate">{project.name}</span>
            </span>
          )}
          {task.priority === 'high' && !done && <PriorityBadge priority="high" />}
        </span>
      </button>
      {action}
    </li>
  )
}

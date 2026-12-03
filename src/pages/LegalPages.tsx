import { useEffect, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { Logo } from '@/components/layout/Logo'

/**
 * Política de Privacidade e Termos de Uso. Páginas públicas (abrem com ou sem
 * conta), exigidas pelo Google para o "Entrar com o Google" e pela LGPD.
 * Ao mudar o texto, atualize UPDATED_AT.
 */

const UPDATED_AT = '3 de dezembro de 2026'
const SUPPORT_EMAIL = 'fluxoneosupport@gmail.com'
const DEV_SITE = 'https://neo-digital-studio.vhdantas21.chatgpt.site/'

function LegalLayout({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  useEffect(() => {
    const prev = document.title
    document.title = `${title} · FLUXO NEO`
    window.scrollTo(0, 0)
    return () => {
      document.title = prev
    }
  }, [title])

  return (
    <div className="min-h-dvh px-4 py-10 sm:py-14">
      <div className="mx-auto w-full max-w-2xl animate-slide-up">
        <div className="mb-8 flex items-center justify-between gap-4">
          <Link to="/" aria-label="Ir para o FLUXO NEO">
            <Logo />
          </Link>
          <Link to="/" className="flex items-center gap-1.5 text-sm text-fg-subtle hover:text-fg">
            <ArrowLeft size={15} aria-hidden /> Voltar ao app
          </Link>
        </div>
        <article className="rounded-2xl border border-line bg-surface p-6 shadow-card sm:p-9 [box-shadow:inset_0_3px_0_var(--color-brand-blue),var(--shadow-card)]">
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          <p className="mt-1 text-xs text-fg-subtle">Última atualização: {UPDATED_AT}</p>
          <p className="mt-5 text-[15px] leading-relaxed text-fg-muted">{intro}</p>
          <div className="legal mt-2 text-[14px] leading-relaxed text-fg-muted [&_a]:text-primary-text [&_a]:underline-offset-2 [&_a:hover]:underline [&_h2]:mt-8 [&_h2]:mb-2 [&_h2]:text-base [&_h2]:font-semibold [&_h2]:text-fg [&_li]:mt-1.5 [&_p]:mt-3 [&_strong]:font-semibold [&_strong]:text-fg [&_ul]:mt-2 [&_ul]:list-disc [&_ul]:pl-5">
            {children}
          </div>
        </article>
        <p className="mt-6 text-center text-xs text-fg-subtle">
          <Link to="/privacidade" className="hover:text-fg">
            Política de Privacidade
          </Link>
          <span className="mx-2" aria-hidden>
            ·
          </span>
          <Link to="/termos" className="hover:text-fg">
            Termos de Uso
          </Link>
          <span className="mx-2" aria-hidden>
            ·
          </span>
          <a href={`mailto:${SUPPORT_EMAIL}`} className="hover:text-fg">
            Suporte
          </a>
        </p>
      </div>
    </div>
  )
}

const Mail = () => <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>

export function PrivacyPage() {
  return (
    <LegalLayout
      title="Política de Privacidade"
      intro="O FLUXO NEO é um app pessoal de tarefas, agenda e lembretes. Esta política explica, de forma direta, quais dados usamos, para quê e quais são os seus direitos, conforme a Lei Geral de Proteção de Dados (Lei nº 13.709/2018 — LGPD)."
    >
      <h2>1. Quem é o responsável</h2>
      <p>
        O FLUXO NEO é desenvolvido pela Neo Digital Studio (
        <a href={DEV_SITE} target="_blank" rel="noreferrer">
          site do desenvolvedor
        </a>
        ), que é a controladora dos dados tratados no app. Para qualquer assunto de privacidade, fale com a gente em <Mail />.
      </p>

      <h2>2. Quais dados usamos</h2>
      <ul>
        <li>
          <strong>Dados da conta:</strong> email, nome e, se você quiser, uma foto de perfil.
        </li>
        <li>
          <strong>Se entrar com o Google:</strong> recebemos do Google apenas seu nome, email e foto do perfil. Não temos acesso à sua
          senha, ao seu Gmail, à sua agenda nem a qualquer outro dado da conta Google.
        </li>
        <li>
          <strong>O que você cria no app:</strong> tarefas, subtarefas, projetos, categorias, datas, horários e lembretes.
        </li>
        <li>
          <strong>Dados técnicos mínimos:</strong> registros de acesso e de segurança mantidos pelos nossos fornecedores de infraestrutura
          (por exemplo, endereço IP e data do login), necessários para manter o serviço seguro.
        </li>
      </ul>
      <p>Não usamos ferramentas de análise de comportamento, publicidade nem rastreamento de terceiros.</p>

      <h2>3. Para que usamos</h2>
      <ul>
        <li>Criar e proteger a sua conta e permitir que você entre nela.</li>
        <li>Guardar e sincronizar suas tarefas entre os seus dispositivos.</li>
        <li>Enviar emails da conta: confirmação de cadastro, recuperação de senha e troca de email.</li>
        <li>Responder pedidos de suporte.</li>
      </ul>
      <p>
        A base legal é a <strong>execução do contrato</strong> (prestar o serviço que você pediu ao criar a conta, art. 7º, V, da LGPD) e o{' '}
        <strong>legítimo interesse</strong> na segurança do serviço (art. 7º, IX). <strong>Não vendemos</strong> seus dados e não os usamos
        para anúncios.
      </p>

      <h2>4. Com quem compartilhamos</h2>
      <p>Apenas com os fornecedores que fazem o app funcionar, cada um só com o necessário:</p>
      <ul>
        <li>
          <strong>Supabase</strong> — banco de dados e login (guarda sua conta e suas tarefas).
        </li>
        <li>
          <strong>Vercel</strong> — hospedagem do site do app.
        </li>
        <li>
          <strong>Google</strong> — login com o Google (se você escolher) e envio dos emails da conta.
        </li>
      </ul>
      <p>
        Esses serviços podem guardar dados em servidores fora do Brasil. Nesses casos, a transferência segue as garantias previstas na LGPD
        (arts. 33 a 36). Também podemos compartilhar dados se uma lei ou ordem judicial exigir.
      </p>

      <h2>5. Dados guardados no seu aparelho</h2>
      <p>
        Para o app abrir rápido e funcionar sem internet, o navegador guarda no seu aparelho a sua sessão, uma cópia das suas tarefas e as
        alterações ainda não enviadas, além de preferências como tema, menu recolhido e se as notificações estão ligadas. Não usamos cookies de rastreamento. Ao sair da
        conta, a cópia das tarefas é apagada deste aparelho.
      </p>

      <h2>6. Segurança</h2>
      <p>
        A conexão é sempre criptografada (HTTPS) e o banco de dados usa regras de acesso por usuário: cada conta só consegue ler e alterar
        os próprios dados. Nenhum sistema é 100% invulnerável, mas, se acontecer algum incidente que possa afetar você, avisaremos conforme
        a LGPD.
      </p>

      <h2>7. Por quanto tempo guardamos</h2>
      <p>
        Enquanto a sua conta existir. Ao excluir a conta em Configurações, ela e tudo o que você criou são apagados na hora; se preferir pedir por email, apagamos em até 30 dias, exceto o que a lei nos
        obrigue a manter por mais tempo (por exemplo, registros de acesso, guardados por até 6 meses pelo Marco Civil da Internet).
      </p>

      <h2>8. Seus direitos</h2>
      <p>Pela LGPD (art. 18), você pode, a qualquer momento:</p>
      <ul>
        <li>confirmar se tratamos seus dados e ter acesso a eles;</li>
        <li>corrigir dados incompletos ou desatualizados (nome e foto podem ser mudados direto em Configurações);</li>
        <li>
          levar seus dados para outro serviço — em <strong>Configurações → Exportar dados</strong> você baixa tudo em um arquivo;
        </li>
        <li>
          excluir a conta e os dados — direto em <strong>Configurações → Excluir conta</strong>, ou pedindo por email;
        </li>
        <li>saber com quem compartilhamos e revogar o acesso pelo Google (na sua conta Google, em “Apps conectados”).</li>
      </ul>
      <p>
        Para exercer qualquer direito, escreva para <Mail /> a partir do email da conta. Respondemos em até 15 dias. Você também pode
        reclamar à Autoridade Nacional de Proteção de Dados (ANPD).
      </p>

      <h2>9. Crianças e adolescentes</h2>
      <p>
        O FLUXO NEO não é direcionado a menores de 13 anos. Adolescentes devem usar o app com o conhecimento e a autorização dos pais ou
        responsáveis.
      </p>

      <h2>10. Mudanças nesta política</h2>
      <p>
        Se mudarmos algo importante, avisaremos no app ou por email antes de a mudança valer. A data no topo desta página mostra a última
        atualização.
      </p>
    </LegalLayout>
  )
}

export function TermsPage() {
  return (
    <LegalLayout
      title="Termos de Uso"
      intro="Estes termos são as regras de uso do FLUXO NEO. Ao criar uma conta ou usar o app, você concorda com eles. Leia também a nossa Política de Privacidade."
    >
      <h2>1. O serviço</h2>
      <p>
        O FLUXO NEO é um app de organização pessoal: quadro de tarefas, projetos, agenda e lembretes, com sincronização entre dispositivos.
        Ele é oferecido pela Neo Digital Studio (
        <a href={DEV_SITE} target="_blank" rel="noreferrer">
          site do desenvolvedor
        </a>
        ) e, no momento, é gratuito.
      </p>

      <h2>2. Sua conta</h2>
      <ul>
        <li>Você precisa informar um email válido e manter sua senha (ou sua conta Google) em segurança.</li>
        <li>Você é responsável pelo que acontece na sua conta. Se perceber um acesso indevido, troque a senha e fale com a gente.</li>
        <li>Menores de 13 anos não podem criar conta; adolescentes precisam da autorização dos responsáveis.</li>
      </ul>

      <h2>3. O seu conteúdo</h2>
      <p>
        As tarefas, projetos e lembretes que você cria são seus. Nós só os guardamos e processamos para fazer o app funcionar para você,
        como descrito na <Link to="/privacidade">Política de Privacidade</Link>. Você pode exportar tudo a qualquer momento em
        Configurações.
      </p>

      <h2>4. Uso permitido</h2>
      <p>Não é permitido usar o FLUXO NEO para:</p>
      <ul>
        <li>guardar ou divulgar conteúdo ilegal ou que viole direitos de outras pessoas;</li>
        <li>tentar acessar contas ou dados de outros usuários, ou burlar a segurança do app;</li>
        <li>sobrecarregar o serviço de propósito (por exemplo, com automações abusivas) ou fazer engenharia reversa para prejudicá-lo.</li>
      </ul>
      <p>Se esses termos forem descumpridos, podemos suspender ou encerrar a conta, avisando sempre que possível.</p>

      <h2>5. Disponibilidade</h2>
      <p>
        Trabalhamos para o app estar sempre no ar e seguro, mas ele é oferecido “no estado em que se encontra”: pode haver interrupções,
        manutenções e erros. Recomendamos exportar seus dados de tempos em tempos. Podemos mudar, melhorar ou encerrar funções; se formos
        encerrar o serviço, avisaremos com antecedência para que você possa exportar seus dados.
      </p>

      <h2>6. Responsabilidade</h2>
      <p>
        O FLUXO NEO é uma ferramenta de apoio à organização. Na medida permitida pela lei, não nos responsabilizamos por prejuízos indiretos
        causados por falhas, atrasos de lembretes ou perda de dados. Nada nestes termos limita os direitos que você tem pelo Código de
        Defesa do Consumidor.
      </p>

      <h2>7. Encerrar a conta</h2>
      <p>
        Você pode parar de usar o app quando quiser e excluir a conta e todos os dados em <strong>Configurações → Excluir conta</strong> (ou pedir pelo email <Mail />).
      </p>

      <h2>8. Mudanças nos termos</h2>
      <p>Se estes termos mudarem de forma importante, avisaremos no app ou por email antes de valerem.</p>

      <h2>9. Lei e contato</h2>
      <p>
        Estes termos seguem as leis do Brasil. Dúvidas, sugestões ou problemas: <Mail />.
      </p>
    </LegalLayout>
  )
}

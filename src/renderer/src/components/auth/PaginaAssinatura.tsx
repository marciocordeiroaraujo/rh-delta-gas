/** Fase 9B — tela mostrada quando a licença está pendente, vencida ou cancelada. */
import { useState } from 'react'
import { CalendarClock, CreditCard, Loader2, LogOut, RefreshCw, ShieldAlert } from 'lucide-react'
import type { AssinaturaResumo, FormaPagamentoAsaas } from '../../../../preload/tipos'
import type { SessaoApi } from './useSessao'
import { formatarVencimento } from './licencaTexto'

const MOEDA = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

interface Props {
  sessao: SessaoApi
  assinatura: AssinaturaResumo | null
}

function titulo(assinatura: AssinaturaResumo | null): string {
  switch (assinatura?.status) {
    case 'vencida':
      return 'Sua assinatura venceu'
    case 'cancelada':
      return 'Assinatura cancelada'
    case 'pendente':
      return 'Conta aguardando liberação'
    default:
      return 'Licença não encontrada'
  }
}

function explicacao(assinatura: AssinaturaResumo | null): string {
  switch (assinatura?.status) {
    case 'vencida':
      return `O acesso ficou disponível até ${formatarVencimento(assinatura.venceEm)}. Renove para voltar a usar o sistema.`
    case 'cancelada':
      return 'Esta conta foi cancelada. Fale com o suporte para reativar.'
    case 'pendente':
      return 'Seu cadastro foi criado. O administrador precisa liberar os dias de acesso para você entrar.'
    default:
      return 'Ainda não existe licença para esta conta. Fale com o suporte para liberar o acesso.'
  }
}

export default function PaginaAssinatura({ sessao, assinatura }: Props): React.JSX.Element {
  const valor = MOEDA.format((assinatura?.valorCentavos ?? 10000) / 100)
  const vencida = assinatura?.status === 'vencida'

  const [cpfCnpj, setCpfCnpj] = useState('')
  const [forma, setForma] = useState<FormaPagamentoAsaas>('PIX')
  const [ocupado, setOcupado] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)
  const [erroPagamento, setErroPagamento] = useState<string | null>(null)

  const assinar = async (): Promise<void> => {
    setOcupado(true)
    setAviso(null)
    setErroPagamento(null)
    try {
      const resposta = await window.api.assinarAssinatura({ cpfCnpj, formaPagamento: forma })
      if (!resposta.ok) {
        setErroPagamento(resposta.erro ?? 'Não foi possível iniciar a assinatura.')
        return
      }
      setAviso(resposta.aviso ?? 'Assinatura criada. Confira o e-mail enviado pelo Asaas.')
    } catch (e) {
      setErroPagamento(e instanceof Error ? e.message : String(e))
    } finally {
      setOcupado(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
      <div className="w-full max-w-lg space-y-3">
        <header className="text-center">
          <p className="text-sm font-bold tracking-wide text-slate-500">Δ DELTA GÁS</p>
          <h1 className="mt-1 text-xl font-bold text-slate-800">Escalas 5x2 · 42h</h1>
        </header>

        <section
          className={`rounded-xl border bg-white p-5 shadow-sm ${
            vencida ? 'border-rose-200' : 'border-slate-200'
          }`}
        >
          <div className="flex items-start gap-3">
            <ShieldAlert
              size={22}
              className={`mt-0.5 shrink-0 ${vencida ? 'text-rose-600' : 'text-amber-600'}`}
            />
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-800">{titulo(assinatura)}</h2>
              <p className="mt-1 text-sm leading-snug text-slate-600">{explicacao(assinatura)}</p>
            </div>
          </div>

          <dl className="mt-4 grid gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs sm:grid-cols-2">
            <div className="flex items-center gap-1.5">
              <CalendarClock size={13} className="text-slate-400" />
              <dt className="font-semibold text-slate-600">Vencimento:</dt>
              <dd className="text-slate-700">{formatarVencimento(assinatura?.venceEm ?? null)}</dd>
            </div>
            <div className="flex items-center gap-1.5">
              <dt className="font-semibold text-slate-600">Dias restantes:</dt>
              <dd className="text-slate-700">{assinatura?.diasRestantes ?? 0}</dd>
            </div>
            <div className="flex items-center gap-1.5">
              <dt className="font-semibold text-slate-600">Modo:</dt>
              <dd className="text-slate-700">
                {assinatura?.modo === 'teste' ? 'Teste (liberado pelo suporte)' : 'Mensal'}
              </dd>
            </div>
            <div className="flex items-center gap-1.5">
              <CreditCard size={13} className="text-slate-400" />
              <dt className="font-semibold text-slate-600">Valor:</dt>
              <dd className="text-slate-700">{valor}/mês</dd>
            </div>
          </dl>

          <p className="mt-3 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-[11px] leading-snug text-sky-800">
            <strong>Pagamento:</strong> PIX, boleto ou cartão de crédito. A cobrança mensal é gerada
            automaticamente pelo Asaas no seu e-mail — para débito automático no cartão, marque a
            opção de salvar o cartão na página do Asaas.
          </p>

          <section className="mt-3 rounded-lg border border-slate-200 p-3">
            <p className="text-xs font-bold text-slate-700">
              Assinar / renovar (R$ 100,00 por mês)
            </p>
            <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_150px]">
              <label className="block">
                <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  CPF ou CNPJ do titular
                </span>
                <input
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-blue-400"
                  value={cpfCnpj}
                  onChange={(e) => setCpfCnpj(e.target.value)}
                  placeholder="000.000.000-00"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Forma
                </span>
                <select
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-blue-400"
                  value={forma}
                  onChange={(e) => setForma(e.target.value as FormaPagamentoAsaas)}
                >
                  <option value="PIX">PIX</option>
                  <option value="CREDIT_CARD">Cartão de crédito</option>
                  <option value="BOLETO">Boleto</option>
                </select>
              </label>
            </div>
            <button
              type="button"
              onClick={() => void assinar()}
              disabled={ocupado}
              className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-emerald-700 disabled:opacity-60"
            >
              {ocupado ? <Loader2 size={13} className="animate-spin" /> : <CreditCard size={13} />}
              Assinar R$ 100,00/mês
            </button>
            {aviso ? (
              <p className="mt-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] font-medium text-emerald-800">
                {aviso}
              </p>
            ) : null}
            {erroPagamento ? (
              <p className="mt-2 text-[11px] font-medium text-rose-600">{erroPagamento}</p>
            ) : null}
          </section>

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void sessao.recarregar()}
              disabled={sessao.carregando}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-blue-700 disabled:opacity-60"
            >
              {sessao.carregando ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <RefreshCw size={13} />
              )}
              Verificar novamente
            </button>
            <button
              type="button"
              onClick={() => void sessao.sair()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              <LogOut size={13} />
              Sair
            </button>
          </div>

          {sessao.estado?.erro ? (
            <p className="mt-3 text-xs font-medium text-rose-600">{sessao.estado.erro}</p>
          ) : null}
        </section>

        <p className="text-center text-[11px] text-slate-500">
          Conectado como {sessao.estado?.usuario?.email ?? '—'}
        </p>
      </div>
    </div>
  )
}

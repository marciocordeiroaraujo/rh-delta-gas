import { AlertOctagon, AlertTriangle, ArrowRight, Store, Users } from 'lucide-react'
import { formatarNumero } from '../../lib/formato'

export type DestinoResumo = 'lojas' | 'criticos' | 'alertas' | 'colaboradores'

interface Props {
  totalLojas: number
  lojasOk: number
  criticas: number
  comAlertas: number
  ativos: number
  ausentes: number
  onAbrir?: (destino: DestinoResumo) => void
}

interface CartaoProps {
  titulo: string
  valor: number
  detalhe: string
  cor: 'azul' | 'verde' | 'vermelho' | 'ambar'
  Icone: typeof Store
  onAbrir?: () => void
}

const CORES = {
  azul: { caixa: 'border-slate-200 bg-white', icone: 'bg-blue-50 text-blue-600' },
  verde: { caixa: 'border-emerald-200 bg-emerald-50/60', icone: 'bg-emerald-100 text-emerald-600' },
  vermelho: { caixa: 'border-rose-200 bg-rose-50/60', icone: 'bg-rose-100 text-rose-600' },
  ambar: { caixa: 'border-amber-200 bg-amber-50/60', icone: 'bg-amber-100 text-amber-600' }
}

function Cartao({ titulo, valor, detalhe, cor, Icone, onAbrir }: CartaoProps): React.JSX.Element {
  const estilo = CORES[cor]
  return (
    <button
      type="button"
      onClick={onAbrir}
      disabled={!onAbrir}
      className={`group rounded-xl border p-4 text-left shadow-sm transition ${
        estilo.caixa
      } ${onAbrir ? 'hover:-translate-y-0.5 hover:shadow-md' : ''}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{titulo}</p>
          <p className="mt-1 text-3xl font-bold leading-none text-slate-800">
            {formatarNumero(valor)}
          </p>
        </div>
        <span className={`flex h-9 w-9 items-center justify-center rounded-lg ${estilo.icone}`}>
          <Icone size={18} />
        </span>
      </div>
      <p className="mt-2 flex items-center gap-1 text-xs text-slate-600">
        {detalhe}
        {onAbrir ? (
          <span className="ml-auto inline-flex items-center gap-0.5 font-bold text-slate-500 group-hover:text-slate-800">
            Ver lista <ArrowRight size={11} />
          </span>
        ) : null}
      </p>
    </button>
  )
}

export default function CardsResumo({
  totalLojas,
  lojasOk,
  criticas,
  comAlertas,
  ativos,
  ausentes,
  onAbrir
}: Props): React.JSX.Element {
  return (
    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Cartao
        titulo="Lojas"
        valor={totalLojas}
        detalhe={`${formatarNumero(lojasOk)} estão 100% OK (sem conflitos)`}
        cor="verde"
        Icone={Store}
        onAbrir={onAbrir ? () => onAbrir('lojas') : undefined}
      />
      <Cartao
        titulo="Com emergências críticas"
        valor={criticas}
        detalhe="Lojas com conflito grave (ex.: sem cobertura)"
        cor="vermelho"
        Icone={AlertOctagon}
        onAbrir={onAbrir ? () => onAbrir('criticos') : undefined}
      />
      <Cartao
        titulo="Com alertas de atenção"
        valor={comAlertas}
        detalhe="Almoço descoberto, férias urgentes, domingo…"
        cor="ambar"
        Icone={AlertTriangle}
        onAbrir={onAbrir ? () => onAbrir('alertas') : undefined}
      />
      <Cartao
        titulo="Colaboradores ativos"
        valor={ativos}
        detalhe={`${formatarNumero(ausentes)} em férias ou afastados`}
        cor="azul"
        Icone={Users}
        onAbrir={onAbrir ? () => onAbrir('colaboradores') : undefined}
      />
    </section>
  )
}

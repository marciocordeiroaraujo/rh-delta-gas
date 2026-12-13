import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  Store
} from 'lucide-react'
import { formatarNumero } from '../../lib/formato'

export interface LojaAtencao {
  id: number
  nome: string
  regional: string
  criticos: number
  alertas: number
  principal: string | null
}

export type FiltroAtencao = 'problemas' | 'todas'

interface Props {
  lojas: LojaAtencao[]
  filtro: FiltroAtencao
  onFiltro: (filtro: FiltroAtencao) => void
  onAbrir: (lojaId: number) => void
  carregando: boolean
  /** Lista aberta ou recolhida (Fase 14). */
  aberto?: boolean
  onAlternar?: () => void
}

export default function ListaLojasAtencao({
  lojas,
  filtro,
  onFiltro,
  onAbrir,
  carregando,
  aberto = false,
  onAlternar
}: Props): React.JSX.Element {
  const criticas = lojas.filter((loja) => loja.criticos > 0).length
  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 px-4 py-2.5">
        <Store size={15} className="text-slate-400" />
        <h3 className="text-sm font-semibold text-slate-700">Lojas que precisam de atenção</h3>
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
          {formatarNumero(lojas.length)}
        </span>
        {criticas > 0 ? (
          <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-700">
            {criticas} crítica(s)
          </span>
        ) : null}
        {carregando ? <Loader2 size={14} className="animate-spin text-slate-400" /> : null}

        <div className="ml-auto flex rounded-lg bg-slate-100 p-0.5 text-[11px] font-semibold">
          <button
            type="button"
            onClick={() => onFiltro('problemas')}
            className={`rounded-md px-2.5 py-1 transition ${
              filtro === 'problemas' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500'
            }`}
          >
            Só com problemas
          </button>
          <button
            type="button"
            onClick={() => onFiltro('todas')}
            className={`rounded-md px-2.5 py-1 transition ${
              filtro === 'todas' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500'
            }`}
          >
            Todas as lojas
          </button>
        </div>

        {onAlternar ? (
          <button
            type="button"
            onClick={onAlternar}
            title={aberto ? 'Esconder a lista' : 'Exibir a lista'}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-bold text-slate-600 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
          >
            {aberto ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
            {aberto ? 'Esconder' : 'Exibir'}
          </button>
        ) : null}
      </div>

      {!aberto ? null : (
        <ul className="divide-y divide-slate-100">
        {lojas.length === 0 ? (
          <li className="flex flex-col items-center gap-1 px-4 py-10 text-center">
            <CheckCircle2 size={22} className="text-emerald-500" />
            <p className="text-sm font-semibold text-emerald-700">Nenhuma loja com problema</p>
            <p className="text-xs text-slate-500">
              Todas as lojas desta seleção estão dentro das regras nesta semana.
            </p>
          </li>
        ) : (
          lojas.map((loja) => (
            <li
              key={loja.id}
              className="flex flex-wrap items-center gap-3 px-4 py-2.5 hover:bg-slate-50/70"
            >
              <div className="min-w-[180px] flex-1">
                <p className="text-sm font-semibold text-slate-800">{loja.nome}</p>
                <p className="text-[11px] text-slate-500">{loja.regional}</p>
              </div>

              <div className="flex min-w-[130px] items-center gap-1.5">
                {loja.criticos > 0 ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-700">
                    <AlertOctagon size={11} />
                    {loja.criticos} crítico(s)
                  </span>
                ) : null}
                {loja.alertas > 0 ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-700">
                    <AlertTriangle size={11} />
                    {loja.alertas} alerta(s)
                  </span>
                ) : null}
                {loja.criticos === 0 && loja.alertas === 0 ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                    <CheckCircle2 size={11} /> 100% OK
                  </span>
                ) : null}
              </div>

              <p
                className="min-w-[180px] flex-1 truncate text-xs text-slate-600"
                title={loja.principal ?? undefined}
              >
                {loja.principal ?? 'Sem conflitos nesta semana'}
              </p>

              <button
                type="button"
                onClick={() => onAbrir(loja.id)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-bold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
              >
                Abrir Escala
                <ArrowRight size={11} />
              </button>
            </li>
          ))
        )}
        </ul>
      )}
    </section>
  )
}

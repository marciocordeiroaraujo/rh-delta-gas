import { Loader2, CalendarDays, Pencil, Store, Truck, Utensils } from 'lucide-react'
import type { LojaLista } from '../../../../preload/tipos'
import { faixaHorario, formatarNumero } from '../../lib/formato'

interface Props {
  lojas: LojaLista[]
  carregando: boolean
  onEditar?: (loja: LojaLista) => void
  /** Abre a Escala Visual da loja (cada loja tem a sua). */
  onAbrirEscala?: (loja: LojaLista) => void
}

const TH = 'px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500'

export default function TabelaLojas({
  lojas,
  carregando,
  onEditar,
  onAbrirEscala
}: Props): React.JSX.Element {
  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-2.5">
        <Store size={15} className="text-slate-400" />
        <h3 className="text-sm font-semibold text-slate-700">Funcionamento das lojas</h3>
        {carregando ? <Loader2 size={14} className="animate-spin text-slate-400" /> : null}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="bg-slate-50">
              <th className={`${TH} sticky left-0 z-10 min-w-[190px] bg-slate-50`}>Loja</th>
              <th className={`${TH} min-w-[110px]`}>Regional</th>
              <th className={`${TH} min-w-[120px]`}>Seg a Sex</th>
              <th className={`${TH} min-w-[120px]`}>Sábado</th>
              <th className={`${TH} min-w-[120px]`}>Domingo</th>
              <th className={`${TH} min-w-[170px]`}>Almoço</th>
              <th className={`${TH} min-w-[160px]`}>Volante regional</th>
              <th className={`${TH} min-w-[90px] text-center`}>Equipe</th>
              <th className={`${TH} min-w-[90px] text-center`}>Ações</th>
            </tr>
          </thead>
          <tbody>
            {lojas.length === 0 && !carregando ? (
              <tr>
                <td colSpan={9} className="px-4 py-10 text-center text-slate-500">
                  Nenhuma loja encontrada com esses filtros.
                </td>
              </tr>
            ) : (
              lojas.map((loja) => (
                <tr key={loja.id} className="border-t border-slate-100 hover:bg-slate-50/70">
                  <td className="sticky left-0 z-10 bg-white px-3 py-2 font-medium text-slate-800">
                    {onAbrirEscala ? (
                      <button
                        type="button"
                        onClick={() => onAbrirEscala(loja)}
                        title="Abrir a escala visual desta loja"
                        className="text-left font-semibold text-blue-700 underline-offset-2 transition hover:underline"
                      >
                        {loja.nome}
                      </button>
                    ) : (
                      loja.nome
                    )}
                  </td>
                  <td className="px-3 py-2 text-slate-600">{loja.regional}</td>
                  <td className="px-3 py-2 text-slate-600">
                    {faixaHorario(loja.segAbre, loja.segFecha)}
                  </td>
                  <td className="px-3 py-2 text-slate-600">
                    {faixaHorario(loja.sabAbre, loja.sabFecha)}
                  </td>
                  <td className="px-3 py-2 text-slate-600">
                    {loja.abreDomingo ? faixaHorario(loja.domAbre, loja.domFecha) : 'Fechado'}
                  </td>
                  <td className="px-3 py-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        loja.fechaAlmoco
                          ? 'bg-amber-50 text-amber-700'
                          : 'bg-emerald-50 text-emerald-700'
                      }`}
                      title={loja.almocoTexto}
                    >
                      <Utensils size={11} />
                      {loja.fechaAlmoco ? 'Fecha 12h–14h' : 'Escalonado'}
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    {loja.volante ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-sky-700">
                        <Truck size={12} /> {loja.volante}
                      </span>
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-center text-slate-600">
                    {formatarNumero(loja.colaboradores)}
                    {loja.ativos !== null ? (
                      <span className="block text-[10px] text-slate-400">{loja.ativos} ativos</span>
                    ) : null}
                  </td>
                  <td className="px-3 py-2 text-center">
                    <div className="flex items-center justify-center gap-1">
                      {onAbrirEscala ? (
                        <button
                          type="button"
                          onClick={() => onAbrirEscala(loja)}
                          title="Ver a escala visual desta loja"
                          className="inline-flex items-center gap-1 rounded-lg border border-blue-200 px-2 py-1 text-[11px] font-bold text-blue-700 transition hover:border-blue-300 hover:bg-blue-50"
                        >
                          <CalendarDays size={11} />
                          Escala
                        </button>
                      ) : null}
                      {onEditar ? (
                        <button
                          type="button"
                          onClick={() => onEditar(loja)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2 py-1 text-[11px] font-bold text-slate-600 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                        >
                          <Pencil size={11} />
                          Editar
                        </button>
                      ) : null}
                      {!onEditar && !onAbrirEscala ? (
                        <span className="text-xs text-slate-400">—</span>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  )
}

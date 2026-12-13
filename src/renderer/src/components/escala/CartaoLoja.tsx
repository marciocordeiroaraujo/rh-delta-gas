import { useState } from 'react'
import { Clock, Loader2, MapPin, Pencil, Printer, Truck, Users, Utensils } from 'lucide-react'
import type { LojaEscala, ModoExportacaoPdf } from '../../../../preload/tipos'

interface Props {
  loja: LojaEscala
  semana: number
  /** Fase 12: intervalo de datas da semana (ex.: "07/12 a 13/12"). */
  intervalo?: string | null
  onEditar?: () => void
  /** Exporta a escala em PDF (semana atual ou ciclo completo). */
  onExportar?: (modo: ModoExportacaoPdf) => void
  exportando?: boolean
}

function faixa(abre: string | null, fecha: string | null): string {
  if (!abre || !fecha) return 'Fechado'
  return `${abre}–${fecha}`
}

function Horario({ dia, valor }: { dia: string; valor: string }): React.JSX.Element {
  const fechado = valor === 'Fechado'
  return (
    <div className="flex items-baseline gap-2">
      <span className="w-16 shrink-0 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
        {dia}
      </span>
      <span className={`text-sm font-medium ${fechado ? 'text-slate-400' : 'text-slate-700'}`}>
        {valor}
      </span>
    </div>
  )
}

export default function CartaoLoja({
  loja,
  semana,
  intervalo,
  onEditar,
  onExportar,
  exportando = false
}: Props): React.JSX.Element {
  const [modoPdf, setModoPdf] = useState<ModoExportacaoPdf>('semana')

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 bg-slate-100 px-4 py-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-slate-800">{loja.nome}</h2>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
              {loja.regional}
            </span>
          </div>
          <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
            <MapPin size={12} /> Semana {semana} do ciclo
            {intervalo ? ` (${intervalo})` : ''} · {loja.colaboradores} colaborador(es)
            {loja.ativos !== null ? ` · ${loja.ativos} ativos na folha` : ''}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {onExportar ? (
            <span className="inline-flex items-center overflow-hidden rounded-full border border-slate-300 bg-white">
              <select
                value={modoPdf}
                onChange={(e) => setModoPdf(e.target.value as ModoExportacaoPdf)}
                disabled={exportando}
                aria-label="O que exportar no PDF"
                className="border-r border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-600 outline-none disabled:opacity-60"
              >
                <option value="semana">Semana atual</option>
                <option value="ciclo">Ciclo completo (6 semanas)</option>
              </select>
              <button
                type="button"
                onClick={() => onExportar(modoPdf)}
                disabled={exportando}
                title="Gera um PDF em A4 paisagem pronto para imprimir"
                className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold text-slate-600 transition hover:bg-blue-50 hover:text-blue-700 disabled:opacity-60"
              >
                {exportando ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : (
                  <Printer size={12} />
                )}
                {exportando ? 'Gerando PDF…' : 'Salvar Escala em PDF'}
              </button>
            </span>
          ) : null}
          {onEditar ? (
            <button
              type="button"
              onClick={onEditar}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-slate-600 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
            >
              <Pencil size={12} />
              Editar Loja / Regras
            </button>
          ) : null}
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
              loja.fechaAlmoco ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'
            }`}
          >
            <Utensils size={13} />
            {loja.fechaAlmoco ? 'Fecha no almoço (12h–14h)' : 'Almoço escalonado'}
          </span>

          {loja.volante ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-700">
              <Truck size={13} />
              {loja.volante}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-500">
              <Truck size={13} />
              Sem volante regional
            </span>
          )}
        </div>
      </div>

      <div className="mt-3 grid gap-x-6 gap-y-1 px-4 py-3 sm:grid-cols-3">
        <div className="flex items-center gap-2">
          <Clock size={14} className="text-slate-400" />
          <div className="space-y-0.5">
            <Horario dia="Seg–Sex" valor={faixa(loja.segAbre, loja.segFecha)} />
            <Horario dia="Sábado" valor={faixa(loja.sabAbre, loja.sabFecha)} />
            <Horario dia="Domingo" valor={faixa(loja.domAbre, loja.domFecha)} />
          </div>
        </div>

        <div className="text-xs text-slate-500 sm:col-span-2">
          <p className="flex items-center gap-1 font-medium text-slate-600">
            <Users size={13} /> Como ler a grade
          </p>
          <p className="mt-1 leading-relaxed">
            Cada célula mostra o turno do dia. <strong>FOLGA</strong> é o descanso semanal (DSR);{' '}
            <strong>AFASTADO</strong> e <strong>FÉRIAS</strong> aparecem em amarelo. A linha do
            rodapé soma quem está trabalhando em cada dia.
          </p>
        </div>
      </div>
    </section>
  )
}

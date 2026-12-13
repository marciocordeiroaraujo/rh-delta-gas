/** Fase 8B — Prévia de Impacto do rodízio automático (6 semanas + colegas). */
import { AlertTriangle, CheckCircle2, Loader2, Save, X } from 'lucide-react'
import { DIAS_SEMANA } from '../../utils/tiposAuditoria'
import type { PreviaRodizio } from '../../utils/tiposRodizio'

interface Props {
  previa: PreviaRodizio
  semanaAtual: number
  salvando: boolean
  erro: string | null
  onConfirmar: () => void
  onFechar: () => void
}

const CORES: Record<string, string> = {
  ok: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  atencao: 'border-amber-200 bg-amber-50 text-amber-800',
  critico: 'border-rose-200 bg-rose-50 text-rose-800'
}

const ROTULOS_STATUS: Record<string, string> = {
  ok: 'Sem conflitos novos',
  atencao: 'Precisa de atenção',
  critico: 'Conflito não resolvido'
}

export default function ModalPreviaRodizio({
  previa,
  semanaAtual,
  salvando,
  erro,
  onConfirmar,
  onFechar
}: Props): React.JSX.Element {
  const diasTrabalho = 7 - (previa.semanas[0]?.length ?? 0)

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Prévia do rodízio automático"
        className="my-6 w-full max-w-3xl rounded-xl bg-white shadow-xl"
      >
        <header className="flex items-start gap-2 border-b border-slate-200 px-4 py-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-bold text-slate-800">Rodízio automático — {previa.nome}</h2>
            <p className="text-xs text-slate-500">
              {diasTrabalho} dia(s) de trabalho por semana · as folgas giram nas 6 semanas do ciclo
            </p>
          </div>
          <button
            type="button"
            onClick={onFechar}
            className="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
            aria-label="Fechar"
          >
            <X size={16} />
          </button>
        </header>

        <div className="space-y-4 p-4">
          <div
            className={`flex items-start gap-2 rounded-lg border px-3 py-2 ${CORES[previa.status]}`}
          >
            {previa.status === 'ok' ? (
              <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
            ) : (
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
            )}
            <div className="min-w-0">
              <p className="text-xs font-bold">{ROTULOS_STATUS[previa.status]}</p>
              <p className="mt-0.5 text-[11px] leading-snug">{previa.mensagem}</p>
              <p className="mt-1 text-[11px] font-semibold text-slate-600">
                Conflitos: {previa.antes.criticos} crítico(s) / {previa.antes.alertas} alerta(s) →{' '}
                {previa.depois.criticos} crítico(s) / {previa.depois.alertas} alerta(s)
              </p>
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full border-collapse text-[11px]">
              <thead>
                <tr className="bg-slate-50 text-slate-600">
                  <th className="px-2 py-1.5 text-left font-semibold uppercase tracking-wide">
                    Semana
                  </th>
                  {DIAS_SEMANA.map((dia) => (
                    <th key={dia} className="px-1 py-1.5 text-center font-semibold">
                      {dia}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {previa.semanas.map((folgas, indice) => {
                  const semana = indice + 1
                  return (
                    <tr
                      key={semana}
                      className={semana === semanaAtual ? 'bg-blue-50/60' : 'bg-white'}
                    >
                      <td className="whitespace-nowrap px-2 py-1.5 font-semibold text-slate-700">
                        Semana {semana}
                        {semana === semanaAtual ? ' (atual)' : ''}
                      </td>
                      {DIAS_SEMANA.map((dia) => {
                        const folga = folgas.includes(dia)
                        return (
                          <td key={dia} className="px-1 py-1.5 text-center">
                            <span
                              className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                folga ? 'bg-rose-100 text-rose-700' : 'bg-slate-100 text-slate-500'
                              }`}
                            >
                              {folga ? 'FOLGA' : 'trabalha'}
                            </span>
                          </td>
                        )
                      })}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <section>
            <h3 className="mb-1 text-xs font-bold uppercase tracking-wide text-slate-500">
              O que muda na semana {semanaAtual}
            </h3>
            <ul className="space-y-1.5">
              {previa.alteracoes.map((alteracao) => (
                <li
                  key={`${alteracao.colaboradorId}-${alteracao.tipo}-${alteracao.depois}`}
                  className="rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-1.5"
                >
                  <p className="text-xs font-semibold text-slate-800">{alteracao.nome}</p>
                  <p className="text-[11px] text-slate-600">
                    {alteracao.antes} → <strong>{alteracao.depois}</strong>
                  </p>
                  <p className="text-[10px] text-slate-500">{alteracao.motivo}</p>
                </li>
              ))}
            </ul>
          </section>

          {previa.novosSinais.length ? (
            <section className="rounded-lg border border-amber-200 bg-amber-50/60 px-3 py-2">
              <p className="text-xs font-bold text-amber-800">
                Pontos de atenção depois do rodízio
              </p>
              <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[11px] text-amber-800">
                {previa.novosSinais.slice(0, 4).map((sinal) => (
                  <li key={sinal.id}>
                    {sinal.titulo}
                    {sinal.dia !== undefined ? ` (${DIAS_SEMANA[sinal.dia]})` : ''}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {erro ? <p className="text-xs font-medium text-rose-600">{erro}</p> : null}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onConfirmar}
              disabled={salvando}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-emerald-700 disabled:opacity-60"
            >
              {salvando ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
              {salvando ? 'Salvando…' : 'Confirmar e salvar ciclo'}
            </button>
            <button
              type="button"
              onClick={onFechar}
              disabled={salvando}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-60"
            >
              Manter controle manual
            </button>
            <span className="self-center text-[11px] text-slate-500">
              Nada é gravado antes de confirmar.
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

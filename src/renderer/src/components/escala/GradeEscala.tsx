import { AlertTriangle } from 'lucide-react'
import type { EscalaSemana } from '../../../../preload/tipos'
import { formatarCurta } from '../../utils/ciclo'
import type { ConflitoCelula } from '../../utils/tiposAuditoria'
import CelulaDia from './CelulaDia'

const DIAS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']

interface Props {
  escala: EscalaSemana
  celulas?: Record<string, ConflitoCelula>
  dias?: Record<number, ConflitoCelula>
  onCelula?: (colaboradorId: number, dia: number) => void
  /** Fase 12: as 7 datas (ISO) da semana mostrada, para aparecer o dia de cada coluna. */
  datas?: string[]
}

export default function GradeEscala({
  escala,
  celulas = {},
  dias = {},
  onCelula,
  datas
}: Props): React.JSX.Element {
  const vazia = escala.linhas.length === 0

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5">
        <h3 className="text-sm font-semibold text-slate-700">
          Escala da Semana {escala.semana}
          {datas?.[0] && datas?.[6] ? (
            <span className="ml-2 text-xs font-normal text-slate-500">
              {formatarCurta(datas[0])} a {formatarCurta(datas[6])}
            </span>
          ) : null}
        </h3>
        <span className="text-xs text-slate-500">
          {onCelula ? 'Clique em uma célula para alterar · ' : ''}
          {escala.linhas.length} colaborador(es)
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="bg-slate-50 text-slate-600">
              <th className="sticky left-0 z-10 min-w-[220px] bg-slate-50 px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide">
                Colaborador
              </th>
              {DIAS.map((dia, i) => {
                const conflitoDia = dias[i]
                return (
                  <th
                    key={dia}
                    title={conflitoDia?.motivos.join(' · ')}
                    className={`min-w-[92px] px-1.5 py-2 text-center ${
                      conflitoDia ? 'bg-rose-50/60' : ''
                    }`}
                  >
                    <span className="block text-xs font-semibold uppercase tracking-wide">
                      {dia}
                    </span>
                    {datas?.[i] ? (
                      <span className="block text-[10px] font-normal text-slate-400">
                        {formatarCurta(datas[i])}
                      </span>
                    ) : null}
                    {!escala.abertos[i] ? (
                      <span className="block text-[10px] font-normal text-slate-400">fechado</span>
                    ) : null}
                    {escala.conflitos[i] ? (
                      <span className="block text-[10px] font-semibold text-rose-600">
                        sem equipe
                      </span>
                    ) : null}
                    {conflitoDia && !escala.conflitos[i] ? (
                      <span
                        className={`block text-[10px] font-semibold ${
                          conflitoDia.severidade === 'critico' ? 'text-rose-600' : 'text-amber-600'
                        }`}
                      >
                        {conflitoDia.severidade === 'critico' ? 'conflito' : 'atenção'}
                      </span>
                    ) : null}
                  </th>
                )
              })}
            </tr>
          </thead>

          <tbody>
            {vazia ? (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-sm text-slate-500">
                  Nenhum colaborador com horário definido nesta loja.
                </td>
              </tr>
            ) : (
              escala.linhas.map((linha) => {
                const conflitosLinha = linha.dias
                  .map((_, i) => celulas[`${linha.colaboradorId}-${i}`])
                  .filter((c): c is ConflitoCelula => Boolean(c))
                const criticoLinha = conflitosLinha.some((c) => c.severidade === 'critico')
                const volante = Boolean(linha.volanteGrupo)

                return (
                  <tr
                    key={linha.colaboradorId}
                    className={`border-t border-slate-100 ${
                      volante ? 'bg-sky-50/60 text-sky-900' : ''
                    }`}
                  >
                    <td
                      className={`sticky left-0 z-10 px-3 py-2 ${volante ? 'bg-sky-50/60' : 'bg-white'}`}
                    >
                      <div className="flex items-center gap-1.5">
                        <p className="text-sm font-medium text-slate-800">{linha.nome}</p>
                        {conflitosLinha.length ? (
                          <span title={`${conflitosLinha.length} ponto(s) de atenção`}>
                            <AlertTriangle
                              size={13}
                              className={criticoLinha ? 'text-rose-500' : 'text-amber-500'}
                            />
                          </span>
                        ) : null}
                      </div>
                      <p className="text-[11px] text-slate-500">
                        {linha.cargo ?? '—'}
                        {linha.codigoTurno ? ` · ${linha.codigoTurno}` : ''}
                      </p>
                    </td>
                    {linha.dias.map((celula, i) => (
                      <td key={i} className="px-1 py-1.5 align-middle">
                        <CelulaDia
                          celula={celula}
                          conflito={celulas[`${linha.colaboradorId}-${i}`]}
                          titulo={`${DIAS[i]} · ${linha.nome}`}
                          onSelecionar={
                            onCelula && !volante
                              ? () => onCelula(linha.colaboradorId, i)
                              : undefined
                          }
                        />
                      </td>
                    ))}
                  </tr>
                )
              })
            )}
          </tbody>

          <tfoot>
            <tr className="border-t-2 border-slate-200 bg-slate-50">
              <td className="sticky left-0 z-10 bg-slate-50 px-3 py-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                Total ativos no dia
              </td>
              {escala.totais.map((total, i) => {
                const conflito = escala.conflitos[i]
                const conflitoDia = dias[i]
                return (
                  <td key={i} className="px-1 py-2 text-center">
                    <span
                      className={`inline-flex min-w-[28px] items-center justify-center rounded-md px-2 py-0.5 text-sm font-bold ${
                        conflito
                          ? 'bg-rose-100 text-rose-700'
                          : conflitoDia
                            ? conflitoDia.severidade === 'critico'
                              ? 'bg-rose-50 text-rose-600'
                              : 'bg-amber-50 text-amber-700'
                            : total === 0
                              ? 'text-slate-400'
                              : 'text-slate-700'
                      }`}
                      title={
                        conflitoDia?.motivos.join(' · ') ??
                        (conflito ? 'Loja aberta sem nenhum colaborador escalado' : undefined)
                      }
                    >
                      {total}
                    </span>
                  </td>
                )
              })}
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  )
}

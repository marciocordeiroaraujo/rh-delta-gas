/** Agenda real dos volantes regionais por grupo e semana (Grade Grupo × Dias). */
import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, Bus, CalendarDays, Loader2, RefreshCw, Store } from 'lucide-react'
import type { VolanteGrupo } from '../../../../preload/tipos'
import { formatarNumero } from '../../lib/formato'
import { limparCacheContagens } from '../../utils/contagemEmergencias'
import ModalAlocarVolante from './ModalAlocarVolante'

const SEMANAS = [1, 2, 3, 4, 5, 6]
const DIAS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']

export default function PaginaVolantes(): React.JSX.Element {
  const [semana, setSemana] = useState(1)
  const [grupos, setGrupos] = useState<VolanteGrupo[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState<string | null>(null)
  const [editando, setEditando] = useState<{ grupo: string; dia: string } | null>(null)
  const [recarregar, setRecarregar] = useState(0)

  useEffect(() => {
    let ativo = true
    window.api
      .volantes(semana)
      .then((dados) => {
        if (!ativo) return
        setGrupos(dados)
        setErro(null)
      })
      .catch((e) => {
        if (ativo) setErro(e instanceof Error ? e.message : String(e))
      })
      .finally(() => {
        if (ativo) setCarregando(false)
      })
    return () => {
      ativo = false
    }
  }, [semana, recarregar])

  const totalAlocacoes = useMemo(
    () => grupos.reduce((soma, grupo) => soma + grupo.alocacoes.length, 0),
    [grupos]
  )

  const grupoEditando = editando
    ? (grupos.find((grupo) => grupo.grupo === editando.grupo) ?? null)
    : null

  const trocarSemana = (valor: number): void => {
    setCarregando(true)
    setSemana(valor)
  }

  const atualizar = (): void => {
    limparCacheContagens()
    setCarregando(true)
    setRecarregar((valor) => valor + 1)
  }

  const concluir = (): void => {
    setEditando(null)
    setCarregando(true)
    setRecarregar((valor) => valor + 1)
  }

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Semana do ciclo de folgas
            </span>
            <div className="flex flex-wrap gap-2">
              {SEMANAS.map((valor) => (
                <button
                  key={valor}
                  type="button"
                  onClick={() => trocarSemana(valor)}
                  className={`rounded-lg border px-4 py-2 text-sm font-semibold transition ${
                    valor === semana
                      ? 'border-blue-600 bg-blue-600 text-white shadow-sm'
                      : 'border-slate-300 bg-white text-slate-600 hover:border-blue-300 hover:text-blue-700'
                  }`}
                >
                  Semana {valor}
                </button>
              ))}
            </div>
          </div>
          <span className="ml-auto flex items-center gap-2 pr-1 text-[11px] text-slate-500">
            {carregando ? (
              <>
                <Loader2 size={12} className="animate-spin" /> consultando a agenda…
              </>
            ) : (
              <>
                <Bus size={12} /> {formatarNumero(grupos.length)} grupo(s) ·{' '}
                {formatarNumero(totalAlocacoes)} alocação(ões)
              </>
            )}
            <button
              type="button"
              onClick={atualizar}
              className="rounded-lg border border-slate-300 px-2 py-1 text-[11px] font-bold text-slate-600 transition hover:bg-slate-50"
            >
              <RefreshCw size={11} className="mr-1 inline" /> Recalcular
            </button>
          </span>
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
          Cada volante pode trabalhar no máximo <strong>5 dias por semana</strong>. O sistema impede
          o mesmo grupo em duas lojas no mesmo dia.
        </p>
      </section>

      {erro ? (
        <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4">
          <AlertTriangle className="mt-0.5 shrink-0 text-rose-600" size={18} />
          <p className="text-sm text-rose-700">{erro}</p>
        </div>
      ) : null}

      {grupos.length === 0 && !carregando ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white py-16 text-slate-500">
          <Bus size={22} />
          <p className="text-sm">Nenhum grupo de volante regional cadastrado.</p>
        </div>
      ) : null}

      {grupos.map((grupo) => {
        const porDia = new Map(
          grupo.alocacoes.map((alocacao) => [DIAS.indexOf(alocacao.dia), alocacao])
        )
        const cheio = grupo.diasUsados >= 5
        return (
          <section
            key={grupo.grupo}
            className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
          >
            <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 px-4 py-2.5">
              <Bus size={15} className="text-sky-600" />
              <h3 className="text-sm font-semibold text-slate-700">{grupo.grupo}</h3>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                {formatarNumero(grupo.lojas.length)} loja(s)
              </span>
              <span
                className={`ml-auto rounded-full px-2 py-0.5 text-[11px] font-bold ${
                  cheio ? 'bg-rose-100 text-rose-700' : 'bg-sky-100 text-sky-700'
                }`}
                title="Limite de 5 dias trabalhados por semana"
              >
                {grupo.diasUsados} / 5 dias
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-slate-600">
                    {DIAS.map((dia) => (
                      <th
                        key={dia}
                        className="min-w-[120px] px-1.5 py-2 text-center text-xs font-semibold uppercase tracking-wide"
                      >
                        {dia}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    {DIAS.map((dia, indice) => {
                      const alocacao = porDia.get(indice) ?? null
                      return (
                        <td key={dia} className="border-t border-slate-100 px-1 py-1.5 align-top">
                          <button
                            type="button"
                            onClick={() => setEditando({ grupo: grupo.grupo, dia })}
                            title={alocacao?.observacao ?? undefined}
                            className={`flex min-h-[58px] w-full flex-col items-center justify-center gap-0.5 rounded-lg border px-1.5 py-2 text-center text-[11px] font-semibold transition ${
                              alocacao
                                ? 'border-sky-300 bg-sky-50 text-sky-800 hover:border-sky-400 hover:bg-sky-100'
                                : 'border-dashed border-slate-300 bg-white text-slate-500 hover:border-blue-300 hover:bg-blue-50'
                            }`}
                          >
                            {alocacao ? (
                              <>
                                <Store size={13} className="text-sky-600" />
                                <span className="line-clamp-2">{alocacao.loja}</span>
                              </>
                            ) : (
                              <>
                                <CalendarDays size={13} className="text-slate-300" />
                                <span>Livre / Folga</span>
                              </>
                            )}
                          </button>
                        </td>
                      )
                    })}
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        )
      })}

      {editando && grupoEditando ? (
        <ModalAlocarVolante
          grupo={grupoEditando}
          semana={semana}
          dia={editando.dia}
          onFechar={() => setEditando(null)}
          onConcluido={concluir}
        />
      ) : null}
    </div>
  )
}

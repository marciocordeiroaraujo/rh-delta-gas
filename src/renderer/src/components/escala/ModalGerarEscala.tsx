/**
 * Fase 13 — prévia e aplicação da escala gerada automaticamente.
 *
 * Mostra o que muda (folgas por pessoa, quantas pessoas por dia e a cobertura)
 * e grava as 6 semanas do ciclo de uma vez, ao confirmar.
 */
import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, CheckCircle2, Loader2, Sparkles, TriangleAlert, X } from 'lucide-react'
import type { EscalaSemana, ParametrosRh } from '../../../../preload/tipos'
import { gerarEscalaDaLoja, type ResultadoGeracao } from '../../utils/geradorEscala'
import { horasTexto } from '../../utils/tiposAuditoria'

interface Props {
  escala: EscalaSemana
  parametros: ParametrosRh
  semana: number
  onFechar: () => void
  onAplicado: (mensagem: string) => void
}

const TH = 'px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500'

export default function ModalGerarEscala({
  escala,
  parametros,
  semana,
  onFechar,
  onAplicado
}: Props): React.JSX.Element {
  const [resultado, setResultado] = useState<ResultadoGeracao | null>(null)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  // A geração é só conta em memória (rápida); um tick para a tela desenhar o "gerando".
  useEffect(() => {
    const id = window.setTimeout(() => {
      try {
        setResultado(gerarEscalaDaLoja(escala, parametros, semana))
      } catch (e) {
        setErro(e instanceof Error ? e.message : String(e))
      }
    }, 40)
    return () => window.clearTimeout(id)
  }, [escala, parametros, semana])

  const criticosRestantes = useMemo(
    () =>
      (resultado?.restantes ?? []).filter((sinal) => sinal.severidade === 'critico').slice(0, 6),
    [resultado]
  )

  const aplicar = async (): Promise<void> => {
    if (!resultado) return
    setSalvando(true)
    setErro(null)
    try {
      const resposta = await window.api.salvarCicloLoja({
        lojaId: escala.loja.id,
        colaboradores: resultado.ciclo
      })
      onAplicado(
        `Escala automática aplicada: ${resposta.colaboradoresAtualizados} colaborador(es) · ${resposta.semanasGravadas} semana(s) do ciclo gravadas.`
      )
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e))
    } finally {
      setSalvando(false)
    }
  }

  const melhora = resultado ? resultado.depois.criticos <= resultado.antes.criticos : false

  return (
    <div className="fixed inset-0 z-40 flex items-start justify-center overflow-y-auto bg-slate-900/40 p-4">
      <div className="my-6 w-full max-w-4xl rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-3.5">
          <Sparkles size={16} className="text-blue-600" />
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-slate-800">Gerar escala automaticamente</h2>
            <p className="truncate text-xs text-slate-500">
              {escala.loja.nome} · Semana {semana} · respeitando 5x2, 42h, DSR, 12x36 e a cobertura
              da loja
            </p>
          </div>
          <button
            type="button"
            onClick={onFechar}
            className="ml-auto rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
            aria-label="Fechar"
          >
            <X size={16} />
          </button>
        </div>

        {!resultado && !erro ? (
          <div className="flex items-center justify-center gap-2 px-5 py-16 text-sm text-slate-500">
            <Loader2 size={16} className="animate-spin" />
            Distribuindo folgas e conferindo as regras…
          </div>
        ) : null}

        {erro ? (
          <div className="m-5 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3">
            <AlertTriangle size={16} className="mt-0.5 shrink-0 text-rose-600" />
            <p className="text-sm text-rose-700">{erro}</p>
          </div>
        ) : null}

        {resultado ? (
          <div className="space-y-4 p-5">
            <div className="flex flex-wrap gap-2 text-xs">
              <span className="rounded-full bg-slate-100 px-3 py-1 font-semibold text-slate-600">
                Antes: {resultado.antes.criticos} crítico(s) · {resultado.antes.alertas} alerta(s)
              </span>
              <span
                className={`rounded-full px-3 py-1 font-semibold ${
                  melhora ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                }`}
              >
                Depois: {resultado.depois.criticos} crítico(s) · {resultado.depois.alertas}{' '}
                alerta(s)
              </span>
              <span className="rounded-full bg-blue-50 px-3 py-1 font-semibold text-blue-700">
                {resultado.pessoas.length} pessoa(s) 5x2 · ciclo de 6 semanas
              </span>
            </div>

            <section className="overflow-hidden rounded-lg border border-slate-200">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50">
                    <th className={TH}>Dia</th>
                    <th className={TH}>Precisa de</th>
                    <th className={TH}>Trabalhando</th>
                    <th className={TH}>Folga</th>
                    <th className={TH}>Cobertura</th>
                  </tr>
                </thead>
                <tbody>
                  {resultado.dias.map((dia) => (
                    <tr key={dia.nome} className="border-t border-slate-100">
                      <td className="px-3 py-1.5 font-medium text-slate-700">{dia.nome}</td>
                      <td className="px-3 py-1.5 text-slate-600">
                        {dia.aberto ? dia.necessarios : 'fechada'}
                      </td>
                      <td className="px-3 py-1.5 text-slate-600">{dia.trabalhando}</td>
                      <td className="px-3 py-1.5 text-slate-600">{dia.folgando}</td>
                      <td className="px-3 py-1.5">
                        {!dia.aberto ? (
                          <span className="text-xs text-slate-400">—</span>
                        ) : dia.coberturaOk ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                            <CheckCircle2 size={12} /> ok
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700">
                            <TriangleAlert size={12} /> revisar
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            <section className="overflow-hidden rounded-lg border border-slate-200">
              <div className="max-h-[34vh] overflow-y-auto">
                <table className="w-full border-collapse text-sm">
                  <thead className="sticky top-0 bg-slate-50">
                    <tr>
                      <th className={TH}>Colaborador</th>
                      <th className={TH}>Função</th>
                      <th className={TH}>Regime</th>
                      <th className={TH}>Folgas (antes → depois)</th>
                      <th className={TH}>Carga/semana</th>
                    </tr>
                  </thead>
                  <tbody>
                    {resultado.pessoas.map((pessoa) => {
                      const mudou = pessoa.folgasAntes.join(',') !== pessoa.folgasDepois.join(',')
                      return (
                        <tr
                          key={pessoa.colaboradorId}
                          className={`border-t border-slate-100 ${mudou ? 'bg-blue-50/40' : ''}`}
                        >
                          <td className="px-3 py-1.5">
                            <span className="font-medium text-slate-800">{pessoa.nome}</span>
                            {pessoa.observacao ? (
                              <span className="block text-[11px] text-amber-700">
                                {pessoa.observacao}
                              </span>
                            ) : null}
                          </td>
                          <td className="px-3 py-1.5 text-slate-600">{pessoa.cargo ?? '—'}</td>
                          <td className="px-3 py-1.5 text-slate-600">{pessoa.regime}</td>
                          <td className="px-3 py-1.5 text-slate-600">
                            {pessoa.folgasAntes.join(' + ') || '—'} →{' '}
                            <strong className="text-slate-800">
                              {pessoa.folgasDepois.join(' + ') || '—'}
                            </strong>
                          </td>
                          <td className="px-3 py-1.5 text-slate-600">
                            {horasTexto(pessoa.horasSemana)}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            {resultado.avisos.length ? (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
                <p className="text-xs font-bold uppercase tracking-wide text-amber-800">Avisos</p>
                <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-amber-800">
                  {resultado.avisos.map((texto) => (
                    <li key={texto}>{texto}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            {criticosRestantes.length ? (
              <div className="rounded-lg border border-rose-200 bg-rose-50 p-3">
                <p className="text-xs font-bold uppercase tracking-wide text-rose-800">
                  Conflitos que continuam (dependem do cadastro)
                </p>
                <ul className="mt-1 space-y-1 text-xs text-rose-800">
                  {criticosRestantes.map((sinal) => (
                    <li key={sinal.id}>
                      <strong>{sinal.titulo}</strong> — {sinal.motivo}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3">
              <p className="mr-auto text-xs text-slate-500">
                Ao aplicar, as folgas das 6 semanas do ciclo são gravadas (rodízio automático do
                app).
              </p>
              <button
                type="button"
                onClick={onFechar}
                disabled={salvando}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-60"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void aplicar()}
                disabled={salvando || !resultado}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-blue-700 disabled:opacity-60"
              >
                {salvando ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <Sparkles size={13} />
                )}
                {salvando ? 'Gravando…' : 'Aplicar escala'}
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  )
}

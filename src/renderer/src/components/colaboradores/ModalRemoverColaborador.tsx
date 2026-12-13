/** Fase 8A — desligar/excluir colaborador com prévia do impacto na escala da loja. */
import { useEffect, useState } from 'react'
import { AlertTriangle, CheckCircle2, Loader2, ShieldX, Trash2, X } from 'lucide-react'
import type { ColaboradorLista, ModoRemocao } from '../../../../preload/tipos'
import { limparCacheContagens } from '../../utils/contagemEmergencias'
import { analisarImpactoRemocao, type AnaliseImpacto } from '../../utils/impactoRemocao'
import { horasTexto } from '../../utils/tiposAuditoria'

interface Props {
  colaborador: ColaboradorLista
  onFechar: () => void
  onRemovido: (mensagem: string) => void
}

const SEMANAS = [1, 2, 3, 4, 5, 6]

export default function ModalRemoverColaborador({
  colaborador,
  onFechar,
  onRemovido
}: Props): React.JSX.Element {
  const [carregando, setCarregando] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [analise, setAnalise] = useState<AnaliseImpacto | null>(null)
  const [modo, setModo] = useState<ModoRemocao>('desligar')

  useEffect(() => {
    let ativo = true
    Promise.all([
      window.api.parametros(),
      ...SEMANAS.map((semana) => window.api.escala(colaborador.lojaId, semana))
    ])
      .then(([parametros, ...escalas]) => {
        if (!ativo) return
        setAnalise(analisarImpactoRemocao(escalas, parametros, colaborador.id))
        setCarregando(false)
      })
      .catch((e) => {
        if (!ativo) return
        setErro(e instanceof Error ? e.message : String(e))
        setCarregando(false)
      })
    return () => {
      ativo = false
    }
  }, [colaborador.id, colaborador.lojaId])

  const confirmar = async (): Promise<void> => {
    setSalvando(true)
    setErro(null)
    try {
      const resultado = await window.api.removerColaborador({ id: colaborador.id, modo })
      limparCacheContagens()
      onRemovido(
        resultado.modo === 'excluir'
          ? `${resultado.nome} foi excluído(a) do cadastro.`
          : `${resultado.nome} foi marcado(a) como Desligado(a) e saiu da escala.`
      )
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e))
    } finally {
      setSalvando(false)
    }
  }

  const cartaoModo = (valor: ModoRemocao, titulo: string, texto: string): React.JSX.Element => (
    <button
      type="button"
      onClick={() => setModo(valor)}
      className={`flex-1 rounded-lg border px-3 py-2 text-left transition ${
        modo === valor
          ? 'border-rose-400 bg-rose-50 text-rose-900'
          : 'border-slate-300 bg-white text-slate-600 hover:border-rose-300'
      }`}
    >
      <span className="block text-xs font-bold">{titulo}</span>
      <span className="mt-0.5 block text-[11px] leading-snug">{texto}</span>
    </button>
  )

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Remover ou desligar colaborador"
        className="my-6 w-full max-w-2xl rounded-xl bg-white shadow-xl"
      >
        <header className="flex items-start gap-2 border-b border-slate-200 px-4 py-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-bold text-slate-800">Remover / desligar colaborador</h2>
            <p className="truncate text-xs text-slate-500">
              {colaborador.nome} · {colaborador.loja} · {colaborador.regional}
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
          {carregando ? (
            <p className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-3 text-xs text-slate-600">
              <Loader2 size={14} className="animate-spin" />
              Simulando a escala da loja sem {colaborador.nome.split(' ')[0]}…
            </p>
          ) : analise ? (
            <section
              className={`rounded-xl border p-4 ${
                analise.conflitos.length
                  ? 'border-rose-200 bg-rose-50'
                  : 'border-emerald-200 bg-emerald-50'
              }`}
            >
              <div className="flex items-start gap-2">
                {analise.conflitos.length ? (
                  <AlertTriangle size={18} className="mt-0.5 shrink-0 text-rose-600" />
                ) : (
                  <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-emerald-600" />
                )}
                <div className="min-w-0">
                  <p
                    className={`text-sm font-bold ${
                      analise.conflitos.length ? 'text-rose-800' : 'text-emerald-800'
                    }`}
                  >
                    {analise.conflitos.length
                      ? 'Atenção: a loja sentirá esta saída'
                      : 'Nenhum conflito gerado'}
                  </p>
                  {analise.conflitos.length ? (
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-rose-800">
                      {analise.conflitos.map((texto) => (
                        <li key={texto}>{texto}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1 text-xs text-emerald-800">
                      A escala da loja continua coberta nas 6 semanas do ciclo.
                    </p>
                  )}
                  {analise.horasSemanais > 0.1 ? (
                    <p className="mt-2 text-[11px] font-semibold text-slate-600">
                      Déficit de cobertura: a loja perde {horasTexto(analise.horasSemanais)} por
                      semana (média do ciclo de 6 semanas).
                    </p>
                  ) : null}
                </div>
              </div>
            </section>
          ) : null}

          <div className="flex flex-col gap-2 sm:flex-row">
            {cartaoModo(
              'desligar',
              'Desligar (mantém o histórico)',
              'Bloqueia a pessoa na escala e limpa folgas e ajustes futuros. O nome continua na lista como Desligado.'
            )}
            {cartaoModo(
              'excluir',
              'Excluir do cadastro',
              'Apaga a pessoa e todos os registros ligados a ela (regras, folgas, férias e ausências). Não pode ser desfeito.'
            )}
          </div>

          {erro ? <p className="text-xs font-medium text-rose-600">{erro}</p> : null}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void confirmar()}
              disabled={salvando || carregando}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-rose-700 disabled:opacity-60"
            >
              {salvando ? (
                <Loader2 size={13} className="animate-spin" />
              ) : modo === 'excluir' ? (
                <Trash2 size={13} />
              ) : (
                <ShieldX size={13} />
              )}
              {salvando ? 'Aplicando…' : 'Confirmar Remoção Mesmo Assim'}
            </button>
            <button
              type="button"
              onClick={onFechar}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              Cancelar
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

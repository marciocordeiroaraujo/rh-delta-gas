import { useState } from 'react'
import { AlertTriangle, CheckCircle2, Loader2, Store, Trash2, X } from 'lucide-react'
import type { VolanteGrupo } from '../../../../preload/tipos'
import { limparCacheContagens } from '../../utils/contagemEmergencias'

interface Props {
  grupo: VolanteGrupo
  semana: number
  dia: string
  onFechar: () => void
  onConcluido: () => void
}

const campo =
  'w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-700'

export default function ModalAlocarVolante({
  grupo,
  semana,
  dia,
  onFechar,
  onConcluido
}: Props): React.JSX.Element {
  const atual = grupo.alocacoes.find((alocacao) => alocacao.dia === dia) ?? null
  const [observacao, setObservacao] = useState(atual?.observacao ?? '')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  const executar = async (acao: () => Promise<void>): Promise<void> => {
    setSalvando(true)
    setErro(null)
    try {
      await acao()
      limparCacheContagens()
      onConcluido()
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e))
    } finally {
      setSalvando(false)
    }
  }

  const alocar = (lojaId: number): void => {
    void executar(async () => {
      if (atual && atual.lojaId !== lojaId) {
        await window.api.removerVolante(grupo.grupo, semana, dia)
      }
      await window.api.alocarVolante({
        grupo: grupo.grupo,
        semana,
        dia,
        lojaId,
        observacao: observacao.trim() || null
      })
    })
  }

  const remover = (): void => {
    void executar(() => window.api.removerVolante(grupo.grupo, semana, dia))
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Alocar volante regional"
        className="my-6 w-full max-w-xl rounded-xl bg-white shadow-xl"
      >
        <header className="flex items-start gap-2 border-b border-slate-200 px-4 py-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-bold text-slate-800">Alocar volante regional</h2>
            <p className="truncate text-xs text-slate-500">
              {grupo.grupo} · Semana {semana} · {dia}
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

        <div className="space-y-3 p-4">
          {atual ? (
            <div className="flex items-start gap-2 rounded-lg border border-sky-200 bg-sky-50 p-3">
              <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-sky-600" />
              <div>
                <p className="text-sm font-semibold text-sky-900">Alocado em {atual.loja}</p>
                <p className="text-xs text-sky-700">
                  {grupo.diasUsados} de 5 dias usados nesta semana.
                </p>
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-600">
              O volante está livre neste dia ({grupo.diasUsados} de 5 dias usados). Escolha a loja
              do grupo que ele vai cobrir:
            </p>
          )}

          <div className="grid gap-2 sm:grid-cols-2">
            {grupo.lojas.map((loja) => {
              const selecionada = atual?.lojaId === loja.id
              return (
                <button
                  key={loja.id}
                  type="button"
                  onClick={() => alocar(loja.id)}
                  disabled={salvando || selecionada}
                  className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-left text-sm transition ${
                    selecionada
                      ? 'border-sky-400 bg-sky-50 text-sky-900'
                      : 'border-slate-300 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50'
                  } disabled:cursor-not-allowed disabled:opacity-70`}
                >
                  <Store size={15} className="mt-0.5 shrink-0 text-slate-400" />
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{loja.nome}</span>
                    <span className="block text-[11px] text-slate-500">{loja.regional}</span>
                    {selecionada ? (
                      <span className="mt-0.5 block text-[11px] font-bold text-sky-700">
                        Já alocado neste dia
                      </span>
                    ) : null}
                  </span>
                </button>
              )
            })}
          </div>

          <label className="block">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Observação (opcional)
            </span>
            <input
              type="text"
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
              placeholder="Ex.: cobre o almoço da equipe"
              className={campo}
            />
          </label>

          {erro ? (
            <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-2.5">
              <AlertTriangle size={14} className="mt-0.5 shrink-0 text-rose-600" />
              <p className="text-xs text-rose-700">{erro}</p>
            </div>
          ) : null}

          <div className="flex flex-wrap gap-2">
            {atual ? (
              <button
                type="button"
                onClick={remover}
                disabled={salvando}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-2 text-xs font-bold text-rose-700 transition hover:bg-rose-50 disabled:opacity-60"
              >
                {salvando ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
                Remover alocação
              </button>
            ) : null}
            <button
              type="button"
              onClick={onFechar}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              Fechar
            </button>
            {salvando ? (
              <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                <Loader2 size={12} className="animate-spin" /> salvando…
              </span>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  )
}

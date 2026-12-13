import { useState } from 'react'
import { Clock, Loader2, Save, Users, Utensils, X } from 'lucide-react'
import type { LojaEscala, LojaLista } from '../../../../preload/tipos'
import { limparCacheContagens } from '../../utils/contagemEmergencias'

interface Props {
  loja: LojaEscala | LojaLista
  onFechar: () => void
  onSalvo: () => void
}

const HORA = /^\d{2}:\d{2}$/
const rotulo = 'mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500'
const campo =
  'w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-700'

const aberto = (valor: string | null): boolean => !!valor && HORA.test(valor)

export default function ModalEditarLoja({ loja, onFechar, onSalvo }: Props): React.JSX.Element {
  const [segAbre, setSegAbre] = useState(loja.segAbre ?? '07:00')
  const [segFecha, setSegFecha] = useState(loja.segFecha ?? '18:00')
  const [sabFechado, setSabFechado] = useState(!aberto(loja.sabAbre) || !aberto(loja.sabFecha))
  const [sabAbre, setSabAbre] = useState(aberto(loja.sabAbre) ? (loja.sabAbre as string) : '07:00')
  const [sabFecha, setSabFecha] = useState(
    aberto(loja.sabFecha) ? (loja.sabFecha as string) : '13:00'
  )
  const [domFechado, setDomFechado] = useState(!loja.abreDomingo)
  const [domAbre, setDomAbre] = useState(aberto(loja.domAbre) ? (loja.domAbre as string) : '07:00')
  const [domFecha, setDomFecha] = useState(
    aberto(loja.domFecha) ? (loja.domFecha as string) : '13:00'
  )
  const [fechaAlmoco, setFechaAlmoco] = useState(loja.fechaAlmoco)
  const [minimo, setMinimo] = useState(String(loja.minColaboradores ?? 1))
  const [observacao, setObservacao] = useState(loja.observacaoRegra ?? '')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  const salvar = async (): Promise<void> => {
    setSalvando(true)
    setErro(null)
    try {
      await window.api.atualizarLoja({
        id: loja.id,
        segAbre,
        segFecha,
        sabAbre: sabFechado ? null : sabAbre,
        sabFecha: sabFechado ? null : sabFecha,
        domAbre: domFechado ? null : domAbre,
        domFecha: domFechado ? null : domFecha,
        fechaAlmoco,
        minColaboradores: Number(minimo) || 1,
        observacao: observacao.trim() || null
      })
      limparCacheContagens()
      onSalvo()
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e))
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Editar loja e regras"
        className="my-6 w-full max-w-xl rounded-xl bg-white shadow-xl"
      >
        <header className="flex items-start gap-2 border-b border-slate-200 px-4 py-3">
          <Clock size={16} className="mt-0.5 text-blue-600" />
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-bold text-slate-800">Editar loja / regras</h2>
            <p className="truncate text-xs text-slate-500">
              {loja.nome} · {loja.regional}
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
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className={rotulo}>Seg a Sex — abre</span>
              <input
                type="time"
                value={segAbre}
                onChange={(e) => setSegAbre(e.target.value)}
                className={campo}
              />
            </label>
            <label className="block">
              <span className={rotulo}>Seg a Sex — fecha</span>
              <input
                type="time"
                value={segFecha}
                onChange={(e) => setSegFecha(e.target.value)}
                className={campo}
              />
            </label>

            <div className="rounded-lg border border-slate-200 p-2">
              <label className="mb-1 flex items-center gap-2 text-xs font-semibold text-slate-600">
                <input
                  type="checkbox"
                  checked={sabFechado}
                  onChange={(e) => setSabFechado(e.target.checked)}
                />
                Sábado fechado
              </label>
              {!sabFechado ? (
                <div className="flex gap-2">
                  <input
                    type="time"
                    value={sabAbre}
                    onChange={(e) => setSabAbre(e.target.value)}
                    className={campo}
                  />
                  <input
                    type="time"
                    value={sabFecha}
                    onChange={(e) => setSabFecha(e.target.value)}
                    className={campo}
                  />
                </div>
              ) : null}
            </div>

            <div className="rounded-lg border border-slate-200 p-2">
              <label className="mb-1 flex items-center gap-2 text-xs font-semibold text-slate-600">
                <input
                  type="checkbox"
                  checked={domFechado}
                  onChange={(e) => setDomFechado(e.target.checked)}
                />
                Domingo fechado
              </label>
              {!domFechado ? (
                <div className="flex gap-2">
                  <input
                    type="time"
                    value={domAbre}
                    onChange={(e) => setDomAbre(e.target.value)}
                    className={campo}
                  />
                  <input
                    type="time"
                    value={domFecha}
                    onChange={(e) => setDomFecha(e.target.value)}
                    className={campo}
                  />
                </div>
              ) : null}
            </div>
          </div>

          <div>
            <span className={rotulo}>Almoço da loja</span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setFechaAlmoco(true)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                  fechaAlmoco
                    ? 'border-amber-400 bg-amber-50 text-amber-800'
                    : 'border-slate-300 bg-white text-slate-600'
                }`}
              >
                <Utensils size={12} /> Fecha no almoço (12h–14h)
              </button>
              <button
                type="button"
                onClick={() => setFechaAlmoco(false)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                  !fechaAlmoco
                    ? 'border-emerald-400 bg-emerald-50 text-emerald-800'
                    : 'border-slate-300 bg-white text-slate-600'
                }`}
              >
                <Utensils size={12} /> Almoço escalonado (não fecha)
              </button>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-[160px_1fr]">
            <label className="block">
              <span className={rotulo}>Mínimo de pessoas</span>
              <div className="relative">
                <Users
                  size={14}
                  className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={minimo}
                  onChange={(e) => setMinimo(e.target.value)}
                  className={`${campo} pl-7`}
                />
              </div>
            </label>
            <label className="block">
              <span className={rotulo}>Observação / regra da unidade</span>
              <input
                type="text"
                value={observacao}
                onChange={(e) => setObservacao(e.target.value)}
                placeholder="Ex.: loja com 2 atendentes no balcão…"
                className={campo}
              />
            </label>
          </div>

          {erro ? <p className="text-xs font-medium text-rose-600">{erro}</p> : null}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void salvar()}
              disabled={salvando}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-blue-700 disabled:opacity-60"
            >
              {salvando ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
              {salvando ? 'Salvando…' : 'Salvar alterações'}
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

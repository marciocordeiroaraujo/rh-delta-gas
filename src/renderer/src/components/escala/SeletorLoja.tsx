import { useMemo, useState } from 'react'
import { ChevronDown, Search, Store } from 'lucide-react'
import type { LojaLista } from '../../../../preload/tipos'
import type { ContagemEmergencia } from '../../utils/contagemEmergencias'

interface Props {
  lojas: LojaLista[]
  valor: number | null
  onSelecionar: (id: number) => void
  contagens?: Record<number, ContagemEmergencia>
}

function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

export default function SeletorLoja({
  lojas,
  valor,
  onSelecionar,
  contagens = {}
}: Props): React.JSX.Element {
  const [aberto, setAberto] = useState(false)
  const [termo, setTermo] = useState('')

  const selecionada = lojas.find((l) => l.id === valor) ?? null
  const contagemAtual = valor !== null ? contagens[valor] : undefined

  const filtradas = useMemo(() => {
    const t = normalizar(termo.trim())
    if (!t) return lojas
    return lojas.filter((l) => normalizar(l.nome).includes(t))
  }, [lojas, termo])

  const escolher = (loja: LojaLista): void => {
    onSelecionar(loja.id)
    setTermo('')
    setAberto(false)
  }

  return (
    <div className="relative">
      <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
        Loja
      </span>
      <div className="relative">
        <Store
          size={16}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
        />
        <input
          type="text"
          value={aberto ? termo : (selecionada?.nome ?? '')}
          placeholder="Digite para buscar a loja…"
          onFocus={() => {
            setAberto(true)
            setTermo('')
          }}
          onBlur={() => setTimeout(() => setAberto(false), 120)}
          onChange={(e) => setTermo(e.target.value)}
          className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-8 text-sm
                     text-slate-700 outline-none transition placeholder:text-slate-400
                     focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        />
        <ChevronDown
          size={16}
          className={`pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 transition ${
            aberto ? 'rotate-180' : ''
          }`}
        />
      </div>

      {aberto ? (
        <div className="absolute z-20 mt-1 max-h-72 w-full overflow-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
          {filtradas.length === 0 ? (
            <p className="px-3 py-2 text-sm text-slate-500">Nenhuma loja encontrada.</p>
          ) : (
            filtradas.map((loja) => {
              const contagem = contagens[loja.id]
              return (
                <button
                  key={loja.id}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault()
                    escolher(loja)
                  }}
                  className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition hover:bg-blue-50 ${
                    loja.id === valor
                      ? 'bg-blue-50/60 font-semibold text-blue-700'
                      : 'text-slate-700'
                  }`}
                >
                  <span className="flex-1 truncate">{loja.nome}</span>
                  {contagem && contagem.criticos > 0 ? (
                    <span
                      className="shrink-0 rounded-full bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700"
                      title={`${contagem.criticos} emergência(s) crítica(s)`}
                    >
                      {contagem.criticos}
                    </span>
                  ) : null}
                  {contagem && contagem.criticos === 0 && contagem.alertas > 0 ? (
                    <span
                      className="shrink-0 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-700"
                      title={`${contagem.alertas} alerta(s)`}
                    >
                      {contagem.alertas}
                    </span>
                  ) : null}
                  <span className="shrink-0 text-[11px] text-slate-400">{loja.regional}</span>
                </button>
              )
            })
          )}
        </div>
      ) : null}

      <p className="mt-1 flex flex-wrap items-center gap-1 text-[11px] text-slate-400">
        <Search size={11} /> {lojas.length} lojas disponíveis
        {contagemAtual ? (
          <>
            <span className="text-slate-300">·</span>
            <span
              className={
                contagemAtual.criticos > 0 ? 'font-semibold text-rose-600' : 'text-slate-400'
              }
            >
              {contagemAtual.criticos} crítico(s)
            </span>
            <span className="text-slate-300">·</span>
            <span
              className={
                contagemAtual.alertas > 0 ? 'font-semibold text-amber-600' : 'text-slate-400'
              }
            >
              {contagemAtual.alertas} alerta(s)
            </span>
          </>
        ) : null}
      </p>
    </div>
  )
}

import { Building2, Loader2, Search } from 'lucide-react'
import type { ColaboradorLista } from '../../../../preload/tipos'

interface Props {
  termo: string
  onTermo: (valor: string) => void
  resultados: ColaboradorLista[]
  buscando: boolean
  onSelecionar: (colaborador: ColaboradorLista) => void
}

/** Campo de busca por nome em todas as lojas + lista de resultados. */
export default function BuscaColaborador({
  termo,
  onTermo,
  resultados,
  buscando,
  onSelecionar
}: Props): React.JSX.Element {
  return (
    <>
      <label className="block">
        <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
          Buscar colaborador (qualquer loja)
        </span>
        <div className="relative">
          <Search
            size={16}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            value={termo}
            onChange={(e) => onTermo(e.target.value)}
            placeholder="Digite o nome…"
            autoFocus
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
          {buscando ? (
            <Loader2
              size={15}
              className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-slate-400"
            />
          ) : null}
        </div>
      </label>

      <ul className="max-h-64 overflow-y-auto rounded-lg border border-slate-200">
        {resultados.length === 0 ? (
          <li className="px-3 py-4 text-center text-xs text-slate-500">
            {termo.trim().length < 2
              ? 'Digite pelo menos 2 letras do nome.'
              : 'Nenhum colaborador encontrado.'}
          </li>
        ) : (
          resultados.map((colaborador) => (
            <li key={colaborador.id}>
              <button
                type="button"
                onClick={() => onSelecionar(colaborador)}
                className="flex w-full items-center gap-2 border-b border-slate-100 px-3 py-2 text-left transition last:border-0 hover:bg-blue-50"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-slate-800">
                    {colaborador.nome}
                  </span>
                  <span className="block truncate text-[11px] text-slate-500">
                    {colaborador.loja} · {colaborador.regional} · {colaborador.cargo ?? '—'}
                  </span>
                </span>
                <Building2 size={13} className="shrink-0 text-slate-400" />
              </button>
            </li>
          ))
        )}
      </ul>
    </>
  )
}

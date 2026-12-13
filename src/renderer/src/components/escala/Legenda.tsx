const ITENS = [
  { cor: 'bg-emerald-100 border-emerald-200', texto: 'Trabalhando (turno)' },
  { cor: 'bg-slate-100 border-slate-200', texto: 'Folga / DSR' },
  { cor: 'bg-sky-100 border-sky-200', texto: 'Plantão 12x36' },
  { cor: 'bg-amber-100 border-amber-200', texto: 'Férias / afastado' },
  { cor: 'bg-rose-100 border-rose-200', texto: 'Conflito (loja aberta sem equipe)' }
]

export default function Legenda(): React.JSX.Element {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 shadow-sm">
      <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
        Legenda
      </span>
      {ITENS.map((item) => (
        <span key={item.texto} className="flex items-center gap-1.5 text-xs text-slate-600">
          <span className={`h-3.5 w-3.5 rounded border ${item.cor}`} />
          {item.texto}
        </span>
      ))}
    </div>
  )
}

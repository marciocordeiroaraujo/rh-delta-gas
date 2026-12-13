import { Table2 } from 'lucide-react'
import type { TabelaStatus } from '../../../preload/tipos'
import { formatarNumero } from '../lib/formato'

interface Props {
  tabelas: TabelaStatus[]
}

export default function TabelaContagens({ tabelas }: Props): React.JSX.Element {
  const maior = Math.max(...tabelas.map((t) => t.registros), 1)

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <header className="mb-4 flex items-center gap-2">
        <Table2 size={18} className="text-blue-600" />
        <h2 className="text-base font-semibold text-slate-800">Tabelas criadas</h2>
        <span className="ml-auto text-xs font-medium text-slate-500">{tabelas.length} tabelas</span>
      </header>

      <ul className="space-y-2.5">
        {tabelas.map((t) => {
          const largura = Math.round((t.registros / maior) * 100)
          return (
            <li key={t.tabela}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="font-medium text-slate-700">{t.rotulo}</span>
                <span className="tabular-nums text-slate-600">{formatarNumero(t.registros)}</span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full ${t.registros > 0 ? 'bg-blue-500' : 'bg-slate-200'}`}
                  style={{ width: `${largura}%` }}
                />
              </div>
              <p className="mt-0.5 font-mono text-[11px] text-slate-400">{t.tabela}</p>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

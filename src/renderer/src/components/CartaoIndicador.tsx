import type { LucideIcon } from 'lucide-react'
import { formatarNumero } from '../lib/formato'

interface Props {
  titulo: string
  valor: number
  icone: LucideIcon
  cor?: 'azul' | 'verde' | 'ambar' | 'violeta' | 'rosa'
  detalhe?: string
}

const CORES: Record<string, string> = {
  azul: 'bg-blue-50 text-blue-700 ring-blue-100',
  verde: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
  ambar: 'bg-amber-50 text-amber-700 ring-amber-100',
  violeta: 'bg-violet-50 text-violet-700 ring-violet-100',
  rosa: 'bg-rose-50 text-rose-700 ring-rose-100'
}

export default function CartaoIndicador({
  titulo,
  valor,
  icone: Icone,
  cor = 'azul',
  detalhe
}: Props): React.JSX.Element {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{titulo}</p>
          <p className="mt-1 text-2xl font-bold text-slate-800">{formatarNumero(valor)}</p>
          {detalhe ? <p className="mt-1 text-xs text-slate-500">{detalhe}</p> : null}
        </div>
        <span className={`rounded-lg p-2 ring-1 ${CORES[cor]}`}>
          <Icone size={20} strokeWidth={2} />
        </span>
      </div>
    </div>
  )
}

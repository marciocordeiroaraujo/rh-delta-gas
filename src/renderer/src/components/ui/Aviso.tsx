/** Aviso de sucesso simples, fechável (usado após cadastro/remoção). */
import { CheckCircle2, X } from 'lucide-react'

interface Props {
  texto: string
  onFechar: () => void
}

export default function Aviso({ texto, onFechar }: Props): React.JSX.Element {
  return (
    <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
      <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-600" />
      <p className="flex-1 text-xs font-medium text-emerald-800">{texto}</p>
      <button
        type="button"
        onClick={onFechar}
        className="rounded-md p-0.5 text-emerald-700 transition hover:bg-emerald-100"
        aria-label="Fechar aviso"
      >
        <X size={14} />
      </button>
    </div>
  )
}

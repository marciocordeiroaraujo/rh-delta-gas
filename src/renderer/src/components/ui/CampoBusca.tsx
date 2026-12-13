import { Search } from 'lucide-react'

interface Props {
  valor: string
  onChange: (valor: string) => void
  placeholder?: string
  className?: string
}

export default function CampoBusca({
  valor,
  onChange,
  placeholder = 'Buscar…',
  className = ''
}: Props): React.JSX.Element {
  return (
    <div className={`relative ${className}`}>
      <Search
        size={16}
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
      />
      <input
        type="text"
        value={valor}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm
                   text-slate-700 outline-none transition placeholder:text-slate-400
                   focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
      />
    </div>
  )
}

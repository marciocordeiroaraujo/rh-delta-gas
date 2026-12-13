interface Opcao {
  valor: string
  rotulo: string
}

interface Props {
  rotulo?: string
  valor: string
  opcoes: Opcao[]
  onChange: (valor: string) => void
  className?: string
}

export default function Seletor({
  rotulo,
  valor,
  opcoes,
  onChange,
  className = ''
}: Props): React.JSX.Element {
  return (
    <label className={`block ${className}`}>
      {rotulo ? (
        <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
          {rotulo}
        </span>
      ) : null}
      <select
        value={valor}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm
                   text-slate-700 outline-none transition focus:border-blue-500
                   focus:ring-2 focus:ring-blue-100"
      >
        {opcoes.map((o) => (
          <option key={o.valor} value={o.valor}>
            {o.rotulo}
          </option>
        ))}
      </select>
    </label>
  )
}

import type { CelulaDia as Celula } from '../../../../preload/tipos'
import type { ConflitoCelula } from '../../utils/tiposAuditoria'

const ESTILOS: Record<string, string> = {
  trabalho: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  folga: 'border-slate-200 bg-slate-100 text-slate-500',
  plantao: 'border-sky-200 bg-sky-50 text-sky-900',
  atencao: 'border-amber-200 bg-amber-50 text-amber-900'
}

const DESTAQUES: Record<string, string> = {
  critico: 'border-rose-400 ring-2 ring-rose-200',
  alerta: 'border-amber-400 ring-2 ring-amber-200'
}

interface Props {
  celula: Celula
  titulo?: string
  conflito?: ConflitoCelula
  onSelecionar?: () => void
}

export default function CelulaDia({
  celula,
  titulo,
  conflito,
  onSelecionar
}: Props): React.JSX.Element {
  const estilo = ESTILOS[celula.status] ?? ESTILOS.folga
  const destaque = conflito ? DESTAQUES[conflito.severidade] : ''
  const rotulo = celula.detalhe
  const dica = conflito?.motivos.length
    ? `${titulo ?? ''} — ${conflito.motivos.join(' · ')}`
    : titulo

  return (
    <button
      type="button"
      onClick={onSelecionar}
      title={dica}
      className={`relative flex min-h-[46px] w-full flex-col justify-center rounded-md border px-2 py-1 text-center transition ${estilo} ${destaque} ${
        onSelecionar
          ? 'cursor-pointer hover:brightness-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400'
          : ''
      }`}
    >
      {conflito ? (
        <span
          className={`absolute right-1 top-1 h-1.5 w-1.5 rounded-full ${
            conflito.severidade === 'critico' ? 'bg-rose-500' : 'bg-amber-500'
          }`}
        />
      ) : null}

      {celula.status === 'trabalho' || celula.status === 'plantao' ? (
        <>
          <span className="text-[11px] font-bold leading-tight">{celula.codigo ?? '—'}</span>
          <span className="text-[10px] leading-tight opacity-80">{celula.horario ?? '—'}</span>
        </>
      ) : (
        <span className="text-[10px] font-bold uppercase leading-tight tracking-wide">
          {rotulo ?? 'FOLGA'}
        </span>
      )}
    </button>
  )
}

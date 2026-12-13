/** Fase 8B — coluna de turno que recebe os cartões arrastados. */
import type { LinhaEscala } from '../../../../preload/tipos'
import { horasTexto } from '../../utils/tiposAuditoria'
import type { TurnoGrade } from '../../utils/tiposRodizio'
import CartaoArrastavel from './CartaoArrastavel'

interface Props {
  turno: TurnoGrade
  linhas: LinhaEscala[]
  arrastando: number | null
  onInicio: (id: number | null) => void
  onSoltar: (turno: TurnoGrade, evento: React.DragEvent<HTMLDivElement>) => void
}

export default function ColunaTurno({
  turno,
  linhas,
  arrastando,
  onInicio,
  onSoltar
}: Props): React.JSX.Element {
  return (
    <div
      onDragOver={(evento) => evento.preventDefault()}
      onDrop={(evento) => onSoltar(turno, evento)}
      className="flex min-h-[132px] flex-col rounded-lg border border-dashed border-slate-300 bg-white p-2 transition hover:border-blue-300"
    >
      <header className="mb-1.5">
        <div className="flex items-center gap-1">
          <p className="text-xs font-bold text-slate-700">{turno.rotulo}</p>
          <span className="ml-auto rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
            {linhas.length}
          </span>
        </div>
        <p className="text-[10px] leading-snug text-slate-500">
          {turno.descricao}
          {turno.horasDia > 0 ? ` · ${horasTexto(turno.horasDia)}/dia` : ''}
        </p>
      </header>
      <div className="space-y-1">
        {linhas.length === 0 ? (
          <p className="rounded border border-dashed border-slate-200 px-2 py-2 text-center text-[10px] text-slate-400">
            Solte um colaborador aqui
          </p>
        ) : (
          linhas.map((linha) => (
            <CartaoArrastavel
              key={linha.colaboradorId}
              linha={linha}
              ativo={arrastando === linha.colaboradorId}
              onInicio={onInicio}
            />
          ))
        )}
      </div>
    </div>
  )
}

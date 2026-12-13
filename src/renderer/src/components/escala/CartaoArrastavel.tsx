/** Fase 8B — cartão arrastável de colaborador (HTML5 drag and drop). */
import { AlertTriangle, GripVertical } from 'lucide-react'
import type { LinhaEscala } from '../../../../preload/tipos'
import { horasTexto } from '../../utils/tiposAuditoria'
import { cargaDaSemana } from '../../utils/turnosLoja'

interface Props {
  linha: LinhaEscala
  ativo: boolean
  onInicio: (id: number | null) => void
}

export default function CartaoArrastavel({ linha, ativo, onInicio }: Props): React.JSX.Element {
  const horas = cargaDaSemana(linha)
  return (
    <div
      draggable
      onDragStart={(evento) => {
        evento.dataTransfer.setData('text/plain', String(linha.colaboradorId))
        evento.dataTransfer.effectAllowed = 'move'
        onInicio(linha.colaboradorId)
      }}
      onDragEnd={() => onInicio(null)}
      title={`Arraste ${linha.nome} para um turno`}
      className={`flex cursor-grab items-start gap-1.5 rounded-lg border px-2 py-1.5 transition active:cursor-grabbing ${
        ativo
          ? 'border-blue-400 bg-blue-100/70'
          : 'border-slate-200 bg-white hover:border-blue-300 hover:bg-blue-50/50'
      }`}
    >
      <GripVertical size={12} className="mt-0.5 shrink-0 text-slate-400" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[11px] font-semibold text-slate-800">{linha.nome}</p>
        <p className="text-[10px] text-slate-500">
          {linha.codigoTurno ?? 'SEM HORÁRIO'}
          {horas > 0 ? ` · ${horasTexto(horas)}/sem` : ' · sem carga'}
        </p>
      </div>
      {!linha.codigoTurno ? (
        <AlertTriangle size={12} className="mt-0.5 shrink-0 text-amber-500" />
      ) : null}
    </div>
  )
}

/** Fase 8B — botão e painel de montagem por arrastar e soltar na Escala Visual. */
import { useState } from 'react'
import { MousePointerClick } from 'lucide-react'
import type { EscalaSemana, ParametrosRh } from '../../../../preload/tipos'
import MontarHorarios from './MontarHorarios'

interface Props {
  escala: EscalaSemana
  parametros: ParametrosRh
  onAtualizar: () => Promise<EscalaSemana | null>
  onSalvo: () => void
}

export default function BarraMontagem({
  escala,
  parametros,
  onAtualizar,
  onSalvo
}: Props): React.JSX.Element {
  const [montando, setMontando] = useState(false)

  return (
    <>
      <div className="flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => setMontando((valor) => !valor)}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
            montando
              ? 'border-blue-600 bg-blue-600 text-white'
              : 'border-slate-300 bg-white text-slate-600 hover:border-blue-300 hover:text-blue-700'
          }`}
        >
          <MousePointerClick size={13} />
          {montando ? 'Fechar montagem' : 'Montar Horários (Arrastar e Soltar)'}
        </button>
      </div>

      {montando ? (
        <MontarHorarios
          escala={escala}
          parametros={parametros}
          onAtualizar={onAtualizar}
          onSalvo={onSalvo}
        />
      ) : null}
    </>
  )
}

/** Estados de carregamento/erro/lojas vazias da Escala Visual. */
import { AlertTriangle, CalendarOff, Loader2 } from 'lucide-react'

interface Props {
  erro: string | null
  carregando: boolean
  semLojas: boolean
}

export default function EstadoEscala({ erro, carregando, semLojas }: Props): React.JSX.Element {
  return (
    <>
      {erro ? (
        <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4">
          <AlertTriangle className="mt-0.5 shrink-0 text-rose-600" size={18} />
          <div>
            <p className="text-sm font-semibold text-rose-800">
              Não foi possível carregar a escala
            </p>
            <p className="mt-1 text-sm text-rose-700">{erro}</p>
          </div>
        </div>
      ) : null}

      {carregando ? (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white py-16 text-slate-500">
          <Loader2 className="animate-spin" size={18} />
          Carregando a escala da loja…
        </div>
      ) : null}

      {semLojas ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white py-16 text-slate-500">
          <CalendarOff size={22} />
          <p className="text-sm">Nenhuma loja encontrada para esta regional.</p>
        </div>
      ) : null}
    </>
  )
}

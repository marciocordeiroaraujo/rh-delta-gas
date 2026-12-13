import { AlertTriangle, ArrowLeft, Loader2 } from 'lucide-react'
import type { ColaboradorLista, LinhaEscala } from '../../../../preload/tipos'
import { DIAS_SEMANA } from '../../utils/tiposAuditoria'

export type TipoAcao = 'ausencia' | 'folga'

interface Props {
  tipo: TipoAcao
  escolhido: ColaboradorLista
  linha: LinhaEscala | null
  carregando: boolean
  erro: string | null
  motivo: string
  onMotivo: (texto: string) => void
  onVoltar: () => void
  onDia: (dia: number) => void
}

const DICA: Record<TipoAcao, string> = {
  ausencia: 'Escolha um dia em que a pessoa trabalha. O sistema simula o impacto antes de salvar.',
  folga: 'Escolha um dia de folga da pessoa para mover ou trocar com um colega.'
}

function rotuloDia(linha: LinhaEscala | null, indice: number): string {
  if (!linha) return DIAS_SEMANA[indice]
  const celula = linha.dias[indice]
  if (celula.status === 'folga') return 'Folga'
  if (celula.status === 'trabalho' || celula.status === 'plantao')
    return celula.horario ?? 'Trabalha'
  return celula.detalhe ?? 'Indisponível'
}

/** Cartão do colaborador escolhido + escolha do dia e motivo. */
export default function SelecaoDiaAcao({
  tipo,
  escolhido,
  linha,
  carregando,
  erro,
  motivo,
  onMotivo,
  onVoltar,
  onDia
}: Props): React.JSX.Element {
  const podeNoDia = (indice: number): boolean => {
    if (!linha) return false
    const celula = linha.dias[indice]
    return tipo === 'ausencia' ? celula.periodos.length > 0 : celula.status === 'folga'
  }

  return (
    <>
      <div className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-slate-800">{escolhido.nome}</p>
          <p className="truncate text-[11px] text-slate-500">
            {escolhido.loja} · {escolhido.regional}
          </p>
        </div>
        <button
          type="button"
          onClick={onVoltar}
          className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-100"
        >
          <ArrowLeft size={11} /> Trocar
        </button>
      </div>

      {carregando ? (
        <p className="flex items-center gap-2 text-xs text-slate-500">
          <Loader2 size={14} className="animate-spin" /> Carregando a escala da loja…
        </p>
      ) : null}

      {erro ? (
        <p className="flex items-start gap-1 text-xs text-rose-600">
          <AlertTriangle size={12} className="mt-0.5 shrink-0" /> {erro}
        </p>
      ) : null}

      {linha ? (
        <>
          <p className="text-xs text-slate-600">{DICA[tipo]}</p>
          <div className="grid grid-cols-7 gap-1">
            {DIAS_SEMANA.map((diaSemana, indice) => {
              const ativo = podeNoDia(indice)
              return (
                <button
                  key={diaSemana}
                  type="button"
                  disabled={!ativo}
                  onClick={() => onDia(indice)}
                  className={`rounded-lg border px-1 py-1.5 text-center transition ${
                    ativo
                      ? 'border-slate-300 bg-white text-slate-700 hover:border-blue-400 hover:bg-blue-50'
                      : 'cursor-not-allowed border-slate-200 bg-slate-50 text-slate-300'
                  }`}
                >
                  <span className="block text-[11px] font-bold">{diaSemana}</span>
                  <span className="block text-[9px]">{rotuloDia(linha, indice)}</span>
                </button>
              )
            })}
          </div>

          <label className="block">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Motivo (opcional)
            </span>
            <input
              type="text"
              value={motivo}
              onChange={(e) => onMotivo(e.target.value)}
              placeholder="Ex.: atestado médico, troca pedida pelo colaborador…"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </label>
        </>
      ) : null}
    </>
  )
}

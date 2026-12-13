import { useMemo, useState } from 'react'
import { AlertOctagon, CheckCircle2, ChevronDown, ChevronUp, ShieldAlert } from 'lucide-react'
import type { EscalaSemana, ParametrosRh } from '../../../../preload/tipos'
import { sugerirSolucoes } from '../../utils/sugestoesEmergencia'
import type { ResultadoAuditoria } from '../../utils/tiposAuditoria'
import CartaoSinal from './CartaoSinal'

interface Props {
  escala: EscalaSemana
  parametros: ParametrosRh
  auditoria: ResultadoAuditoria
  /** Chamado depois de alocar o volante por uma sugestão (recarrega a escala). */
  onVolanteAlocado?: () => void
}

export default function PainelEmergencias({
  escala,
  parametros,
  auditoria,
  onVolanteAlocado
}: Props): React.JSX.Element {
  const [aberto, setAberto] = useState(true)
  /** Fase 14: painel inteiro recolhido por padrão (só o cabeçalho fica). */
  const [visivel, setVisivel] = useState(false)

  const planos = useMemo(
    () =>
      auditoria.sinais.map((sinal) => ({
        sinal,
        sugestoes: sugerirSolucoes(sinal, { escala, parametros })
      })),
    [auditoria, escala, parametros]
  )

  const total = planos.length
  const semSinais = total === 0

  return (
    <section
      className={`overflow-hidden rounded-xl border border-l-4 shadow-sm ${
        semSinais
          ? 'border-emerald-200 border-l-emerald-500 bg-emerald-50/60'
          : 'border-slate-200 border-l-rose-500 bg-white'
      }`}
    >
      <div
        className={`flex flex-wrap items-center gap-2 px-4 py-2.5 ${semSinais ? '' : 'bg-rose-50'}`}
      >
        {semSinais ? (
          <CheckCircle2 size={16} className="text-emerald-600" />
        ) : (
          <ShieldAlert size={16} className="text-rose-600" />
        )}
        <h3 className="text-sm font-semibold text-slate-700">Sinais de emergência da semana</h3>

        {!semSinais ? (
          <div className="flex items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-700">
              <AlertOctagon size={11} />
              {auditoria.criticos} crítico(s)
            </span>
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-700">
              {auditoria.alertas} alerta(s)
            </span>
          </div>
        ) : (
          <span className="text-xs text-emerald-700">
            Nenhum conflito encontrado na semana {escala.semana}.
          </span>
        )}

        {!semSinais ? (
          <button
            type="button"
            onClick={() => setVisivel((valor) => !valor)}
            title={visivel ? 'Esconder os sinais da semana' : 'Exibir os sinais da semana'}
            className="ml-auto inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-bold text-slate-600 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
          >
            {visivel ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
            {visivel ? 'Esconder' : 'Exibir'}
          </button>
        ) : null}

        {visivel && !semSinais ? (
          <button
            type="button"
            onClick={() => setAberto((valor) => !valor)}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-slate-600 transition hover:bg-slate-100"
          >
            {aberto ? 'Recolher detalhes' : 'Ver detalhes'}
            {aberto ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
        ) : null}
      </div>

      {visivel && aberto && !semSinais ? (
        <div className="space-y-2 border-t border-slate-200 bg-slate-50/60 p-3">
          {planos.map(({ sinal, sugestoes }) => (
            <CartaoSinal
              key={sinal.id}
              sinal={sinal}
              sugestoes={sugestoes}
              onVolanteAlocado={onVolanteAlocado}
            />
          ))}
        </div>
      ) : null}
    </section>
  )
}

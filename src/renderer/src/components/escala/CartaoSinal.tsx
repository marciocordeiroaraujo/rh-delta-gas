import { useState } from 'react'
import {
  AlertOctagon,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Lightbulb,
  Loader2,
  Truck
} from 'lucide-react'
import { DIAS_SEMANA, ROTULOS_TIPO, type SinalEmergencia } from '../../utils/tiposAuditoria'
import { limparCacheContagens } from '../../utils/contagemEmergencias'
import type { Sugestao } from '../../utils/sugestoesEmergencia'

interface Props {
  sinal: SinalEmergencia
  sugestoes: Sugestao[]
  /** Chamado após alocar o volante pela própria sugestão. */
  onVolanteAlocado?: () => void
}

const ORDEM = ['1º', '2º', '3º', '4º']

/**
 * Fase 15: barra lateral colorida em cada sugestão, para escolher rápido —
 * azul para volante regional, âmbar para ajuste de horário e cinza para o resto.
 */
function barraDaSugestao(sugestao: Sugestao): string {
  if (sugestao.acao?.tipo === 'alocar_volante') return 'border-l-sky-500'
  if (/volante/i.test(sugestao.canal)) return 'border-l-sky-500'
  if (/hor[áa]rio|ajust/i.test(sugestao.canal)) return 'border-l-amber-500'
  return 'border-l-slate-300'
}

export default function CartaoSinal({
  sinal,
  sugestoes,
  onVolanteAlocado
}: Props): React.JSX.Element {
  const [aberto, setAberto] = useState(sinal.severidade === 'critico')
  const [salvando, setSalvando] = useState<string | null>(null)
  const [erroAcao, setErroAcao] = useState<string | null>(null)
  const critico = sinal.severidade === 'critico'
  const Icone = critico ? AlertOctagon : AlertTriangle

  const alocarVolante = async (sugestao: Sugestao): Promise<void> => {
    const acao = sugestao.acao
    if (!acao || acao.tipo !== 'alocar_volante') return
    setSalvando(sugestao.descricao)
    setErroAcao(null)
    try {
      await window.api.alocarVolante({
        grupo: acao.grupo,
        semana: acao.semana,
        dia: DIAS_SEMANA[acao.dia] ?? '',
        lojaId: acao.lojaId,
        observacao: 'Alocado pela sugestão de emergência'
      })
      limparCacheContagens()
      onVolanteAlocado?.()
    } catch (e) {
      setErroAcao(e instanceof Error ? e.message : String(e))
    } finally {
      setSalvando(null)
    }
  }

  return (
    <article
      className={`rounded-lg border p-3 ${
        critico ? 'border-rose-200 bg-rose-50/70' : 'border-amber-200 bg-amber-50/70'
      }`}
    >
      <div className="flex items-start gap-2">
        <Icone
          size={16}
          className={`mt-0.5 shrink-0 ${critico ? 'text-rose-600' : 'text-amber-600'}`}
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className={`text-sm font-semibold ${critico ? 'text-rose-800' : 'text-amber-800'}`}>
              {sinal.titulo}
            </p>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                critico ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700'
              }`}
            >
              {critico ? 'crítico' : 'alerta'}
            </span>
            <span className="rounded-full bg-white/70 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
              {ROTULOS_TIPO[sinal.tipo]}
            </span>
            {sinal.dia !== undefined ? (
              <span className="rounded-full bg-white/70 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                {DIAS_SEMANA[sinal.dia]}
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-xs leading-relaxed text-slate-700">{sinal.motivo}</p>

          {sugestoes.length ? (
            <>
              <button
                type="button"
                onClick={() => setAberto((valor) => !valor)}
                className="mt-2 inline-flex items-center gap-1 rounded-md border border-white/80 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 transition hover:border-slate-300"
              >
                <Lightbulb size={12} className="text-amber-500" />
                Como resolver ({sugestoes.length})
                {aberto ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
              </button>

              {aberto ? (
                <ol className="mt-2 space-y-1.5">
                  {sugestoes.map((sugestao, indice) => (
                    <li
                      key={`${sugestao.canal}-${indice}`}
                      className={`rounded-md border border-l-4 border-white/80 bg-white px-2.5 py-2 ${barraDaSugestao(sugestao)}`}
                    >
                      <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                        <span className="rounded bg-slate-100 px-1 text-[10px] text-slate-600">
                          {ORDEM[sugestao.prioridade - 1]}
                        </span>
                        {sugestao.canal}
                      </p>
                      <p className="mt-0.5 text-xs font-medium text-slate-800">
                        {sugestao.descricao}
                      </p>
                      {sugestao.detalhe ? (
                        <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
                          {sugestao.detalhe}
                        </p>
                      ) : null}
                      {sugestao.acao?.tipo === 'alocar_volante' ? (
                        <button
                          type="button"
                          onClick={() => void alocarVolante(sugestao)}
                          disabled={Boolean(salvando)}
                          className="mt-1.5 inline-flex items-center gap-1 rounded-md bg-sky-600 px-2 py-1 text-[11px] font-bold text-white transition hover:bg-sky-700 disabled:opacity-60"
                        >
                          {salvando === sugestao.descricao ? (
                            <Loader2 size={12} className="animate-spin" />
                          ) : (
                            <Truck size={12} />
                          )}
                          Alocar Volante neste dia
                        </button>
                      ) : null}
                    </li>
                  ))}
                </ol>
              ) : null}
              {erroAcao ? (
                <p className="mt-1.5 text-[11px] font-semibold text-rose-600">{erroAcao}</p>
              ) : null}
            </>
          ) : (
            <p className="mt-2 text-[11px] italic text-slate-500">
              Sem sugestão automática — avaliar manualmente com a gerência.
            </p>
          )}
        </div>
      </div>
    </article>
  )
}

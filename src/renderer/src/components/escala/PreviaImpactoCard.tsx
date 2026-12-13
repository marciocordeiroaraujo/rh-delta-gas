import { AlertTriangle, ArrowRight, CheckCircle2, Loader2, ShieldAlert, Zap } from 'lucide-react'
import type { PreviaImpacto } from '../../utils/rebalanceador'

interface Props {
  previa: PreviaImpacto
  salvando: boolean
  onConfirmar: () => void
  onCancelar: () => void
}

const ESTILOS = {
  ok: {
    caixa: 'border-emerald-200 bg-emerald-50',
    titulo: 'text-emerald-800',
    selo: 'bg-emerald-100 text-emerald-700',
    Icone: CheckCircle2
  },
  atencao: {
    caixa: 'border-amber-200 bg-amber-50',
    titulo: 'text-amber-800',
    selo: 'bg-amber-100 text-amber-700',
    Icone: AlertTriangle
  },
  critico: {
    caixa: 'border-rose-200 bg-rose-50',
    titulo: 'text-rose-800',
    selo: 'bg-rose-100 text-rose-700',
    Icone: ShieldAlert
  }
}

export default function PreviaImpactoCard({
  previa,
  salvando,
  onConfirmar,
  onCancelar
}: Props): React.JSX.Element {
  const estilo = ESTILOS[previa.status]
  const Icone = estilo.Icone
  const podeSalvar = previa.aplicacao.folgas.length + previa.aplicacao.ausencias.length > 0

  return (
    <div className={`rounded-lg border p-3 ${estilo.caixa}`}>
      <div className="flex items-start gap-2">
        <Icone size={16} className={`mt-0.5 shrink-0 ${estilo.titulo}`} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className={`text-sm font-bold ${estilo.titulo}`}>Prévia de impacto</p>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${estilo.selo}`}
            >
              {previa.status === 'ok'
                ? '100% dentro das regras'
                : previa.status === 'atencao'
                  ? 'atenção'
                  : 'conflito'}
            </span>
            {previa.resolvidoAutomaticamente ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                <Zap size={10} /> rebalanceado em cascata
              </span>
            ) : null}
          </div>

          <p className="mt-1 text-xs leading-relaxed text-slate-700">{previa.mensagem}</p>

          <p className="mt-1 text-[11px] text-slate-600">
            Conflitos CLT: <strong>{previa.antes.criticos}</strong> crítico(s)/
            {previa.antes.alertas} alerta(s) <ArrowRight size={10} className="inline" />{' '}
            <strong>{previa.depois.criticos}</strong> crítico(s)/{previa.depois.alertas} alerta(s).
          </p>

          {previa.alteracoes.length ? (
            <ul className="mt-2 space-y-1.5">
              {previa.alteracoes.map((alteracao, indice) => (
                <li
                  key={`${alteracao.colaboradorId}-${indice}`}
                  className="rounded-md border border-white/90 bg-white px-2.5 py-1.5"
                >
                  <p className="text-xs font-semibold text-slate-800">{alteracao.nome}</p>
                  <p className="text-[11px] text-slate-600">
                    {alteracao.antes} <ArrowRight size={10} className="inline" />{' '}
                    <strong className="text-slate-800">{alteracao.depois}</strong>
                  </p>
                  <p className="text-[10px] text-slate-500">{alteracao.motivo}</p>
                </li>
              ))}
            </ul>
          ) : null}

          {previa.novosSinais.length ? (
            <ul className="mt-2 space-y-1 text-[11px] text-slate-700">
              {previa.novosSinais.slice(0, 3).map((sinal) => (
                <li key={sinal.id} className="flex items-start gap-1">
                  <AlertTriangle size={10} className="mt-0.5 shrink-0" />
                  {sinal.titulo}
                </li>
              ))}
            </ul>
          ) : null}

          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onConfirmar}
              disabled={!podeSalvar || salvando}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {salvando ? <Loader2 size={13} className="animate-spin" /> : null}
              {salvando ? 'Salvando…' : 'Confirmar e Salvar'}
            </button>
            <button
              type="button"
              onClick={onCancelar}
              disabled={salvando}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-60"
            >
              Cancelar
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

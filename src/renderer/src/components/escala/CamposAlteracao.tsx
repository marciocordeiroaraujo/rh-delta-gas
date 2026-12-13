import type { LinhaEscala } from '../../../../preload/tipos'
import { DIAS_SEMANA } from '../../utils/tiposAuditoria'

export type ModoAlteracao = 'mover' | 'ausencia' | 'trocar'

interface Props {
  modo: ModoAlteracao
  linha: LinhaEscala
  dia: number
  diasFolga: number[]
  diasTrabalho: number[]
  diaOrigem: number
  diaDestino: number
  onOrigem: (dia: number) => void
  onDestino: (dia: number) => void
  colegas: LinhaEscala[]
  colegaId: number | null
  onColega: (id: number | null) => void
  folgasColega: { nome: string; indice: number }[]
  diaFolgaColega: number
  onDiaFolgaColega: (dia: number) => void
  motivo: string
  onMotivo: (texto: string) => void
}

const rotulo = 'mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500'
const campo = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700'

interface PropsAbas {
  modo: ModoAlteracao
  ehFolga: boolean
  onModo: (modo: ModoAlteracao) => void
}

/** Abas de ação do modal (mover / ausência / trocar). */
export function AbasModo({ modo, ehFolga, onModo }: PropsAbas): React.JSX.Element {
  const abas: { id: ModoAlteracao; texto: string }[] = [
    { id: 'mover', texto: 'Mover folga' },
    { id: 'ausencia', texto: 'Marcar ausência/atestado' }
  ]
  if (ehFolga) abas.push({ id: 'trocar', texto: 'Trocar com colega' })

  return (
    <div className="flex flex-wrap gap-2">
      {abas.map((aba) => (
        <button
          key={aba.id}
          type="button"
          onClick={() => onModo(aba.id)}
          className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
            modo === aba.id
              ? 'bg-blue-600 text-white'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          {aba.texto}
        </button>
      ))}
    </div>
  )
}

export default function CamposAlteracao({
  modo,
  linha,
  dia,
  diasFolga,
  diasTrabalho,
  diaOrigem,
  diaDestino,
  onOrigem,
  onDestino,
  colegas,
  colegaId,
  onColega,
  folgasColega,
  diaFolgaColega,
  onDiaFolgaColega,
  motivo,
  onMotivo
}: Props): React.JSX.Element {
  const opcoes = (indices: number[]): React.JSX.Element[] =>
    indices.map((indice) => (
      <option key={indice} value={indice}>
        {DIAS_SEMANA[indice]}
      </option>
    ))

  return (
    <>
      {modo === 'mover' ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className={rotulo}>Folga atual</span>
            <select
              value={diaOrigem}
              onChange={(e) => onOrigem(Number(e.target.value))}
              className={campo}
            >
              {opcoes(diasFolga)}
            </select>
          </label>
          <label className="block">
            <span className={rotulo}>Mover para</span>
            <select
              value={diaDestino}
              onChange={(e) => onDestino(Number(e.target.value))}
              className={campo}
            >
              {opcoes(diasTrabalho)}
            </select>
          </label>
        </div>
      ) : null}

      {modo === 'ausencia' ? (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          A pessoa ficará <strong>ausente em {DIAS_SEMANA[dia]}</strong> nesta semana (atestado ou
          falta). O sistema verifica a cobertura e sugere uma troca automática se precisar.
        </p>
      ) : null}

      {modo === 'trocar' ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className={rotulo}>Colega que trabalha em {DIAS_SEMANA[dia]}</span>
            <select
              value={colegaId ?? ''}
              onChange={(e) => onColega(e.target.value ? Number(e.target.value) : null)}
              className={campo}
            >
              <option value="">Escolha o colega…</option>
              {colegas.map((c) => (
                <option key={c.colaboradorId} value={c.colaboradorId}>
                  {c.nome}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className={rotulo}>Folga que o colega cede</span>
            <select
              value={diaFolgaColega}
              onChange={(e) => onDiaFolgaColega(Number(e.target.value))}
              className={campo}
            >
              <option value={-1}>Escolha o dia…</option>
              {folgasColega.map((item) => (
                <option key={item.indice} value={item.indice}>
                  {item.nome}
                </option>
              ))}
            </select>
          </label>
          <p className="text-[11px] text-slate-500 sm:col-span-2">
            {linha.nome} passa a folgar no dia escolhido do colega e trabalha em {DIAS_SEMANA[dia]};
            o colega faz o inverso.
          </p>
        </div>
      ) : null}

      <label className="mt-3 block">
        <span className={rotulo}>Motivo (opcional)</span>
        <input
          type="text"
          value={motivo}
          onChange={(e) => onMotivo(e.target.value)}
          placeholder="Ex.: troca pedida pelo colaborador, atestado médico…"
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        />
      </label>
    </>
  )
}

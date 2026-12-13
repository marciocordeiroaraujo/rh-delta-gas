import { UserPlus } from 'lucide-react'
import type { LojaLista } from '../../../../preload/tipos'
import type { ContagemEmergencia } from '../../utils/contagemEmergencias'
import Seletor from '../ui/Seletor'
import SeletorLoja from './SeletorLoja'

interface Props {
  regionais: string[]
  regional: string
  onRegional: (valor: string) => void
  lojas: LojaLista[]
  lojaId: number | null
  onLoja: (id: number) => void
  semana: number
  onSemana: (semana: number) => void
  contagens?: Record<number, ContagemEmergencia>
  /** Abre o cadastro de um novo colaborador já na loja escolhida. */
  onNovoColaborador?: () => void
}

const SEMANAS = [1, 2, 3, 4, 5, 6]

export default function FiltrosEscala({
  regionais,
  regional,
  onRegional,
  lojas,
  lojaId,
  onLoja,
  semana,
  onSemana,
  contagens,
  onNovoColaborador
}: Props): React.JSX.Element {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      {onNovoColaborador ? (
        <div className="mb-3 flex items-center justify-between gap-2">
          <span className="text-xs text-slate-400">
            Monte a semana da loja e ajuste a equipe quando precisar
          </span>
          <button
            type="button"
            onClick={onNovoColaborador}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-blue-700"
          >
            <UserPlus size={13} />+ Novo Colaborador
          </button>
        </div>
      ) : null}
      <div className="grid gap-4 md:grid-cols-[220px_1fr]">
        <Seletor
          rotulo="Regional"
          valor={regional}
          onChange={onRegional}
          opcoes={[
            { valor: '', rotulo: `Todas as regionais (${regionais.length})` },
            ...regionais.map((r) => ({ valor: r, rotulo: r }))
          ]}
        />
        <SeletorLoja lojas={lojas} valor={lojaId} onSelecionar={onLoja} contagens={contagens} />
      </div>

      <div className="mt-4">
        <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
          Semana do ciclo de folgas
        </span>
        <div className="flex flex-wrap gap-2">
          {SEMANAS.map((s) => {
            const ativo = s === semana
            return (
              <button
                key={s}
                type="button"
                onClick={() => onSemana(s)}
                className={`rounded-lg border px-4 py-2 text-sm font-semibold transition ${
                  ativo
                    ? 'border-blue-600 bg-blue-600 text-white shadow-sm'
                    : 'border-slate-300 bg-white text-slate-600 hover:border-blue-300 hover:text-blue-700'
                }`}
              >
                Semana {s}
              </button>
            )
          })}
        </div>
      </div>
    </section>
  )
}

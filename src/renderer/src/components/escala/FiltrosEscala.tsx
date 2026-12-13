import { CalendarDays, Sparkles, UserPlus } from 'lucide-react'
import type { LojaLista } from '../../../../preload/tipos'
import {
  hojeIso,
  intervaloDaSemana,
  intervaloDoCiclo,
  mesDaData,
  segundaDaSemanaNaVolta,
  semanaDaData
} from '../../utils/ciclo'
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
  /** Fase 12 — data que está sendo vista e início do ciclo (segunda da Semana 1). */
  dataReferencia: string
  onDataReferencia: (data: string) => void
  inicioCiclo: string | null
  onInicioCiclo: (data: string | null) => void
  contagens?: Record<number, ContagemEmergencia>
  /** Abre o cadastro de um novo colaborador já na loja escolhida. */
  onNovoColaborador?: () => void
  /** Fase 13: abre a geração automática da escala da loja. */
  onGerarAutomatica?: () => void
}

const SEMANAS = [1, 2, 3, 4, 5, 6]

const ROTULO = 'mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500'
const CAMPO =
  'rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-700 outline-none transition focus:border-blue-400'

export default function FiltrosEscala({
  regionais,
  regional,
  onRegional,
  lojas,
  lojaId,
  onLoja,
  semana,
  onSemana,
  dataReferencia,
  onDataReferencia,
  inicioCiclo,
  onInicioCiclo,
  contagens,
  onNovoColaborador,
  onGerarAutomatica
}: Props): React.JSX.Element {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      {onNovoColaborador ? (
        <div className="mb-3 flex items-center justify-between gap-2">
          <span className="text-xs text-slate-400">
            Monte a semana da loja e ajuste a equipe quando precisar
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {onGerarAutomatica ? (
              <button
                type="button"
                onClick={onGerarAutomatica}
                title="Distribui as folgas e a cobertura da loja respeitando 5x2, 42h, DSR e 12x36"
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-emerald-700"
              >
                <Sparkles size={13} />
                Gerar escala automaticamente
              </button>
            ) : null}
            <button
              type="button"
              onClick={onNovoColaborador}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-blue-700"
            >
              <UserPlus size={13} />+ Novo Colaborador
            </button>
          </div>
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

      {/* Fase 12: escolher a data (dia/mês) e ver o início do ciclo */}
      <div className="mt-4 flex flex-wrap items-end gap-3 border-t border-slate-100 pt-3">
        <label className="block">
          <span className={ROTULO}>Ver a escala de uma data (dia/mês)</span>
          <input
            type="date"
            value={dataReferencia}
            onChange={(evento) => {
              if (evento.target.value) onDataReferencia(evento.target.value)
            }}
            className={CAMPO}
          />
        </label>

        <label className="block">
          <span className={ROTULO}>Início do ciclo (1ª segunda-feira)</span>
          <input
            type="date"
            value={inicioCiclo ?? ''}
            onChange={(evento) => onInicioCiclo(evento.target.value || null)}
            className={CAMPO}
          />
        </label>

        <button
          type="button"
          onClick={() => onDataReferencia(hojeIso())}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
        >
          Ir para hoje
        </button>

        <div className="min-w-[230px] flex-1 text-xs text-slate-500">
          <p className="flex items-center gap-1 font-medium text-slate-600">
            <CalendarDays size={13} />
            {mesDaData(dataReferencia)}
          </p>
          <p className="mt-0.5">
            {inicioCiclo
              ? `Semana ${semana} do ciclo · ciclo de 6 semanas: ${intervaloDoCiclo(inicioCiclo)}`
              : 'Defina o início do ciclo para ver a data de cada dia.'}
          </p>
        </div>
      </div>

      <div className="mt-4">
        <span className={ROTULO}>Semana do ciclo de folgas</span>
        <div className="flex flex-wrap gap-2">
          {SEMANAS.map((s) => {
            const ativo = s === semana
            const segunda = inicioCiclo
              ? segundaDaSemanaNaVolta(inicioCiclo, s, dataReferencia)
              : null
            const trazHoje = inicioCiclo ? semanaDaData(inicioCiclo, hojeIso()) === s : false
            return (
              <button
                key={s}
                type="button"
                onClick={() => onSemana(s)}
                title={segunda ? `Semana ${s}: ${intervaloDaSemana(segunda)}` : undefined}
                className={`rounded-lg border px-3 py-1.5 text-sm font-semibold transition ${
                  ativo
                    ? 'border-blue-600 bg-blue-600 text-white shadow-sm'
                    : 'border-slate-300 bg-white text-slate-600 hover:border-blue-300 hover:text-blue-700'
                }`}
              >
                <span className="block text-left">
                  Semana {s}
                  {trazHoje ? <span className="ml-1 text-[10px] font-bold">•hoje</span> : null}
                </span>
                {segunda ? (
                  <span
                    className={`block text-left text-[11px] font-normal ${
                      ativo ? 'text-white/80' : 'text-slate-400'
                    }`}
                  >
                    {intervaloDaSemana(segunda)}
                  </span>
                ) : null}
              </button>
            )
          })}
        </div>
      </div>
    </section>
  )
}

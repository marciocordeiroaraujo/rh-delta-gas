/**
 * Fase 11 — primeira coisa da Escala Visual: as funções (cargos) e quem está
 * na loja em cada uma, com turno, folgas da semana e situação.
 */
import { Fragment, useState } from 'react'
import { ChevronDown, ChevronUp, UserRound, Users } from 'lucide-react'
import type { EscalaSemana, LinhaEscala } from '../../../../preload/tipos'

interface Props {
  escala: EscalaSemana
}

interface Grupo {
  funcao: string
  pessoas: LinhaEscala[]
}

const SEM_FUNCAO = 'Sem função cadastrada'

const CORES: Record<string, string> = {
  Ativo: 'bg-emerald-50 text-emerald-700',
  Férias: 'bg-amber-50 text-amber-700',
  Afastado: 'bg-rose-50 text-rose-700',
  Desligado: 'bg-slate-200 text-slate-600',
  'Retornou de licença': 'bg-sky-50 text-sky-700',
  'Não consta na folha': 'bg-slate-100 text-slate-500'
}

const TH = 'px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500'

/** 7.33 → "7h20". */
function horasTexto(horas: number | null | undefined): string | null {
  if (!horas || horas <= 0) return null
  const minutos = Math.round(horas * 60)
  return `${Math.floor(minutos / 60)}h${String(minutos % 60).padStart(2, '0')}`
}

/** Agrupa por função, em ordem alfabética (sem função cadastrada por último). */
function agrupar(linhas: LinhaEscala[]): Grupo[] {
  const mapa = new Map<string, LinhaEscala[]>()
  linhas.forEach((linha) => {
    const funcao = (linha.cargo ?? '').trim() || SEM_FUNCAO
    const atual = mapa.get(funcao) ?? []
    atual.push(linha)
    mapa.set(funcao, atual)
  })

  return [...mapa.entries()]
    .map(([funcao, pessoas]) => ({
      funcao,
      pessoas: [...pessoas].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
    }))
    .sort((a, b) => {
      if (a.funcao === SEM_FUNCAO) return 1
      if (b.funcao === SEM_FUNCAO) return -1
      return a.funcao.localeCompare(b.funcao, 'pt-BR')
    })
}

export default function TabelaFuncoes({ escala }: Props): React.JSX.Element {
  const grupos = agrupar(escala.linhas)
  const total = escala.linhas.length
  const [aberto, setAberto] = useState(false)

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-slate-200 px-4 py-2.5">
        <Users size={15} className="text-slate-400" />
        <h3 className="text-sm font-semibold text-slate-700">Funções e equipe da loja</h3>
        <span className="text-xs text-slate-500">
          {grupos.length} função(ões) · {total} colaborador(es)
        </span>
        <span className="ml-auto text-xs text-slate-400">{escala.loja.nome}</span>
        <button
          type="button"
          onClick={() => setAberto((valor) => !valor)}
          title={aberto ? 'Esconder as funções e a equipe' : 'Exibir as funções e a equipe'}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-bold text-slate-600 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
        >
          {aberto ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
          {aberto ? 'Esconder' : 'Exibir'}
        </button>
      </div>

      {!aberto ? null : (
        <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="bg-slate-50">
              <th className={`${TH} min-w-[220px]`}>Colaborador</th>
              <th className={`${TH} min-w-[150px]`}>Turno</th>
              <th className={`${TH} min-w-[170px]`}>Folgas desta semana</th>
              <th className={`${TH} min-w-[190px]`}>Situação</th>
            </tr>
          </thead>
          <tbody>
            {total === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-10 text-center text-slate-500">
                  Nenhum colaborador com horário definido nesta loja.
                </td>
              </tr>
            ) : (
              grupos.map((grupo) => (
                <Fragment key={grupo.funcao}>
                  <LinhaFuncao grupo={grupo} />
                  {grupo.pessoas.map((pessoa) => (
                    <LinhaPessoa key={pessoa.colaboradorId} pessoa={pessoa} />
                  ))}
                </Fragment>
              ))
            )}
          </tbody>
        </table>
        </div>
      )}
    </section>
  )
}

/** Faixa cinza com o nome da função e quantas pessoas estão nela. */
function LinhaFuncao({ grupo }: { grupo: Grupo }): React.JSX.Element {
  return (
    <tr className="border-t border-slate-200 bg-slate-50/80">
      <td colSpan={4} className="px-3 py-1.5">
        <span className="text-xs font-bold uppercase tracking-wide text-slate-600">
          {grupo.funcao}
        </span>
        <span className="ml-2 rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-500">
          {grupo.pessoas.length}
        </span>
      </td>
    </tr>
  )
}

/** Uma pessoa da loja: nome, turno (com horas/dia), folgas da semana e situação. */
function LinhaPessoa({ pessoa }: { pessoa: LinhaEscala }): React.JSX.Element {
  const horas = horasTexto(pessoa.horasDia)
  const turno = [pessoa.codigoTurno, horas].filter(Boolean).join(' · ')

  const extras: { texto: string; classe: string }[] = []
  if (pessoa.volanteGrupo) {
    extras.push({ texto: 'volante regional', classe: 'bg-sky-50 text-sky-700' })
  }
  if (pessoa.ausencia) {
    extras.push({ texto: pessoa.ausencia, classe: 'bg-amber-50 text-amber-700' })
  }

  return (
    <tr className="border-t border-slate-100 hover:bg-slate-50/60">
      <td className="px-3 py-2">
        <div className="flex items-center gap-1.5">
          <UserRound size={13} className="shrink-0 text-slate-300" />
          <span className="font-medium text-slate-800">{pessoa.nome}</span>
        </div>
      </td>
      <td className="px-3 py-2 text-slate-600">{turno || '—'}</td>
      <td className="px-3 py-2 text-slate-600">
        {pessoa.folgas.length ? pessoa.folgas.join(' · ') : '—'}
      </td>
      <td className="px-3 py-2">
        <div className="flex flex-wrap items-center gap-1">
          <span
            title={pessoa.situacao ?? undefined}
            className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${
              CORES[pessoa.situacao ?? ''] ?? 'bg-slate-100 text-slate-500'
            }`}
          >
            {pessoa.situacao ?? 'Sem situação'}
          </span>
          {extras.map((extra) => (
            <span
              key={extra.texto}
              className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${extra.classe}`}
            >
              {extra.texto}
            </span>
          ))}
        </div>
      </td>
    </tr>
  )
}

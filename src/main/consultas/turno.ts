/** Resolve o turno escolhido na tela em horários e cargas para `regras_horario`. */
import { consultar } from '../database'
import type { TurnoColaborador } from '../../preload/tipos'

const HORA = /^\d{2}:\d{2}$/

export interface PeriodoBloco {
  ent1: string | null
  sai1: string | null
  ent2: string | null
  sai2: string | null
}

export interface TurnoResolvido {
  codigoBlocos: string | null
  segEnt1: string | null
  segSai1: string | null
  segEnt2: string | null
  segSai2: string | null
  sabado: PeriodoBloco | null
  domingo: PeriodoBloco | null
  horasDia: number
  horasSemana: number
}

/** Valida e normaliza um horário "HH:MM" (null quando inválido). */
export function hora(valor: string | null | undefined): string | null {
  if (!valor) return null
  const texto = valor.trim()
  return HORA.test(texto) ? texto : null
}

export function minutos(valor: string | null): number {
  if (!valor) return 0
  const [h, m] = valor.split(':').map(Number)
  return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : 0
}

export function horasDoPeriodo(entrada: string | null, saida: string | null): number {
  if (!entrada || !saida) return 0
  const inicio = minutos(entrada)
  let fim = minutos(saida)
  if (fim <= inicio) fim += 1440
  return (fim - inicio) / 60
}

function obterBloco(codigo: string | null): PeriodoBloco | null {
  if (!codigo) return null
  const linhas = consultar<PeriodoBloco>(
    'SELECT ent1, sai1, ent2, sai2 FROM blocos_horario WHERE codigo = ?',
    [codigo]
  )
  return linhas[0] ?? null
}

function horasBloco(bloco: PeriodoBloco | null): number {
  if (!bloco) return 0
  return horasDoPeriodo(bloco.ent1, bloco.sai1) + horasDoPeriodo(bloco.ent2, bloco.sai2)
}

/**
 * Aplica o turno na forma usada por `regras_horario`. Lança erro quando não há
 * turno principal nem horário personalizado — quem permite "sem turno" (cadastro)
 * só chama esta função depois de checar.
 */
export function resolverTurno(turno: TurnoColaborador): TurnoResolvido {
  const base = turno.personalizado ?? obterBloco(turno.principal)
  const sabado = obterBloco(turno.sabado)
  const domingo = obterBloco(turno.domingo)

  const codigos = [
    turno.personalizado ? 'PERSONALIZADO' : turno.principal,
    turno.sabado,
    turno.domingo
  ].filter((codigo): codigo is string => !!codigo)

  const segEnt1 = turno.personalizado ? hora(turno.personalizado.ent1) : (base?.ent1 ?? null)
  const segSai1 = turno.personalizado ? hora(turno.personalizado.sai1) : (base?.sai1 ?? null)
  const segEnt2 = turno.personalizado ? hora(turno.personalizado.ent2) : (base?.ent2 ?? null)
  const segSai2 = turno.personalizado ? hora(turno.personalizado.sai2) : (base?.sai2 ?? null)

  if (!segEnt1 || !segSai1) {
    throw new Error('Informe o turno principal ou o horário personalizado (entrada e saída).')
  }

  const horasDia = horasDoPeriodo(segEnt1, segSai1) + horasDoPeriodo(segEnt2, segSai2)

  return {
    codigoBlocos: codigos.length ? codigos.join(',') : null,
    segEnt1,
    segSai1,
    segEnt2,
    segSai2,
    sabado,
    domingo,
    horasDia,
    horasSemana: horasDia * 5 + horasBloco(sabado)
  }
}

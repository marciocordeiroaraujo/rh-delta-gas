/** Fase 8B — monta as colunas de turnos da loja a partir do catálogo de blocos. */
import type { BlocoPadrao, LinhaEscala } from '../../../preload/tipos'
import type { TurnoGrade } from './tiposRodizio'

function minutos(valor: string | null | undefined): number {
  if (!valor) return -1
  const [h, m] = valor.split(':').map(Number)
  return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : -1
}

function horasDoBloco(bloco: BlocoPadrao | undefined): number {
  if (!bloco) return 0
  const periodos = [
    [bloco.ent1, bloco.sai1],
    [bloco.ent2, bloco.sai2]
  ]
  return periodos.reduce((soma, [entrada, saida]) => {
    const inicio = minutos(entrada)
    let fim = minutos(saida)
    if (inicio < 0 || fim < 0) return soma
    if (fim <= inicio) fim += 1440
    return soma + (fim - inicio) / 60
  }, 0)
}

const ehBlocoSemana = (codigo: string): boolean => /^P0\d$/.test(codigo)

/** Abertura = bloco semanal que entra mais cedo; fechamento = o que sai mais tarde. */
export function montarTurnos(blocos: BlocoPadrao[]): TurnoGrade[] {
  const semanais = blocos.filter((bloco) => ehBlocoSemana(bloco.codigo))
  const abertura = [...semanais].sort((a, b) => minutos(a.ent1) - minutos(b.ent1))[0]
  const fechamento = [...semanais]
    .filter((bloco) => bloco.codigo !== abertura?.codigo)
    .sort((a, b) => minutos(b.sai2 ?? b.sai1) - minutos(a.sai2 ?? a.sai1))[0]
  const seis = blocos.find((bloco) => bloco.codigo === 'J6M' || bloco.codigo === 'J6T')
  const noturno = blocos.find((bloco) => bloco.codigo === 'N1')

  const turnos: TurnoGrade[] = [
    {
      chave: 'abertura',
      rotulo: 'Abertura / Turno A',
      descricao: 'Começa mais cedo e garante a abertura da loja',
      codigo: abertura?.codigo ?? null,
      horasDia: horasDoBloco(abertura)
    },
    {
      chave: 'fechamento',
      rotulo: 'Fechamento / Turno B',
      descricao: 'Sai mais tarde e cobre o fim do expediente',
      codigo: fechamento?.codigo ?? null,
      horasDia: horasDoBloco(fechamento)
    },
    {
      chave: 'jornada6',
      rotulo: 'Jornada 6h',
      descricao: 'Turno corrido de 6h (telefonista/call center)',
      codigo: seis?.codigo ?? null,
      horasDia: horasDoBloco(seis)
    },
    {
      chave: 'noturno',
      rotulo: 'Noturno 12x36',
      descricao: 'Plantão de 12h com 36h de descanso (Par/Ímpar)',
      codigo: noturno?.codigo ?? null,
      horasDia: 12
    },
    {
      chave: 'sem',
      rotulo: 'Sem horário',
      descricao: 'Pessoa sem turno definido (aparece em amarelo na grade)',
      codigo: null,
      horasDia: 0
    }
  ]

  return turnos.filter((turno) => turno.chave === 'sem' || turno.codigo)
}

export interface GrupoTurno {
  turno: TurnoGrade
  linhas: LinhaEscala[]
}

/** Distribui os colaboradores da loja entre as caixas de turno. */
export function agruparPorTurno(linhas: LinhaEscala[], turnos: TurnoGrade[]): GrupoTurno[] {
  const grupos: GrupoTurno[] = turnos.map((turno) => ({ turno, linhas: [] }))
  const outros: LinhaEscala[] = []
  const indiceSemHorario = turnos.findIndex((turno) => turno.chave === 'sem')

  linhas
    .filter((linha) => !linha.volanteGrupo)
    .forEach((linha) => {
      if (!linha.codigoTurno && indiceSemHorario >= 0) {
        grupos[indiceSemHorario].linhas.push(linha)
        return
      }
      const indice = turnos.findIndex(
        (turno) => turno.codigo !== null && turno.codigo === linha.codigoTurno
      )
      if (indice >= 0) grupos[indice].linhas.push(linha)
      else outros.push(linha)
    })

  if (outros.length) {
    grupos.push({
      turno: {
        chave: 'outros',
        rotulo: 'Outros turnos',
        descricao: 'Turnos que já existem na loja',
        codigo: null,
        horasDia: 0
      },
      linhas: outros
    })
  }

  return grupos
}

/** Horas trabalhadas na semana pela linha da escala (para o cartão do colaborador). */
export function cargaDaSemana(linha: LinhaEscala): number {
  return linha.dias.reduce(
    (soma, dia) =>
      soma +
      dia.periodos.reduce((total, periodo) => {
        const inicio = minutos(periodo.entrada)
        let fim = minutos(periodo.saida)
        if (inicio < 0 || fim < 0) return total
        if (fim <= inicio) fim += 1440
        return total + (fim - inicio) / 60
      }, 0),
    0
  )
}

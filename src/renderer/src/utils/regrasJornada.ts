/** Regras por colaborador: carga horária, DSR, aprendiz/estagiário e interjornada. */
import type { LinhaEscala, ParametrosRh } from '../../../preload/tipos'
import {
  DIAS_SEMANA,
  ehAprendizOuEstagiario,
  formatarMinutos,
  horasTexto,
  limiteDoColaborador,
  regimeDoColaborador,
  type Severidade
} from './tiposAuditoria'
import {
  fimAbsoluto,
  horasDaSemana,
  horasDoDia,
  inicioAbsoluto,
  marcarCelula,
  registrar,
  type Acumulador
} from './auditoriaBase'

export const LIMITE_ESTAGIO_HORAS = 30
export const LIMITE_ESTAGIO_DIA = 6

export function auditarJornadas(
  ativos: LinhaEscala[],
  parametros: ParametrosRh,
  acc: Acumulador
): void {
  for (const linha of ativos) {
    const diasTrabalhados = linha.dias
      .map((dia, indice) => ({ dia, indice }))
      .filter(({ dia }) => dia.status === 'trabalho' || dia.status === 'plantao')

    const horasSemana = horasDaSemana(linha)
    const aprendiz = ehAprendizOuEstagiario(linha.cargo, linha.codigoTurno)
    const ultimoDia = diasTrabalhados[diasTrabalhados.length - 1]?.indice

    if (aprendiz) {
      const diasLongos = diasTrabalhados.filter(
        ({ dia }) => horasDoDia(linha, dia) > LIMITE_ESTAGIO_DIA + 0.01
      )
      if (horasSemana > LIMITE_ESTAGIO_HORAS + 0.01 || diasLongos.length > 0) {
        registrar(acc, {
          id: `aprendiz-${linha.colaboradorId}`,
          tipo: 'aprendiz',
          severidade: 'critico',
          titulo: `${linha.nome}: hora extra bloqueada`,
          motivo: `Aprendiz/estagiário não pode fazer hora extra (limite de 6h/dia e 30h/semana). A semana está com ${horasTexto(horasSemana)}.`,
          colaboradorId: linha.colaboradorId,
          colaboradorNome: linha.nome
        })
        const alvos = diasLongos.length
          ? diasLongos.map((d) => d.indice)
          : ultimoDia !== undefined
            ? [ultimoDia]
            : []
        alvos.forEach((indice) =>
          marcarCelula(
            acc,
            linha.colaboradorId,
            indice,
            'critico',
            'Aprendiz/estagiário não pode exceder 6h no dia'
          )
        )
      }
      continue
    }

    if (linha.dias.some((d) => d.status === 'plantao')) continue

    // Limite individual (exceção) tem prioridade; jornada de 6h corridas usa 30h (5x2)
    // ou 36h (6x1) — só a exceção individual fica acima disso.
    const limite = limiteDoColaborador(linha, parametros)
    const regime = regimeDoColaborador(linha)
    const limiteDia =
      regime === '6h'
        ? Math.min(LIMITE_ESTAGIO_DIA, parametros.cargaDiariaPadrao)
        : parametros.cargaDiariaPadrao

    if (horasSemana > limite + 0.01) {
      const excesso = horasSemana - limite
      registrar(acc, {
        id: `carga-${linha.colaboradorId}`,
        tipo: 'carga',
        severidade: 'alerta',
        titulo: `${linha.nome}: ${horasTexto(horasSemana)} na semana`,
        motivo: `Limite de ${horasTexto(limite)} excedido em ${horasTexto(excesso)}.`,
        colaboradorId: linha.colaboradorId,
        colaboradorNome: linha.nome
      })
      if (ultimoDia !== undefined) {
        marcarCelula(
          acc,
          linha.colaboradorId,
          ultimoDia,
          'alerta',
          `Carga da semana: ${horasTexto(horasSemana)} (limite ${horasTexto(limite)})`
        )
      }
    }

    diasTrabalhados
      .filter(({ dia }) => horasDoDia(linha, dia) > limiteDia + 0.01)
      .forEach(({ indice, dia }) =>
        marcarCelula(
          acc,
          linha.colaboradorId,
          indice,
          'alerta',
          regime === '6h'
            ? `Jornada de 6h corridas: ${horasTexto(horasDoDia(linha, dia))} no dia (máximo 6h)`
            : `Jornada de ${horasTexto(horasDoDia(linha, dia))} no dia (padrão ${horasTexto(parametros.cargaDiariaPadrao)})`
        )
      )

    // 5x2 exige 2 folgas; jornada de 6h em 6x1 (36h) admite 1 folga semanal.
    const minimoFolgas = regime === '6h' && limite >= 36 ? 1 : 2
    if (diasTrabalhados.length > 7 - minimoFolgas) {
      registrar(acc, {
        id: `folgas-${linha.colaboradorId}`,
        tipo: 'folgas',
        severidade: 'alerta',
        titulo: `${linha.nome}: apenas ${7 - diasTrabalhados.length} folga(s)`,
        motivo:
          minimoFolgas === 1
            ? 'A jornada de 6h corridas em 6x1 (36h) admite 1 folga semanal (DSR).'
            : 'A escala 5x2 exige 2 folgas semanais (DSR).',
        colaboradorId: linha.colaboradorId,
        colaboradorNome: linha.nome
      })
      if (ultimoDia !== undefined) {
        marcarCelula(
          acc,
          linha.colaboradorId,
          ultimoDia,
          'alerta',
          minimoFolgas === 1 ? 'Sem a folga semanal (6x1)' : 'Sem as 2 folgas semanais (5x2)'
        )
      }
    }
  }
}

export function auditarInterjornada(
  ativos: LinhaEscala[],
  parametros: ParametrosRh,
  acc: Acumulador
): void {
  const minimo = parametros.interjornadaHoras * 60

  for (const linha of ativos) {
    for (let dia = 0; dia < 6; dia++) {
      const fim = fimAbsoluto(linha, dia)
      const inicio = inicioAbsoluto(linha, dia + 1)
      if (fim === null || inicio === null) continue

      const descanso = inicio - fim
      if (descanso <= 0 || descanso >= minimo) continue

      const horas = descanso / 60
      const severidade: Severidade = descanso < 8 * 60 ? 'critico' : 'alerta'
      registrar(acc, {
        id: `interjornada-${linha.colaboradorId}-${dia}`,
        tipo: 'interjornada',
        severidade,
        titulo: `${linha.nome}: ${horasTexto(horas)} entre turnos`,
        motivo: `Entre o fim de ${diaAnterior(dia)} (${formatarMinutos(fim % 1440)}) e o início de ${diaSeguinte(dia)} (${formatarMinutos(inicio % 1440)}) há menos de ${parametros.interjornadaHoras}h de descanso (CLT, art. 66).`,
        dia: dia + 1,
        colaboradorId: linha.colaboradorId,
        colaboradorNome: linha.nome
      })
      marcarCelula(
        acc,
        linha.colaboradorId,
        dia + 1,
        severidade,
        `Só ${horasTexto(horas)} de descanso desde o turno anterior (mínimo 11h)`
      )
    }
  }
}

/** Restrições individuais: dias em que o colaborador não pode trabalhar. */
export function auditarDiasBloqueados(ativos: LinhaEscala[], acc: Acumulador): void {
  for (const linha of ativos) {
    if (!linha.diasBloqueados?.length) continue

    linha.dias.forEach((celula, indice) => {
      if (celula.status !== 'trabalho' && celula.status !== 'plantao') return
      const nomeDia = DIAS_SEMANA[indice]
      if (!linha.diasBloqueados.includes(nomeDia)) return

      registrar(acc, {
        id: `bloqueio-${linha.colaboradorId}-${indice}`,
        tipo: 'dia_bloqueado',
        severidade: 'alerta',
        titulo: `${linha.nome}: escalado em dia bloqueado`,
        motivo: `Restrição individual: não pode trabalhar na ${nomeDia}${
          linha.observacaoRegras ? ` (${linha.observacaoRegras})` : ''
        }.`,
        dia: indice,
        colaboradorId: linha.colaboradorId,
        colaboradorNome: linha.nome
      })
      marcarCelula(
        acc,
        linha.colaboradorId,
        indice,
        'alerta',
        `Dia bloqueado pela restrição individual (${nomeDia})`
      )
    })
  }
}

const NOMES = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo']

function diaAnterior(dia: number): string {
  return NOMES[dia] ?? 'dia anterior'
}

function diaSeguinte(dia: number): string {
  return NOMES[dia + 1] ?? 'dia seguinte'
}

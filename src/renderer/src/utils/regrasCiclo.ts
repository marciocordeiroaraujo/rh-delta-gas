/** Regras do ciclo de 6 semanas e de situação cadastral (férias, afastamentos). */
import type { EscalaSemana, LinhaEscala } from '../../../preload/tipos'
import { estaAusente } from './tiposAuditoria'
import { marcarCelula, registrar, type Acumulador } from './auditoriaBase'

/** Mulheres: 1 domingo de folga a cada 2 semanas. Homens: a cada 3 semanas. */
export function auditarDomingos(
  escala: EscalaSemana,
  ativos: LinhaEscala[],
  acc: Acumulador
): void {
  // Só faz sentido em lojas que abrem no domingo.
  if (!escala.abertos[6]) return

  for (const linha of ativos) {
    if (!linha.temCiclo) continue
    const sexo = (linha.sexo ?? '').toUpperCase()
    if (sexo !== 'F' && sexo !== 'M') continue

    const janelas =
      sexo === 'F'
        ? [
            [0, 1],
            [2, 3],
            [4, 5]
          ]
        : [
            [0, 1, 2],
            [3, 4, 5]
          ]

    for (const janela of janelas) {
      if (janela.some((semana) => linha.domingosFolga[semana])) continue
      const periodo =
        janela.length === 2
          ? `semanas ${janela[0] + 1} e ${janela[1] + 1}`
          : `semanas ${janela[0] + 1} a ${janela[janela.length - 1] + 1}`

      registrar(acc, {
        id: `domingo-${linha.colaboradorId}-${janela[0]}`,
        tipo: 'domingo',
        severidade: 'alerta',
        titulo: `${linha.nome}: sem domingo de folga`,
        motivo: `Nas ${periodo} do ciclo não há domingo de folga. ${
          sexo === 'F'
            ? 'Para mulheres a regra é pelo menos 1 domingo a cada 2 semanas.'
            : 'Para homens a regra é pelo menos 1 domingo a cada 3 semanas.'
        }`,
        colaboradorId: linha.colaboradorId,
        colaboradorNome: linha.nome
      })

      if (janela.includes(escala.semana - 1) && linha.dias[6].periodos.length > 0) {
        marcarCelula(
          acc,
          linha.colaboradorId,
          6,
          'alerta',
          'Domingo trabalhado sem folga compensatória no período'
        )
      }
    }
  }
}

export function auditarFerias(escala: EscalaSemana, acc: Acumulador): void {
  for (const linha of escala.linhas) {
    const ausente = estaAusente(linha.situacao, linha.ausencia)
    const diasTrabalhados = linha.dias
      .map((dia, indice) => ({ dia, indice }))
      .filter(({ dia }) => dia.status === 'trabalho' || dia.status === 'plantao')

    if (!ausente || diasTrabalhados.length === 0) continue

    const rotulo =
      linha.ausencia === 'Ferias'
        ? 'de férias'
        : linha.ausencia === 'Afastado'
          ? 'afastado'
          : 'ausente'

    registrar(acc, {
      id: `ferias-${linha.colaboradorId}`,
      tipo: 'ferias',
      severidade: 'critico',
      titulo: `${linha.nome} está ${rotulo} mas aparece escalado`,
      motivo:
        'Quem está de férias ou afastado não pode contar como equipe ativa na cobertura da loja.',
      colaboradorId: linha.colaboradorId,
      colaboradorNome: linha.nome
    })
    diasTrabalhados.forEach(({ indice }) =>
      marcarCelula(
        acc,
        linha.colaboradorId,
        indice,
        'critico',
        `Colaborador ${rotulo}: não pode contar como ativo`
      )
    )
  }

  const urgentes = escala.loja.feriasUrgentes ?? 0
  if (urgentes > 0) {
    registrar(acc, {
      id: 'ferias-urgentes-loja',
      tipo: 'ferias',
      severidade: 'alerta',
      titulo: `${urgentes} férias urgente(s) na loja`,
      motivo:
        'Há férias com prazo vencido ou próximo do limite. Programar reduz o risco de dobra de período aquisitivo.'
    })
  }
}

export function auditarSemHorario(ativos: LinhaEscala[], acc: Acumulador): void {
  for (const linha of ativos) {
    const semTurno = !linha.codigoTurno
    const semHorario = linha.dias.every(
      (dia) => dia.status !== 'trabalho' && dia.status !== 'plantao'
    )
    if (!semTurno && !semHorario) continue

    registrar(acc, {
      id: `sem-horario-${linha.colaboradorId}`,
      tipo: 'sem_horario',
      severidade: 'alerta',
      titulo: `${linha.nome}: sem turno definido`,
      motivo:
        'Não há regra de horário 5x2 para este colaborador, então ele não cobre nenhum dia na grade.',
      colaboradorId: linha.colaboradorId,
      colaboradorNome: linha.nome
    })
  }
}

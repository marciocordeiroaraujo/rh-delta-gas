/** Prioridade 3: alternativas reais de horário de funcionamento da loja. */
import { DIAS_SEMANA, estaAusente, minutos } from './tiposAuditoria'
import type { SinalEmergencia } from './tiposAuditoria'
import type { ContextoSugestao, Sugestao } from './tiposSugestao'

export function sugestaoAjuste(sinal: SinalEmergencia, contexto: ContextoSugestao): Sugestao[] {
  const { escala } = contexto
  const { loja } = escala
  const sabadoTarde =
    Boolean(loja.sabAbre && loja.sabFecha) && minutos(loja.sabFecha ?? '00:00') > 720
  const umFuncionario =
    escala.linhas.filter(
      (linha) => !linha.volanteGrupo && !estaAusente(linha.situacao, linha.ausencia)
    ).length <= 1

  const ajuste = (descricao: string, detalhe: string): Sugestao => ({
    prioridade: 3,
    canal: 'Ajustar horário da loja',
    descricao,
    detalhe
  })

  switch (sinal.tipo) {
    case 'almoco':
      if (!loja.fechaAlmoco) {
        return [
          ajuste(
            'Passar a fechar das 12h às 14h para o almoço.',
            'Quando não há equipe suficiente para o almoço escalonado, fechar no intervalo garante a cobertura mínima.'
          )
        ]
      }
      return []

    case 'cobertura': {
      const dia = sinal.dia
      const nomeDia = dia === undefined ? 'dia da folga' : DIAS_SEMANA[dia]
      // SAB4 só vale quando o furo é no sábado à tarde; nunca em dia útil.
      if (dia === 5 && sabadoTarde) {
        return [
          ajuste(
            'Encerrar o sábado às 12h usando o bloco SAB4.',
            'O plano já prevê a alternativa sem sábado à tarde (semana com sábado = 38h36).'
          )
        ]
      }

      const lista: Sugestao[] = []
      if (dia !== 5 && !loja.fechaAlmoco) {
        lista.push(
          ajuste(
            'Fechar das 12h às 14h e concentrar a equipe no restante do dia.',
            'Reduz a janela descoberta sem precisar de mais gente na loja.'
          )
        )
      }

      if (umFuncionario && dia !== 5) {
        lista.push(
          ajuste(
            'Fechar o sábado inteiro (equipe trabalha Seg–Sex e folga Sáb+Dom).',
            'Para loja de 1 funcionário, concentrar a jornada de segunda a sexta elimina o furo do dia útil sem gerar hora extra.'
          ),
          ajuste(
            `Fechar a loja no dia da folga (${nomeDia}).`,
            'Alternativa ao sábado: manter o sábado como está e fechar a loja no dia em que a pessoa folga.'
          )
        )
      }

      if (!lista.length) {
        lista.push(
          ajuste(
            'Reduzir o horário de funcionamento neste dia.',
            'Alinhar com a gerência antes de publicar a escala.'
          )
        )
      }
      return lista
    }

    case 'carga': {
      const linha = sinal.colaboradorId
        ? escala.linhas.find((l) => l.colaboradorId === sinal.colaboradorId)
        : null
      const trabalhaSabado = Boolean(linha?.dias[5].periodos.length)
      if (sabadoTarde && trabalhaSabado) {
        return [
          ajuste(
            'Encerrar o sábado às 12h usando o bloco SAB4.',
            'Reduz a carga semanal sem mexer na jornada de segunda a sexta.'
          )
        ]
      }
      return [
        ajuste(
          'Redistribuir a semana em 5 dias de 8h24.',
          'Evita hora extra e mantém as 2 folgas semanais.'
        )
      ]
    }

    case 'folgas':
      return [
        ajuste(
          'Devolver a segunda folga semanal e cobrir o dia com outro colega.',
          'A escala 5x2 vale para toda a equipe.'
        )
      ]

    case 'interjornada':
      return [
        ajuste(
          'Antecipar a saída do dia anterior ou atrasar a entrada seguinte.',
          'A CLT exige pelo menos 11h de descanso entre dois turnos.'
        )
      ]

    case 'domingo':
      return [
        ajuste(
          'Incluir o domingo na folga do rodízio de 6 semanas.',
          'Basta inverter a folga com outro colega do mesmo turno.'
        )
      ]

    case 'aprendiz':
      return [
        ajuste(
          'Transferir as horas excedentes para um colega efetivo.',
          'Aprendiz e estagiário não podem fazer hora extra.'
        )
      ]

    case 'ferias':
      return [
        ajuste(
          'Reprogramar a cobertura do período de férias/afastamento.',
          'Férias não podem contar como equipe ativa na escala.'
        )
      ]

    case 'sem_horario':
      return [
        ajuste(
          'Definir um turno padrão para o colaborador (P01 ou P05).',
          'Sem regra de horário a pessoa não cobre nenhum dia da loja.'
        )
      ]

    case 'dia_bloqueado':
      return [
        ajuste(
          'Mover o trabalho para um dia permitido pela restrição.',
          'O colaborador tem um dia bloqueado nas regras individuais (ex.: faculdade).'
        )
      ]

    case 'noite_descoberta':
      return [
        ajuste(
          'Parear um vigia do grupo Par com um do grupo Ímpar.',
          'No 12x36 cada pessoa trabalha uma noite e folga a seguinte; com os dois grupos pareados todas as noites ficam cobertas.'
        )
      ]

    default:
      return []
  }
}

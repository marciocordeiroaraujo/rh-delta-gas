/** Regras que olham a loja como um todo: cobertura do dia e do almoço. */
import type { EscalaSemana, LinhaEscala } from '../../../preload/tipos'
import {
  DIAS_SEMANA,
  formatarMinutos,
  minutos,
  regimeDoColaborador,
  type Severidade
} from './tiposAuditoria'
import {
  horarioDaLoja,
  intervalosDoDia,
  lacunas,
  marcarCelula,
  marcarDia,
  registrar,
  type Acumulador
} from './auditoriaBase'

const TOLERANCIA_MIN = 15

export function auditarCobertura(
  escala: EscalaSemana,
  ativos: LinhaEscala[],
  acc: Acumulador
): void {
  for (let dia = 0; dia < 7; dia++) {
    if (!escala.abertos[dia]) continue
    const horario = horarioDaLoja(escala.loja, dia)
    if (!horario) continue
    const nome = DIAS_SEMANA[dia]
    const janela = `${formatarMinutos(horario.abre)} às ${formatarMinutos(horario.fecha)}`
    const trabalhando = ativos.filter((l) => l.dias[dia].periodos.length > 0)

    if (trabalhando.length === 0) {
      registrar(acc, {
        id: `cobertura-${dia}`,
        tipo: 'cobertura',
        severidade: 'critico',
        titulo: `Ninguém escalado em ${nome}`,
        motivo: `A loja abre das ${janela} e não há colaborador ativo neste dia.`,
        dia
      })
      marcarDia(acc, dia, 'critico', 'Loja aberta sem nenhuma equipe')
      continue
    }

    const intervalos = trabalhando.flatMap((l) => intervalosDoDia(l, dia))
    const buracos = lacunas(horario.abre, horario.fecha, intervalos)
      .filter(([ini, fim]) => !(escala.loja.fechaAlmoco && ini >= 720 && fim <= 840))
      .filter(([ini, fim]) => fim - ini >= TOLERANCIA_MIN)

    // Mínimo de pessoas simultâneas exigido pela loja (regra da unidade).
    const minimo = Math.max(1, escala.loja.minColaboradores ?? 1)
    if (trabalhando.length < minimo) {
      registrar(acc, {
        id: `equipe-${dia}`,
        tipo: 'cobertura',
        severidade: 'alerta',
        titulo: `Equipe abaixo do mínimo em ${nome}`,
        motivo: `A loja exige pelo menos ${minimo} pessoa(s) por dia e a escala tem ${trabalhando.length}.`,
        dia
      })
      marcarDia(acc, dia, 'alerta', `Abaixo do mínimo de ${minimo} pessoa(s)`)
    }

    if (!buracos.length) continue

    const totalMin = buracos.reduce((soma, [ini, fim]) => soma + (fim - ini), 0)
    const severidade: Severidade = totalMin >= 60 ? 'critico' : 'alerta'
    const descricao = buracos
      .map(([ini, fim]) => `${formatarMinutos(ini)}–${formatarMinutos(fim)}`)
      .join(', ')

    registrar(acc, {
      id: `cobertura-${dia}`,
      tipo: 'cobertura',
      severidade,
      titulo: `Loja sem cobertura em ${nome}`,
      motivo: `A loja funciona das ${janela}, mas a escala deixa descoberto: ${descricao}.`,
      dia
    })
    buracos.forEach(([ini, fim]) =>
      marcarDia(
        acc,
        dia,
        severidade,
        `Sem ninguém das ${formatarMinutos(ini)} às ${formatarMinutos(fim)}`
      )
    )
  }
}

export function auditarAlmoco(escala: EscalaSemana, ativos: LinhaEscala[], acc: Acumulador): void {
  if (escala.loja.fechaAlmoco) return

  for (let dia = 0; dia < 7; dia++) {
    if (!escala.abertos[dia]) continue
    const nome = DIAS_SEMANA[dia]
    const trabalhando = ativos.filter((l) => l.dias[dia].periodos.length > 0)
    if (!trabalhando.length) continue

    // Jornada de 6h corridas (telefonista/call center) tem 15 min de intervalo e não
    // entra na regra de almoço de 1h — não gera "loja vazia no almoço".
    if (trabalhando.every((l) => regimeDoColaborador(l) === '6h')) continue

    if (trabalhando.length === 1) {
      registrar(acc, {
        id: `almoco-${dia}`,
        tipo: 'almoco',
        severidade: 'alerta',
        titulo: `Almoço sem cobertura em ${nome}`,
        motivo: 'Só há uma pessoa na loja e ela não tem colega para cobrir o intervalo do almoço.',
        dia
      })
      marcarCelula(
        acc,
        trabalhando[0].colaboradorId,
        dia,
        'alerta',
        'Sem colega para cobrir o almoço'
      )
      continue
    }

    const almocos = trabalhando
      .map((linha) => {
        const periodos = linha.dias[dia].periodos
        if (periodos.length < 2) return null
        return {
          linha,
          inicio: minutos(periodos[0].saida),
          fim: minutos(periodos[1].entrada)
        }
      })
      .filter((a): a is { linha: LinhaEscala; inicio: number; fim: number } => a !== null)

    if (almocos.length < trabalhando.length) continue

    const inicio = Math.max(...almocos.map((a) => a.inicio))
    const fim = Math.min(...almocos.map((a) => a.fim))
    if (fim - inicio < 30) continue

    const severidade: Severidade = fim - inicio >= 60 ? 'critico' : 'alerta'
    registrar(acc, {
      id: `almoco-${dia}`,
      tipo: 'almoco',
      severidade,
      titulo: `Todos almoçam juntos em ${nome}`,
      motivo: `A equipe inteira sai entre ${formatarMinutos(inicio)} e ${formatarMinutos(fim)} e a loja fica vazia.`,
      dia
    })
    almocos.forEach((a) =>
      marcarCelula(
        acc,
        a.linha.colaboradorId,
        dia,
        severidade,
        'Almoço no mesmo horário de todos os colegas'
      )
    )
  }
}

/**
 * 12x36: cada noite precisa de pelo menos um vigia/porteiro escalado no plantão.
 * Só olha lojas que têm equipe 12x36 (N1) cadastrada.
 */
export function auditarNoite(ativos: LinhaEscala[], acc: Acumulador): void {
  const vigias = ativos.filter((linha) => regimeDoColaborador(linha) === '12x36')
  if (!vigias.length) return

  for (let dia = 0; dia < 7; dia++) {
    const nome = DIAS_SEMANA[dia]
    const emServico = vigias.filter(
      (linha) => linha.dias[dia].status === 'trabalho' || linha.dias[dia].status === 'plantao'
    )
    if (emServico.length > 0) continue

    registrar(acc, {
      id: `noite-${dia}`,
      tipo: 'noite_descoberta',
      severidade: 'alerta',
      titulo: `Noite sem vigia/porteiro em ${nome}`,
      motivo:
        'A loja tem equipe de vigia/porteiro 12x36, mas nenhum plantão noturno está escalado nesta noite. ' +
        'Pareie um colaborador do grupo Par com um do grupo Ímpar para cobrir todas as noites.',
      dia
    })
    marcarDia(acc, dia, 'alerta', 'Noite descoberta (vigia/porteiro 12x36)')
  }
}

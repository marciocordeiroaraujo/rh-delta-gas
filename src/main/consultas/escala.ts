/** Monta a grade visual da semana (Seg a Dom) de uma loja. */
import { consultar } from '../database'
import { horarioValido, obterLoja } from './lojas'
import { normalizarGrupoPlantao } from './grupoPlantao'
import { agendaDoGrupo } from './volantes'
import type {
  CelulaDia,
  EscalaSemana,
  LinhaEscala,
  LojaEscala,
  PeriodoDia
} from '../../preload/tipos'

const DIAS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']
const SEMANAS_CICLO = 6

interface RegraBruta {
  colaboradorId: number
  nome: string
  cargo: string | null
  sexo: string | null
  situacao: string | null
  codigo: string | null
  segEnt1: string | null
  segSai1: string | null
  segEnt2: string | null
  segSai2: string | null
  sabEnt1: string | null
  sabSai1: string | null
  sabEnt2: string | null
  sabSai2: string | null
  domEnt: string | null
  domSai: string | null
  horasDiaRegra: number | null
  limiteSemanal: number | null
  diasBloqueados: string | null
  observacaoRegras: string | null
  grupoPlantao: string | null
}

interface FolgaBruta {
  id: number
  semana: number
  folga_1: string | null
  folga_2: string | null
}

interface AusenciaBruta {
  id: number
  tipo: string
}

interface AjusteBruto {
  id: number
  dia: string
  tipo: string
}

export function obterEscala(lojaId: number, semana: number): EscalaSemana {
  const loja = obterLoja(lojaId)
  if (!loja) throw new Error('Loja não encontrada.')

  const regras = consultar<RegraBruta>(
    `SELECT c.id AS colaboradorId, c.nome, c.cargo, c.sexo, c.situacao,
            c.limite_semanal AS limiteSemanal,
            c.dias_bloqueados AS diasBloqueados,
            c.observacao_regras AS observacaoRegras,
            c.grupo_plantao AS grupoPlantao,
            r.codigo_blocos AS codigo,
            r.seg_ent1 AS segEnt1, r.seg_sai1 AS segSai1,
            r.seg_ent2 AS segEnt2, r.seg_sai2 AS segSai2,
            r.sab_ent1 AS sabEnt1, r.sab_sai1 AS sabSai1,
            r.sab_ent2 AS sabEnt2, r.sab_sai2 AS sabSai2,
            r.dom_ent AS domEnt, r.dom_sai AS domSai,
            r.horas_dia AS horasDiaRegra
       FROM colaboradores c
       LEFT JOIN regras_horario r ON r.colaborador_id = c.id
      WHERE c.loja_id = ?
        AND NOT EXISTS (
          SELECT 1 FROM ausencias a
           WHERE a.colaborador_id = c.id AND a.tipo = 'Desligado'
        )
      ORDER BY c.nome`,
    [lojaId]
  )

  // Folgas das 6 semanas do ciclo: id -> [semana1..semana6] -> dias
  const folgasCiclo = new Map<number, string[][]>()
  consultar<FolgaBruta>(
    `SELECT f.colaborador_id AS id, f.semana, f.folga_1, f.folga_2
       FROM folgas_ciclo f
       JOIN colaboradores c ON c.id = f.colaborador_id
      WHERE c.loja_id = ?`,
    [lojaId]
  ).forEach((f) => {
    const semanas =
      folgasCiclo.get(f.id) ?? Array.from({ length: SEMANAS_CICLO }, () => [] as string[])
    const dias = [f.folga_1, f.folga_2].filter((d): d is string => !!d)
    if (f.semana >= 1 && f.semana <= SEMANAS_CICLO) semanas[f.semana - 1] = dias
    folgasCiclo.set(f.id, semanas)
  })

  const ausencias = new Map<number, string>()
  consultar<AusenciaBruta>(
    `SELECT a.colaborador_id AS id, a.tipo
       FROM ausencias a
       JOIN colaboradores c ON c.id = a.colaborador_id
      WHERE c.loja_id = ?`,
    [lojaId]
  ).forEach((a) => ausencias.set(a.id, a.tipo))

  // Ausências pontuais lançadas na própria tela (atestado/falta de um dia).
  const ajustes = new Map<string, string>()
  consultar<AjusteBruto>(
    `SELECT aj.colaborador_id AS id, aj.dia, aj.tipo
       FROM escala_ajustes aj
       JOIN colaboradores c ON c.id = aj.colaborador_id
      WHERE c.loja_id = ? AND aj.semana = ?`,
    [lojaId, semana]
  ).forEach((aj) => ajustes.set(`${aj.id}|${aj.dia}`, aj.tipo))

  const abertos = [
    horarioValido(loja.segFecha),
    horarioValido(loja.segFecha),
    horarioValido(loja.segFecha),
    horarioValido(loja.segFecha),
    horarioValido(loja.segFecha),
    horarioValido(loja.sabAbre) && horarioValido(loja.sabFecha),
    loja.abreDomingo
  ]

  const linhas: LinhaEscala[] = regras.map((r) => {
    const ciclo = folgasCiclo.get(r.colaboradorId)
    const folgaSemana = ciclo?.[semana - 1] ?? []
    const folgaDias = folgaSemana.length ? folgaSemana : ['Sáb', 'Dom']
    const ausencia = ausencias.get(r.colaboradorId) ?? null
    const situacao = r.situacao ?? null
    const pode = diasPdoTurno(r)
    const dias = DIAS.map((dia, indice) =>
      montarCelula(
        r,
        dia,
        indice,
        semana,
        folgaDias,
        ausencia,
        situacao,
        ajustes.get(`${r.colaboradorId}|${dia}`) ?? null
      )
    )
    return {
      colaboradorId: r.colaboradorId,
      nome: r.nome,
      cargo: r.cargo,
      codigoTurno: codigoPrincipal(r.codigo),
      situacao,
      sexo: r.sexo,
      ausencia,
      folgas: folgaDias,
      podeTrabalhar: pode,
      periodosTurno: periodosDosDias(r),
      domingosFolga: Array.from({ length: SEMANAS_CICLO }, (_, i) =>
        (ciclo?.[i] ?? []).includes('Dom')
      ),
      temCiclo: !!ciclo,
      limiteSemanal: r.limiteSemanal,
      horasDia: r.horasDiaRegra,
      diasBloqueados: (r.diasBloqueados ?? '')
        .split(',')
        .map((dia) => dia.trim())
        .filter(Boolean),
      observacaoRegras: r.observacaoRegras,
      grupoPlantao: normalizarGrupoPlantao(r.grupoPlantao),
      dias
    }
  })

  const volanteGrupo = loja.volante ?? null
  const volantesGrupo = agendaDoGrupo(volanteGrupo, semana)

  // Linha discreta do volante regional: cobre integralmente o dia em que foi alocado
  // nesta loja (zera "ninguém escalado" e lacunas do horário de funcionamento).
  if (volanteGrupo) {
    const alocadosNestaLoja = new Set(
      volantesGrupo.filter((ocupacao) => ocupacao.lojaId === lojaId).map((ocupacao) => ocupacao.dia)
    )
    if (alocadosNestaLoja.size > 0) {
      linhas.unshift({
        colaboradorId: -1,
        nome: volanteGrupo,
        cargo: 'Volante regional',
        codigoTurno: 'VOL',
        situacao: 'Ativo',
        sexo: null,
        ausencia: null,
        folgas: [],
        domingosFolga: [],
        temCiclo: false,
        limiteSemanal: null,
        diasBloqueados: [],
        observacaoRegras: null,
        volanteGrupo,
        dias: DIAS.map((_, indice) => {
          if (!alocadosNestaLoja.has(indice)) {
            return {
              status: 'folga' as const,
              codigo: 'VOL',
              horario: null,
              detalhe: '— não alocado',
              periodos: []
            }
          }
          const periodos = periodosDaLoja(loja, indice)
          return {
            status: periodos.length ? ('trabalho' as const) : ('atencao' as const),
            codigo: 'VOL',
            horario: periodos.length
              ? `${periodos[0].entrada}–${periodos[periodos.length - 1].saida}`
              : null,
            detalhe: periodos.length ? 'Cobertura do volante regional' : 'Loja fechada',
            periodos
          }
        })
      })
    }
  }

  const totais = DIAS.map(
    (_, indice) =>
      linhas.filter((l) => {
        const status = l.dias[indice].status
        return status === 'trabalho' || status === 'plantao'
      }).length
  )

  return {
    loja,
    semana,
    linhas,
    totais,
    abertos,
    conflitos: abertos.map((aberto, i) => aberto && totais[i] === 0),
    volanteGrupo,
    volantesGrupo
  }
}

function montarCelula(
  regra: RegraBruta,
  dia: string,
  indice: number,
  semana: number,
  folgaDias: string[],
  ausencia: string | null,
  situacao: string | null,
  ajuste: string | null
): CelulaDia {
  if (ausencia === 'Ferias' || ausencia === 'Afastado') {
    const rotulo = ausencia === 'Ferias' ? 'FÉRIAS' : 'AFASTADO'
    return { status: 'atencao', codigo: null, horario: null, detalhe: rotulo, periodos: [] }
  }

  // Ausência pontual lançada na tela de escala (atestado/falta de um dia).
  if (ajuste === 'ausencia') {
    return { status: 'atencao', codigo: null, horario: null, detalhe: 'AUSENTE', periodos: [] }
  }

  const codigos = (regra.codigo ?? '').split(',').filter(Boolean)
  if (codigos.includes('N1')) {
    // 12x36: trabalha um dia sim/um dia não, contando os 42 dias do ciclo.
    // O grupo (Par/Ímpar) desloca a paridade e faz as semanas alternarem
    // (Semana 1 Seg/Qua/Sex/Dom, Semana 2 Ter/Qui/Sáb etc.).
    const grupo = normalizarGrupoPlantao(regra.grupoPlantao) ?? 'Par'
    const diaGlobal = (semana - 1) * 7 + indice
    const trabalha = grupo === 'Ímpar' ? diaGlobal % 2 === 1 : diaGlobal % 2 === 0

    return trabalha
      ? {
          status: 'plantao',
          codigo: 'N1',
          horario: '19:00–07:00',
          detalhe: `Plantão 12x36 · ${grupo}`,
          periodos: [{ entrada: '19:00', saida: '07:00' }]
        }
      : {
          status: 'folga',
          codigo: 'N1',
          horario: null,
          detalhe: `FOLGA (36h) · ${grupo}`,
          periodos: []
        }
  }

  if (folgaDias.includes(dia)) {
    return { status: 'folga', codigo: null, horario: null, detalhe: 'FOLGA', periodos: [] }
  }

  const periodos =
    dia === 'Sáb'
      ? juntar(regra.sabEnt1, regra.sabSai1, regra.sabEnt2, regra.sabSai2)
      : dia === 'Dom'
        ? juntar(regra.domEnt, regra.domSai, null, null)
        : juntar(regra.segEnt1, regra.segSai1, regra.segEnt2, regra.segSai2)

  const codigo =
    dia === 'Sáb'
      ? (codigos.find((c) => c.startsWith('SAB')) ?? codigoPrincipal(regra.codigo))
      : dia === 'Dom'
        ? (codigos.find((c) => c.startsWith('DOM')) ?? codigoPrincipal(regra.codigo))
        : codigoPrincipal(regra.codigo)

  if (periodos.length === 0) {
    return {
      status: 'atencao',
      codigo,
      horario: null,
      detalhe: situacao && /f[ée]rias/i.test(situacao) ? 'FÉRIAS' : 'SEM HORÁRIO',
      periodos: []
    }
  }

  return {
    status: 'trabalho',
    codigo,
    horario: `${periodos[0].entrada}–${periodos[periodos.length - 1].saida}`,
    detalhe: null,
    periodos
  }
}

/** Fase 13 — períodos do turno por tipo de dia (para o gerador automático). */
function periodosDosDias(regra: RegraBruta): {
  semana: PeriodoDia[]
  sabado: PeriodoDia[]
  domingo: PeriodoDia[]
} {
  const codigos = (regra.codigo ?? '').split(',').filter(Boolean)
  if (codigos.includes('N1')) {
    return { semana: [{ entrada: '19:00', saida: '07:00' }], sabado: [], domingo: [] }
  }
  return {
    semana: juntar(regra.segEnt1, regra.segSai1, regra.segEnt2, regra.segSai2),
    sabado: juntar(regra.sabEnt1, regra.sabSai1, regra.sabEnt2, regra.sabSai2),
    domingo: juntar(regra.domEnt, regra.domSai, null, null)
  }
}

/**
 * Fase 13 — em que dias o turno da pessoa funciona, independente das folgas:
 * Seg a Sex pelo horário da semana, Sábado pelo bloco de sábado e Domingo pelo
 * bloco de domingo. O 12x36 (N1) entra como disponível em todos os dias porque o
 * plantão Par/Ímpar é quem define quem trabalha.
 */
function diasPdoTurno(regra: RegraBruta): boolean[] {
  const codigos = (regra.codigo ?? '').split(',').filter(Boolean)
  if (codigos.includes('N1')) return Array.from({ length: 7 }, () => true)

  const semana = juntar(regra.segEnt1, regra.segSai1, regra.segEnt2, regra.segSai2).length > 0
  const sabado = juntar(regra.sabEnt1, regra.sabSai1, regra.sabEnt2, regra.sabSai2).length > 0
  const domingo = juntar(regra.domEnt, regra.domSai, null, null).length > 0
  return [semana, semana, semana, semana, semana, sabado, domingo]
}

/** Períodos válidos do dia (ignora pares incompletos). */
function juntar(
  ent1: string | null,
  sai1: string | null,
  ent2: string | null,
  sai2: string | null
): PeriodoDia[] {
  const periodos: PeriodoDia[] = []
  if (ent1 && sai1) periodos.push({ entrada: ent1, saida: sai1 })
  if (ent2 && sai2) periodos.push({ entrada: ent2, saida: sai2 })
  if (!periodos.length && ent1 && sai2) periodos.push({ entrada: ent1, saida: sai2 })
  return periodos
}

function codigoPrincipal(codigo: string | null): string | null {
  const codigos = (codigo ?? '').split(',').filter(Boolean)
  const principal = codigos.find((c) => !c.startsWith('SAB') && !c.startsWith('DOM'))
  return principal ?? codigos[0] ?? null
}

/** Períodos de funcionamento da loja no dia (com o almoço fechado, quando for o caso). */
function periodosDaLoja(loja: LojaEscala, dia: number): PeriodoDia[] {
  const abre = dia === 6 ? loja.domAbre : dia === 5 ? loja.sabAbre : loja.segAbre
  const fecha = dia === 6 ? loja.domFecha : dia === 5 ? loja.sabFecha : loja.segFecha
  if (!horarioValido(abre) || !horarioValido(fecha)) return []
  if (loja.fechaAlmoco && dia < 5) {
    return [
      { entrada: abre ?? '00:00', saida: '12:00' },
      { entrada: '14:00', saida: fecha ?? '00:00' }
    ]
  }
  return [{ entrada: abre ?? '00:00', saida: fecha ?? '00:00' }]
}

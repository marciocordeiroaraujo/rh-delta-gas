/** Fase 8A — cadastro de colaborador: registro, regra de horário e ciclo de folgas. */
import { consultar, executar, salvar } from '../database'
import type { NovoColaborador, ResultadoCadastro } from '../../preload/tipos'
import { normalizarGrupoPlantao } from './grupoPlantao'
import { grupoDeSituacao } from './situacao'
import { resolverTurno } from './turno'

const SEMANAS = 6

/** Semanas do ciclo (1–6) com folga no domingo, seguindo a regra por sexo. */
function semanasComDomingo(sexo: 'M' | 'F' | null, semente: number): Set<number> {
  if (sexo === 'F') return new Set([1, 3, 5])
  if (sexo === 'M') return new Set([2, 5])
  const inicio = (semente % 3) + 1
  return new Set([inicio, inicio + 3].filter((semana) => semana <= SEMANAS))
}

/**
 * Ciclo inicial de 6 semanas em 5x2: sempre 2 folgas por semana (consecutivas),
 * girando os dias para a pessoa cair em sábados/domingos ao longo do ciclo.
 */
export function gerarCicloFolgas(
  sexo: 'M' | 'F' | null,
  semente: number
): { semana: number; folga1: string; folga2: string }[] {
  const comDomingo = semanasComDomingo(sexo, semente)
  const pares = [
    ['Ter', 'Qua'],
    ['Qua', 'Qui'],
    ['Qui', 'Sex'],
    ['Sex', 'Sáb'],
    ['Seg', 'Ter']
  ]
  return Array.from({ length: SEMANAS }, (_, indice) => {
    const semana = indice + 1
    if (comDomingo.has(semana)) return { semana, folga1: 'Dom', folga2: 'Seg' }
    const par = pares[(semente + indice) % pares.length]
    return { semana, folga1: par[0], folga2: par[1] }
  })
}

function regimeDoTurno(principal: string | null): string {
  if (principal === 'N1') return '12x36'
  if (principal === 'J6M' || principal === 'J6T') return '6h corridas'
  if (principal?.startsWith('E')) return 'Aprendiz / estagiário'
  return '5x2 (42h)'
}

export function criarColaborador(dados: NovoColaborador): ResultadoCadastro {
  const nome = (dados.nome ?? '').trim()
  if (nome.length < 2) throw new Error('Informe o nome do colaborador.')

  const lojaId = Math.round(Number(dados.lojaId))
  const loja = consultar<{ id: number }>('SELECT id FROM lojas WHERE id = ?', [lojaId])[0]
  if (!loja) throw new Error('Escolha a loja do colaborador.')

  const situacao = (dados.situacao ?? '').trim() || 'Ativo'
  const limite =
    dados.limiteSemanal !== null && Number.isFinite(dados.limiteSemanal) && dados.limiteSemanal > 0
      ? Number(dados.limiteSemanal)
      : null
  const bloqueados = (dados.diasBloqueados ?? []).filter(Boolean).join(',') || null
  const turnoEscolhido = Boolean(dados.turno.principal || dados.turno.personalizado)
  const grupoPlantao =
    turnoEscolhido && dados.turno.principal === 'N1'
      ? normalizarGrupoPlantao(dados.grupoPlantao)
      : null

  let colaboradorId = 0
  let folgasCriadas = 0

  executar('BEGIN')
  try {
    executar(
      `INSERT INTO colaboradores
         (loja_id, nome, cargo, situacao, sexo, limite_semanal, dias_bloqueados,
          observacao_regras, grupo_plantao)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        lojaId,
        nome,
        dados.cargo?.trim() || null,
        situacao,
        dados.sexo,
        limite,
        bloqueados,
        dados.observacao?.trim() || null,
        grupoPlantao
      ]
    )

    colaboradorId = Number(
      consultar<{ id: number }>('SELECT last_insert_rowid() AS id')[0]?.id ?? 0
    )
    if (!colaboradorId) throw new Error('Não foi possível gravar o colaborador.')

    if (turnoEscolhido) {
      const turno = resolverTurno(dados.turno)
      executar(
        `INSERT INTO regras_horario
           (colaborador_id, regime, codigo_blocos, seg_ent1, seg_sai1, seg_ent2, seg_sai2,
            sab_ent1, sab_sai1, sab_ent2, sab_sai2, dom_ent, dom_sai,
            horas_dia, semana_sem_sabado, semana_com_sabado, folgas, observacao)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
                 'cadastro manual (app)')`,
        [
          colaboradorId,
          regimeDoTurno(dados.turno.principal),
          turno.codigoBlocos,
          turno.segEnt1,
          turno.segSai1,
          turno.segEnt2,
          turno.segSai2,
          turno.sabado?.ent1 ?? null,
          turno.sabado?.sai1 ?? null,
          turno.sabado?.ent2 ?? null,
          turno.sabado?.sai2 ?? null,
          turno.domingo?.ent1 ?? null,
          turno.domingo?.sai1 ?? null,
          turno.horasDia,
          turno.horasDia * 5,
          turno.horasSemana,
          'Ciclo gerado no app (2 folgas por semana)'
        ]
      )
    }

    gerarCicloFolgas(dados.sexo, colaboradorId % 5).forEach(({ semana, folga1, folga2 }) => {
      executar(
        `INSERT INTO folgas_ciclo (colaborador_id, semana, folga_1, folga_2, texto_original, regra)
         VALUES (?, ?, ?, ?, ?, 'cadastro manual (app)')`,
        [colaboradorId, semana, folga1, folga2, `${folga1} + ${folga2}`]
      )
      folgasCriadas += 1
    })

    const grupo = grupoDeSituacao(situacao)
    if (grupo) {
      executar(
        `INSERT INTO ausencias (colaborador_id, tipo, descricao, origem)
         VALUES (?, ?, 'Cadastro feito na tela de colaboradores', 'ajuste manual (app)')`,
        [colaboradorId, grupo]
      )
    }

    executar('COMMIT')
  } catch (erro) {
    executar('ROLLBACK')
    throw erro
  }

  salvar()
  return { colaboradorId, nome, regraCriada: turnoEscolhido, folgasCriadas }
}

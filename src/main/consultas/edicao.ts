/** Edições feitas na tela: horário/regras da loja e turno/regras do colaborador. */
import { consultar, executar, salvar } from '../database'
import type { AtualizacaoColaborador, AtualizacaoLoja } from '../../preload/tipos'
import { normalizarGrupoPlantao } from './grupoPlantao'
import { grupoDeSituacao } from './situacao'
import { hora, resolverTurno } from './turno'

/* ---------------------------------- loja ---------------------------------- */

export function atualizarLoja(dados: AtualizacaoLoja): void {
  if (!Number.isFinite(dados.id)) throw new Error('Loja inválida.')

  const segAbre = hora(dados.segAbre)
  const segFecha = hora(dados.segFecha)
  if (!segAbre || !segFecha)
    throw new Error('Informe o horário de Seg–Sex (abertura e fechamento).')

  const sabAbre = hora(dados.sabAbre)
  const sabFecha = hora(dados.sabFecha)
  const domAbre = hora(dados.domAbre)
  const domFecha = hora(dados.domFecha)
  const minimo = Math.max(1, Math.round(Number(dados.minColaboradores) || 1))
  const almoco = dados.fechaAlmoco ? 'Fecha 12:00–14:00' : 'Não fecha (escalonado)'

  executar('BEGIN')
  try {
    executar(
      `UPDATE lojas
          SET seg_abre_prop = ?, seg_fecha_prop = ?,
              sab_abre_prop = ?, sab_fecha_prop = ?,
              dom_abre = ?, dom_fecha = ?,
              almoco_loja = ?, min_colaboradores = ?, observacao_regra = ?
        WHERE id = ?`,
      [
        segAbre,
        segFecha,
        sabAbre,
        sabFecha,
        domAbre ?? 'Fechado',
        domFecha,
        almoco,
        minimo,
        dados.observacao?.trim() || null,
        dados.id
      ]
    )
    executar('COMMIT')
  } catch (erro) {
    executar('ROLLBACK')
    throw erro
  }
  salvar()
}

export function atualizarColaborador(dados: AtualizacaoColaborador): void {
  if (!Number.isFinite(dados.id)) throw new Error('Colaborador inválido.')

  const situacao = dados.situacao.trim() || 'Ativo'
  const turno = resolverTurno(dados.turno)
  const diasBloqueados = (dados.diasBloqueados ?? []).filter((dia) => !!dia).join(',') || null
  const limite =
    dados.limiteSemanal !== null && Number.isFinite(dados.limiteSemanal) && dados.limiteSemanal > 0
      ? Number(dados.limiteSemanal)
      : null

  executar('BEGIN')
  try {
    executar(
      `UPDATE colaboradores
          SET situacao = ?, sexo = ?, limite_semanal = ?, dias_bloqueados = ?,
              observacao_regras = ?, grupo_plantao = ?
        WHERE id = ?`,
      [
        situacao,
        dados.sexo,
        limite,
        diasBloqueados,
        dados.observacao?.trim() || null,
        normalizarGrupoPlantao(dados.grupoPlantao),
        dados.id
      ]
    )

    // Mantém a tabela `ausencias` coerente com a situação escolhida na tela.
    const grupo = grupoDeSituacao(situacao)
    executar('DELETE FROM ausencias WHERE colaborador_id = ?', [dados.id])
    if (grupo) {
      executar(
        `INSERT INTO ausencias (colaborador_id, tipo, descricao, origem)
         VALUES (?, ?, 'Atualizado na tela de colaboradores', 'ajuste manual (app)')`,
        [dados.id, grupo]
      )
    }

    const existe = consultar<{ total: number }>(
      'SELECT COUNT(*) AS total FROM regras_horario WHERE colaborador_id = ?',
      [dados.id]
    )
    const valores = [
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
      turno.horasSemana
    ]

    if (Number(existe[0]?.total ?? 0) > 0) {
      executar(
        `UPDATE regras_horario
            SET codigo_blocos = ?, seg_ent1 = ?, seg_sai1 = ?, seg_ent2 = ?, seg_sai2 = ?,
                sab_ent1 = ?, sab_sai1 = ?, sab_ent2 = ?, sab_sai2 = ?,
                dom_ent = ?, dom_sai = ?,
                horas_dia = ?, semana_sem_sabado = ?, semana_com_sabado = ?,
                observacao = 'ajuste manual (app)'
          WHERE colaborador_id = ?`,
        [...valores, dados.id]
      )
    } else {
      executar(
        `INSERT INTO regras_horario
           (codigo_blocos, seg_ent1, seg_sai1, seg_ent2, seg_sai2,
            sab_ent1, sab_sai1, sab_ent2, sab_sai2, dom_ent, dom_sai,
            horas_dia, semana_sem_sabado, semana_com_sabado, observacao, colaborador_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ajuste manual (app)', ?)`,
        [...valores, dados.id]
      )
    }

    executar('COMMIT')
  } catch (erro) {
    executar('ROLLBACK')
    throw erro
  }
  salvar()
}

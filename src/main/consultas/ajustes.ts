/** Grava na base as alterações confirmadas na tela de escala (transação única). */
import { consultar, executar, salvar } from '../database'
import type {
  AplicacaoAlteracoes,
  AusenciaAjuste,
  FolgaAjuste,
  ResultadoAplicacao
} from '../../preload/tipos'

function gravarFolgas(folga: FolgaAjuste): void {
  const dias = (folga.folgas ?? []).filter((dia) => !!dia).slice(0, 2)
  const texto = dias.length ? dias.join(' + ') : null
  const existentes = consultar<{ total: number }>(
    'SELECT COUNT(*) AS total FROM folgas_ciclo WHERE colaborador_id = ? AND semana = ?',
    [folga.colaboradorId, folga.semana]
  )

  if (Number(existentes[0]?.total ?? 0) > 0) {
    executar(
      `UPDATE folgas_ciclo
          SET folga_1 = ?, folga_2 = ?, texto_original = ?, regra = 'ajuste manual (app)'
        WHERE colaborador_id = ? AND semana = ?`,
      [dias[0] ?? null, dias[1] ?? null, texto, folga.colaboradorId, folga.semana]
    )
    return
  }

  executar(
    `INSERT INTO folgas_ciclo (colaborador_id, semana, folga_1, folga_2, texto_original, regra)
     VALUES (?, ?, ?, ?, ?, 'ajuste manual (app)')`,
    [folga.colaboradorId, folga.semana, dias[0] ?? null, dias[1] ?? null, texto]
  )
}

function gravarAusencia(ausencia: AusenciaAjuste, criadoEm: string): void {
  executar(
    `DELETE FROM escala_ajustes
      WHERE colaborador_id = ? AND semana = ? AND dia = ? AND tipo = 'ausencia'`,
    [ausencia.colaboradorId, ausencia.semana, ausencia.dia]
  )
  executar(
    `INSERT INTO escala_ajustes (colaborador_id, semana, dia, tipo, motivo, criado_em)
     VALUES (?, ?, ?, 'ausencia', ?, ?)`,
    [ausencia.colaboradorId, ausencia.semana, ausencia.dia, ausencia.motivo, criadoEm]
  )
}

export function aplicarAlteracoes(alteracoes: AplicacaoAlteracoes): ResultadoAplicacao {
  if (!Number.isFinite(alteracoes.lojaId) || !Number.isFinite(alteracoes.semana)) {
    throw new Error('Alteração inválida: loja ou semana não informada.')
  }

  const aplicadoEm = new Date().toISOString()
  let folgasAtualizadas = 0
  let ausenciasCriadas = 0

  executar('BEGIN')
  try {
    for (const folga of alteracoes.folgas ?? []) {
      gravarFolgas(folga)
      folgasAtualizadas++
    }
    for (const ausencia of alteracoes.ausencias ?? []) {
      gravarAusencia(ausencia, aplicadoEm)
      ausenciasCriadas++
    }
    executar('COMMIT')
  } catch (erro) {
    executar('ROLLBACK')
    throw erro
  }

  salvar()
  return { ok: true, folgasAtualizadas, ausenciasCriadas, aplicadoEm }
}

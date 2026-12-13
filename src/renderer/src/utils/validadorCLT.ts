/**
 * Motor de auditoria da escala (regras CLT + premissas da Delta Gás).
 * Função pura: recebe a escala da semana e devolve sinais e marcações de conflito.
 *
 * Regras divididas em:
 *  - regrasLoja.ts      → cobertura da loja e do almoço
 *  - regrasJornada.ts   → 42h, DSR, aprendiz/estagiário e interjornada de 11h
 *  - regrasCiclo.ts     → domingos por sexo, férias/afastamentos e turno ausente
 */
import type { EscalaSemana, ParametrosRh } from '../../../preload/tipos'
import { estaAusente, type ResultadoAuditoria } from './tiposAuditoria'
import type { Acumulador } from './auditoriaBase'
import { auditarAlmoco, auditarCobertura, auditarNoite } from './regrasLoja'
import { auditarDiasBloqueados, auditarInterjornada, auditarJornadas } from './regrasJornada'
import { auditarDomingos, auditarFerias, auditarSemHorario } from './regrasCiclo'

export function auditarEscala(escala: EscalaSemana, parametros: ParametrosRh): ResultadoAuditoria {
  const acc: Acumulador = { sinais: [], celulas: {}, dias: {} }
  const ativos = escala.linhas.filter((l) => !estaAusente(l.situacao, l.ausencia))
  // Regras individuais (42h, 2 folgas, DSR…) não valem para o volante regional.
  const pessoas = ativos.filter((linha) => !linha.volanteGrupo)

  auditarCobertura(escala, ativos, acc)
  auditarAlmoco(escala, ativos, acc)
  auditarNoite(ativos, acc)
  auditarJornadas(pessoas, parametros, acc)
  auditarInterjornada(pessoas, parametros, acc)
  auditarDiasBloqueados(pessoas, acc)
  auditarDomingos(escala, pessoas, acc)
  auditarFerias(escala, acc)
  auditarSemHorario(pessoas, acc)

  const sinais = [...acc.sinais].sort((a, b) =>
    a.severidade === b.severidade ? 0 : a.severidade === 'critico' ? -1 : 1
  )

  return {
    sinais,
    celulas: acc.celulas,
    dias: acc.dias,
    criticos: sinais.filter((s) => s.severidade === 'critico').length,
    alertas: sinais.filter((s) => s.severidade === 'alerta').length
  }
}

export type {
  ConflitoCelula,
  ResultadoAuditoria,
  Severidade,
  SinalEmergencia,
  TipoSinal
} from './tiposAuditoria'

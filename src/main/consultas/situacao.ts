/** Traduz a situação da folha no tipo usado pela tabela `ausencias`. */
export type TipoAusencia = 'Ferias' | 'Afastado' | 'Desligado'

export function grupoDeSituacao(situacao: string): TipoAusencia | null {
  if (/^f[ée]rias/i.test(situacao)) return 'Ferias'
  if (/^(afastado|licen[çc]a)/i.test(situacao)) return 'Afastado'
  if (/^desligado/i.test(situacao)) return 'Desligado'
  return null
}

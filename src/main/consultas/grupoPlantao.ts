/** Normalização do grupo de plantão 12x36 (Par/Ímpar) usado nas regras. */
export type GrupoPlantao = 'Par' | 'Ímpar'

export function normalizarGrupoPlantao(valor: string | null | undefined): GrupoPlantao | null {
  const texto = (valor ?? '').trim().toLowerCase()
  if (texto.startsWith('par')) return 'Par'
  if (texto.startsWith('ímpar') || texto.startsWith('impar')) return 'Ímpar'
  return null
}

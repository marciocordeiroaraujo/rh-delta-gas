/** Contador de emergências por loja (cache por semana no módulo de contagem). */
import { useEffect, useState } from 'react'
import type { LojaLista } from '../../../../preload/tipos'
import { contarEmergencias, type ContagemEmergencia } from '../../utils/contagemEmergencias'

export function useContagensEmergencia(
  lojas: LojaLista[],
  semana: number,
  recarregar: number
): Record<number, ContagemEmergencia> {
  const [contagens, setContagens] = useState<Record<number, ContagemEmergencia>>({})

  useEffect(() => {
    if (!lojas.length) return
    let ativo = true
    contarEmergencias(
      lojas.map((loja) => loja.id),
      semana
    )
      .then((resultado) => {
        if (ativo) setContagens(resultado)
      })
      .catch(() => {
        if (ativo) setContagens({})
      })
    return () => {
      ativo = false
    }
  }, [lojas, semana, recarregar])

  return contagens
}

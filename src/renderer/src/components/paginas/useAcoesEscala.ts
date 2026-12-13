/** Ações da Escala Visual que falam com o processo principal (recarregar e PDF). */
import { useState } from 'react'
import type { EscalaSemana, ModoExportacaoPdf } from '../../../../preload/tipos'

interface Params {
  lojaId: number | null
  semana: number
  setEscala: (escala: EscalaSemana) => void
  setErro: (mensagem: string | null) => void
  setAviso: (mensagem: string) => void
}

export interface AcoesEscala {
  recarregarEscala: () => Promise<EscalaSemana | null>
  exportarPdf: (modo: ModoExportacaoPdf, lojaId: number) => Promise<void>
  exportando: boolean
}

export function useAcoesEscala({
  lojaId,
  semana,
  setEscala,
  setErro,
  setAviso
}: Params): AcoesEscala {
  const [exportando, setExportando] = useState(false)

  /** Recarrega a loja/semana e devolve a escala nova (usado no arrastar e soltar). */
  const recarregarEscala = async (): Promise<EscalaSemana | null> => {
    if (lojaId === null) return null
    try {
      const dados = await window.api.escala(lojaId, semana)
      setEscala(dados)
      setErro(null)
      return dados
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e))
      return null
    }
  }

  /** Gera o PDF (semana atual ou ciclo completo) no processo principal. */
  const exportarPdf = async (modo: ModoExportacaoPdf, loja: number): Promise<void> => {
    setExportando(true)
    setErro(null)
    try {
      const resultado = await window.api.exportarEscalaPdf({ lojaId: loja, semana, modo })
      if (!resultado.cancelado && resultado.arquivo) {
        setAviso(`PDF salvo em: ${resultado.arquivo} (${resultado.paginas} página(s)).`)
      }
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e))
    } finally {
      setExportando(false)
    }
  }

  return { recarregarEscala, exportarPdf, exportando }
}

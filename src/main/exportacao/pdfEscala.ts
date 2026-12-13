/**
 * Fase 8C — exporta a escala da loja em PDF (A4 paisagem) para imprimir na parede.
 * Usa apenas recursos nativos do Electron: BrowserWindow oculta + printToPDF + save dialog.
 */
import { app, BrowserWindow, dialog, shell } from 'electron'
import { writeFile } from 'fs/promises'
import { join } from 'path'
import type { EscalaSemana, ExportarEscalaPdf, ResultadoExportacaoPdf } from '../../preload/tipos'
import { obterEscala } from '../consultas'
import { montarHtmlEscalas } from './htmlEscala'

const SEMANAS_DO_CICLO = [1, 2, 3, 4, 5, 6]

/** Nome de arquivo seguro: sem acentos e sem caracteres inválidos no Windows. */
function nomeArquivo(escala: EscalaSemana, modo: 'semana' | 'ciclo'): string {
  const loja = escala.loja.nome
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
  const sufixo = modo === 'ciclo' ? 'Ciclo_6_Semanas' : `Semana${escala.semana}`
  return `Escala_${loja}_${sufixo}.pdf`
}

/** Renderiza o HTML numa janela oculta e devolve o PDF em memória. */
async function gerarPdf(html: string): Promise<Buffer> {
  const janela = new BrowserWindow({
    show: false,
    width: 1123,
    height: 794,
    webPreferences: { sandbox: false }
  })

  try {
    // Zoom fixo: a janela oculta pode herdar escala do sistema e paginar errado.
    janela.webContents.setZoomFactor(1)
    await janela.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`)

    // Espera as fontes e o layout assentarem antes de imprimir.
    await janela.webContents
      .executeJavaScript('document.fonts.ready.then(() => document.body.scrollHeight)')
      .catch(() => null)
    await new Promise((resolve) => setTimeout(resolve, 150))

    return await janela.webContents.printToPDF({
      // A4 paisagem definido aqui (e não no CSS): evita páginas em branco.
      landscape: true,
      pageSize: 'A4',
      printBackground: true,
      preferCSSPageSize: false,
      margins: { top: 0, bottom: 0, left: 0, right: 0 }
    })
  } finally {
    if (!janela.isDestroyed()) janela.destroy()
  }
}

export async function exportarEscalaPdf(
  dados: ExportarEscalaPdf,
  janela: BrowserWindow | null
): Promise<ResultadoExportacaoPdf> {
  const lojaId = Math.round(Number(dados?.lojaId))
  if (!Number.isFinite(lojaId) || lojaId <= 0) throw new Error('Loja inválida para exportação.')

  const semanaPedida = Math.round(Number(dados?.semana) || 1)
  const semana = Math.min(6, Math.max(1, semanaPedida))
  const modo = dados?.modo === 'ciclo' ? 'ciclo' : 'semana'

  // `obterEscala` lança erro amigável quando a loja não existe.
  const escalas = (modo === 'ciclo' ? SEMANAS_DO_CICLO : [semana]).map((numero) =>
    obterEscala(lojaId, numero)
  )

  const html = montarHtmlEscalas(escalas)
  const pdf = await gerarPdf(html)

  // Atalho para validação automatizada: grava direto no caminho, sem diálogos.
  const destinoTeste = process.env.RH_PDF_DESTINO?.trim()
  if (destinoTeste) {
    await writeFile(destinoTeste, pdf)
    return { cancelado: false, arquivo: destinoTeste, paginas: escalas.length }
  }

  const sugestao = join(app.getPath('documents'), nomeArquivo(escalas[0], modo))
  const opcoes = {
    title: 'Salvar Escala em PDF',
    defaultPath: sugestao,
    filters: [{ name: 'PDF', extensions: ['pdf'] }]
  }
  const escolha = janela
    ? await dialog.showSaveDialog(janela, opcoes)
    : await dialog.showSaveDialog(opcoes)

  if (escolha.canceled || !escolha.filePath) {
    return { cancelado: true, arquivo: null, paginas: escalas.length }
  }

  await writeFile(escolha.filePath, pdf)

  const opcoesAviso = {
    type: 'info' as const,
    title: 'Escala salva',
    message: 'PDF da escala gerado com sucesso.',
    detail: `${escalas.length} página(s) · ${escolha.filePath}`,
    buttons: ['Abrir PDF', 'Fechar'],
    defaultId: 0,
    cancelId: 1,
    noLink: true
  }
  const aviso = janela
    ? await dialog.showMessageBox(janela, opcoesAviso)
    : await dialog.showMessageBox(opcoesAviso)

  if (aviso.response === 0) {
    const erro = await shell.openPath(escolha.filePath)
    if (erro) throw new Error(`O PDF foi salvo, mas não foi possível abrir: ${erro}`)
  }

  return { cancelado: false, arquivo: escolha.filePath, paginas: escalas.length }
}

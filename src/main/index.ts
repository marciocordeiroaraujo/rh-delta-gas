import { app, shell, BrowserWindow } from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'
import { fecharBanco } from './database'
import { estado, registrarIpc } from './ipc'
import { inicializarAplicacao } from './servicos'
import { agendarVerificacoes } from './atualizacao'

function createWindow(): void {
  const mainWindow = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 1024,
    minHeight: 700,
    show: false,
    autoHideMenuBar: true,
    title: 'RH Delta Gás — Escala 5x2',
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(async () => {
  electronApp.setAppUserModelId('br.com.deltagas.rh')

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  // Banco local + importação automática da planilha na primeira abertura
  try {
    estado.resultadoInicial = await inicializarAplicacao()
    if (estado.resultadoInicial) {
      const r = estado.resultadoInicial
      console.log(
        `[importacao] ${r.lojas} lojas, ${r.colaboradores} colaboradores, ` +
          `${r.regras} regras de horário, ${r.folgas} folgas, ${r.ferias} férias.`
      )
      if (r.avisos.length) {
        console.log(`[importacao] avisos (${r.avisos.length}):`)
        r.avisos.slice(0, 10).forEach((a) => console.log(`  - ${a}`))
      }
    } else {
      console.log('[importacao] banco já possuía dados — importação não necessária.')
    }
  } catch (erro) {
    estado.erroInicial = erro instanceof Error ? erro.message : String(erro)
    console.error('[importacao] falhou:', estado.erroInicial)
  }

  registrarIpc()
  createWindow()
  agendarVerificacoes()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('before-quit', () => {
  fecharBanco()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

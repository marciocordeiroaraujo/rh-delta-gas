/**
 * Canais IPC entre o processo principal e a interface.
 */
import { BrowserWindow, ipcMain } from 'electron'
import type {
  AplicacaoAlteracoes,
  AlocarVolante,
  AssinarAssinatura,
  AtualizacaoColaborador,
  AtualizacaoLoja,
  ConcederDiasAdmin,
  ConfiguracaoSupabase,
  CredenciaisLogin,
  DadosCadastro,
  DefinirStatusAdmin,
  ExportarEscalaPdf,
  FiltroAusencias,
  FiltroColaboradores,
  FiltroFerias,
  FiltroLojas,
  NovoColaborador,
  RemoverColaborador,
  ResetarSenhaAdmin,
  ResultadoImportacao,
  SalvarCicloLoja
} from '../preload/tipos'
import {
  alocarVolante,
  aplicarAlteracoes,
  atualizarColaborador,
  atualizarLoja,
  criarColaborador,
  definirInicioCiclo,
  listarAusencias,
  listarBlocos,
  listarColaboradores,
  listarFerias,
  listarLojas,
  listarRegionais,
  listarVolantes,
  obterEscala,
  obterInicioCiclo,
  obterParametros,
  obterRegrasColaborador,
  removerColaborador,
  removerVolante,
  salvarCicloLoja
} from './consultas'
import { amostra, obterStatus, reimportar } from './servicos'
import { exportarEscalaPdf } from './exportacao/pdfEscala'
import {
  baixarAtualizacao,
  estadoAtualizacao,
  instalarAtualizacao,
  verificarAtualizacao
} from './atualizacao'
import {
  adminConcederDias,
  adminDefinirStatus,
  adminListar,
  adminResetarSenha,
  assinarAssinatura,
  cadastrar as cadastrarConta,
  configAtual,
  configurar,
  entrar as entrarConta,
  estadoAuth,
  revalidar,
  sair
} from './auth/servico'

/** Resultado da importação automática feita na abertura do app. */
export const estado: { resultadoInicial: ResultadoImportacao | null; erroInicial: string | null } =
  {
    resultadoInicial: null,
    erroInicial: null
  }

export function registrarIpc(): void {
  ipcMain.handle('app:status', () => ({
    status: obterStatus(),
    resultadoInicial: estado.resultadoInicial,
    erroInicial: estado.erroInicial
  }))

  ipcMain.handle('app:reimportar', () => {
    const resultado = reimportar()
    estado.resultadoInicial = resultado
    estado.erroInicial = null
    return { status: obterStatus(), resultadoInicial: resultado, erroInicial: null }
  })

  ipcMain.handle('app:amostra', (_evento, tabela: string, limite?: number) =>
    amostra(tabela, limite)
  )

  // ---- Fase 2: consultas de dados ----
  ipcMain.handle('dados:regionais', () => listarRegionais())
  ipcMain.handle('dados:lojas', (_evento, filtro?: FiltroLojas) => listarLojas(filtro ?? {}))
  ipcMain.handle('dados:colaboradores', (_evento, filtro?: FiltroColaboradores) =>
    listarColaboradores(filtro ?? {})
  )
  ipcMain.handle('dados:blocos', () => listarBlocos())
  ipcMain.handle('dados:escala', (_evento, lojaId: number, semana: number) =>
    obterEscala(lojaId, semana)
  )
  ipcMain.handle('dados:ferias', (_evento, filtro?: FiltroFerias) => listarFerias(filtro ?? {}))
  ipcMain.handle('dados:ausencias', (_evento, filtro?: FiltroAusencias) =>
    listarAusencias(filtro ?? {})
  )
  ipcMain.handle('dados:parametros', () => obterParametros())
  ipcMain.handle('escala:aplicarAlteracoes', (_evento, alteracoes: AplicacaoAlteracoes) =>
    aplicarAlteracoes(alteracoes)
  )

  // ---- Fase 5B: edição de lojas e colaboradores ----
  ipcMain.handle('loja:atualizar', (_evento, dados: AtualizacaoLoja) => {
    atualizarLoja(dados)
  })
  ipcMain.handle('colaborador:regras', (_evento, id: number) => obterRegrasColaborador(id))
  ipcMain.handle('colaborador:atualizar', (_evento, dados: AtualizacaoColaborador) => {
    atualizarColaborador(dados)
  })

  // ---- Fase 8A: cadastro e remoção de colaboradores ----
  ipcMain.handle('colaborador:criar', (_evento, dados: NovoColaborador) => criarColaborador(dados))
  ipcMain.handle('colaborador:remover', (_evento, dados: RemoverColaborador) =>
    removerColaborador(dados)
  )

  // ---- Fase 8B: rodízio automático de folgas ----
  ipcMain.handle('escala:salvarCicloLoja', (_evento, dados: SalvarCicloLoja) =>
    salvarCicloLoja(dados)
  )

  // ---- Fase 8C: exportação da escala em PDF ----
  ipcMain.handle('escala:exportarPdf', (evento, dados: ExportarEscalaPdf) =>
    exportarEscalaPdf(dados, BrowserWindow.fromWebContents(evento.sender))
  )

  // ---- Fase 10: atualização pelo GitHub ----
  ipcMain.handle('app:atualizacaoEstado', () => estadoAtualizacao())
  ipcMain.handle('app:atualizacaoVerificar', () => verificarAtualizacao())
  ipcMain.handle('app:atualizacaoBaixar', () => baixarAtualizacao())
  ipcMain.handle('app:atualizacaoInstalar', () => instalarAtualizacao())

  // ---- Fase 12: início do ciclo de folgas (para ver a escala por data) ----
  ipcMain.handle('escala:inicioCiclo', () => obterInicioCiclo())
  ipcMain.handle('escala:definirInicioCiclo', (_evento, data: string | null) =>
    definirInicioCiclo(data)
  )

  // ---- Fase 9A: login e sessão (Supabase) ----
  ipcMain.handle('auth:estado', () => estadoAuth())
  ipcMain.handle('auth:revalidar', () => revalidar())
  ipcMain.handle('auth:entrar', (_evento, credenciais: CredenciaisLogin) =>
    entrarConta(credenciais)
  )
  ipcMain.handle('auth:cadastrar', (_evento, dados: DadosCadastro) => cadastrarConta(dados))
  ipcMain.handle('auth:sair', () => sair())
  ipcMain.handle('auth:configurar', (_evento, config: ConfiguracaoSupabase) => configurar(config))
  ipcMain.handle('auth:configAtual', () => configAtual())

  // ---- Fase 9D: painel do administrador ----
  ipcMain.handle('admin:listar', () => adminListar())
  ipcMain.handle('admin:concederDias', (_evento, dados: ConcederDiasAdmin) =>
    adminConcederDias(dados)
  )
  ipcMain.handle('admin:resetarSenha', (_evento, dados: ResetarSenhaAdmin) =>
    adminResetarSenha(dados)
  )
  ipcMain.handle('admin:definirStatus', (_evento, dados: DefinirStatusAdmin) =>
    adminDefinirStatus(dados)
  )

  // ---- Fase 9C: assinatura pelo Asaas (link abre no navegador) ----
  ipcMain.handle('assinatura:assinar', (_evento, dados: AssinarAssinatura) =>
    assinarAssinatura(dados)
  )

  // ---- Fase 7: agenda dos volantes regionais ----
  ipcMain.handle('volantes:listar', (_evento, semana: number) => listarVolantes(semana))
  ipcMain.handle('volantes:alocar', (_evento, dados: AlocarVolante) => {
    alocarVolante(dados)
  })
  ipcMain.handle('volantes:remover', (_evento, grupo: string, semana: number, dia: string) => {
    removerVolante(grupo, semana, dia)
  })
}

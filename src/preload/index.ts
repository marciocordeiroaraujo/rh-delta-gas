import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'
import type {
  AplicacaoAlteracoes,
  AlocarVolante,
  AtualizacaoColaborador,
  AtualizacaoLoja,
  ConcederDiasAdmin,
  ConfiguracaoSupabase,
  CredenciaisLogin,
  DadosCadastro,
  DefinirStatusAdmin,
  AssinarAssinatura,
  ExportarEscalaPdf,
  FiltroAusencias,
  FiltroColaboradores,
  FiltroFerias,
  FiltroLojas,
  NovoColaborador,
  RemoverColaborador,
  ResetarSenhaAdmin,
  SalvarCicloLoja
} from './tipos'

/** API exposta ao processo de interface (renderer). */
const api = {
  status: () => ipcRenderer.invoke('app:status'),
  reimportar: () => ipcRenderer.invoke('app:reimportar'),
  amostra: (tabela: string, limite?: number) => ipcRenderer.invoke('app:amostra', tabela, limite),

  regionais: () => ipcRenderer.invoke('dados:regionais'),
  lojas: (filtro?: FiltroLojas) => ipcRenderer.invoke('dados:lojas', filtro),
  colaboradores: (filtro?: FiltroColaboradores) =>
    ipcRenderer.invoke('dados:colaboradores', filtro),
  blocos: () => ipcRenderer.invoke('dados:blocos'),
  escala: (lojaId: number, semana: number) => ipcRenderer.invoke('dados:escala', lojaId, semana),
  ferias: (filtro?: FiltroFerias) => ipcRenderer.invoke('dados:ferias', filtro),
  ausencias: (filtro?: FiltroAusencias) => ipcRenderer.invoke('dados:ausencias', filtro),
  parametros: () => ipcRenderer.invoke('dados:parametros'),
  aplicarAlteracoes: (alteracoes: AplicacaoAlteracoes) =>
    ipcRenderer.invoke('escala:aplicarAlteracoes', alteracoes),

  atualizarLoja: (dados: AtualizacaoLoja) => ipcRenderer.invoke('loja:atualizar', dados),
  regrasColaborador: (id: number) => ipcRenderer.invoke('colaborador:regras', id),
  atualizarColaborador: (dados: AtualizacaoColaborador) =>
    ipcRenderer.invoke('colaborador:atualizar', dados),

  volantes: (semana: number) => ipcRenderer.invoke('volantes:listar', semana),
  alocarVolante: (dados: AlocarVolante) => ipcRenderer.invoke('volantes:alocar', dados),
  removerVolante: (grupo: string, semana: number, dia: string) =>
    ipcRenderer.invoke('volantes:remover', grupo, semana, dia),

  criarColaborador: (dados: NovoColaborador) => ipcRenderer.invoke('colaborador:criar', dados),
  removerColaborador: (dados: RemoverColaborador) =>
    ipcRenderer.invoke('colaborador:remover', dados),

  salvarCicloLoja: (dados: SalvarCicloLoja) => ipcRenderer.invoke('escala:salvarCicloLoja', dados),

  exportarEscalaPdf: (dados: ExportarEscalaPdf) => ipcRenderer.invoke('escala:exportarPdf', dados),

  authEstado: () => ipcRenderer.invoke('auth:estado'),
  authRevalidar: () => ipcRenderer.invoke('auth:revalidar'),
  authEntrar: (credenciais: CredenciaisLogin) => ipcRenderer.invoke('auth:entrar', credenciais),
  authCadastrar: (dados: DadosCadastro) => ipcRenderer.invoke('auth:cadastrar', dados),
  authSair: () => ipcRenderer.invoke('auth:sair'),
  authConfigurar: (config: ConfiguracaoSupabase) => ipcRenderer.invoke('auth:configurar', config),
  authConfigAtual: () => ipcRenderer.invoke('auth:configAtual'),

  adminListar: () => ipcRenderer.invoke('admin:listar'),
  adminConcederDias: (dados: ConcederDiasAdmin) => ipcRenderer.invoke('admin:concederDias', dados),
  adminResetarSenha: (dados: ResetarSenhaAdmin) => ipcRenderer.invoke('admin:resetarSenha', dados),
  adminDefinirStatus: (dados: DefinirStatusAdmin) =>
    ipcRenderer.invoke('admin:definirStatus', dados),

  assinarAssinatura: (dados: AssinarAssinatura) => ipcRenderer.invoke('assinatura:assinar', dados),

  atualizacaoEstado: () => ipcRenderer.invoke('app:atualizacaoEstado'),
  atualizacaoVerificar: () => ipcRenderer.invoke('app:atualizacaoVerificar'),
  atualizacaoBaixar: () => ipcRenderer.invoke('app:atualizacaoBaixar'),
  atualizacaoInstalar: () => ipcRenderer.invoke('app:atualizacaoInstalar'),

  inicioCiclo: () => ipcRenderer.invoke('escala:inicioCiclo'),
  definirInicioCiclo: (data: string | null) => ipcRenderer.invoke('escala:definirInicioCiclo', data)
}

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore (definido em index.d.ts)
  window.electron = electronAPI
  // @ts-ignore (definido em index.d.ts)
  window.api = api
}

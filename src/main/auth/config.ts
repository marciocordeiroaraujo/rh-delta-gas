/**
 * Fase 9A — configuração do servidor (Supabase) do app.
 *
 * Ordem de prioridade: variáveis de ambiente (dev/testes) → arquivo
 * `%APPDATA%\rh-delta-gas\servidor.json` (tela “Configurar servidor”) → padrão
 * embutido abaixo (o projeto oficial do RH GÁS).
 *
 * Só a chave **anon** (pública por projeto) fica no aplicativo; a proteção real
 * é o RLS no Supabase. A `service_role` e as chaves do Asaas NUNCA entram aqui —
 * elas vivem apenas nas Edge Functions.
 */
import { app } from 'electron'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { dirname, join } from 'path'
import type { ConfiguracaoSupabase } from '../../preload/tipos'

/** Projeto oficial (chave pública — pode ficar no app). */
const PADRAO: ConfiguracaoSupabase = {
  url: 'https://oeqyqodhgvayjtjcguoh.supabase.co',
  anonKey:
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9lcXlxb2RoZ3ZheWp0amNndW9oIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcxODQ5NDgsImV4cCI6MjExMjc2MDk0OH0.oGpd7TSn32rYCBhpvTiNDfKGdCjz6AAgDG5EgZGTFok',
  adminEmail: 'marcioa4raujo@gmail.com'
}

function caminhoArquivo(): string {
  return join(app.getPath('userData'), 'servidor.json')
}

function limparUrl(url: string): string {
  return url.trim().replace(/\/+$/, '')
}

/** Configuração em uso; `null` somente se nada estiver disponível. */
export function lerConfig(): ConfiguracaoSupabase | null {
  const urlAmbiente = process.env.RH_SUPABASE_URL?.trim()
  const chaveAmbiente = process.env.RH_SUPABASE_ANON?.trim()
  if (urlAmbiente && chaveAmbiente) {
    return {
      url: limparUrl(urlAmbiente),
      anonKey: chaveAmbiente,
      adminEmail: process.env.RH_ADMIN_EMAIL?.trim() || PADRAO.adminEmail
    }
  }

  const arquivo = caminhoArquivo()
  if (existsSync(arquivo)) {
    try {
      const dados = JSON.parse(readFileSync(arquivo, 'utf8')) as ConfiguracaoSupabase
      if (dados?.url && dados?.anonKey) {
        return { ...dados, url: limparUrl(dados.url) }
      }
    } catch {
      /* arquivo inválido: segue para o padrão */
    }
  }

  return PADRAO
}

export function gravarConfig(config: ConfiguracaoSupabase): ConfiguracaoSupabase {
  const url = limparUrl(config.url ?? '')
  const anonKey = (config.anonKey ?? '').trim()
  const adminEmail = (config.adminEmail ?? '').trim() || null
  if (!/^https?:\/\/.+/i.test(url)) {
    throw new Error('Informe a URL do projeto (ex.: https://xxxx.supabase.co).')
  }
  if (anonKey.length < 20) throw new Error('Informe a chave pública (anon) do projeto.')

  const dados: ConfiguracaoSupabase = { url, anonKey, adminEmail }
  const arquivo = caminhoArquivo()
  mkdirSync(dirname(arquivo), { recursive: true })
  writeFileSync(arquivo, JSON.stringify(dados, null, 2), 'utf8')
  return dados
}

/** Caminho do arquivo (mostrado na tela de login para suporte). */
export function caminhoDaConfig(): string {
  return caminhoArquivo()
}

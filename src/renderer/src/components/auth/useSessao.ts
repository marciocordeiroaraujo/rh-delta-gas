/** Fase 9A — estado de login/sessão no renderer (sempre online). */
import { useEffect, useState } from 'react'
import type { ConfiguracaoSupabase, EstadoAuth, ResultadoAuth } from '../../../../preload/tipos'

export interface SessaoApi {
  estado: EstadoAuth | null
  carregando: boolean
  aviso: string | null
  entrar: (email: string, senha: string) => Promise<void>
  cadastrar: (nome: string, email: string, senha: string) => Promise<void>
  sair: () => Promise<void>
  recarregar: () => Promise<void>
  configurar: (config: ConfiguracaoSupabase) => Promise<void>
}

export function useSessao(): SessaoApi {
  const [estado, setEstado] = useState<EstadoAuth | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [aviso, setAviso] = useState<string | null>(null)

  /** Estado base usado quando a falha acontece antes de falar com o servidor. */
  const estadoComErro = (mensagem: string): EstadoAuth => ({
    configurado: true,
    autenticado: false,
    usuario: null,
    expiraEm: null,
    semInternet: false,
    assinatura: null,
    acessoLiberado: false,
    erro: mensagem
  })

  useEffect(() => {
    let ativo = true
    window.api
      .authEstado()
      .then((atual) => {
        if (ativo) setEstado(atual)
      })
      .catch((e) => {
        if (ativo) {
          setEstado(estadoComErro(e instanceof Error ? e.message : String(e)))
        }
      })
      .finally(() => {
        if (ativo) setCarregando(false)
      })
    return () => {
      ativo = false
    }
  }, [])

  // Revalida a licença/sessão de tempos em tempos: se o acesso for encerrado (bloqueio,
  // vencimento ou sessão revogada) o app sai do sistema sem precisar ser fechado.
  // Se a internet oscilar, `auth:revalidar` mantém o usuário logado.
  useEffect(() => {
    if (!estado?.autenticado) return
    const temporizador = setInterval(
      () => {
        window.api
          .authRevalidar()
          .then((atual) => setEstado(atual))
          .catch(() => undefined)
      },
      15 * 60 * 1000
    )
    return () => clearInterval(temporizador)
  }, [estado?.autenticado])

  const aplicar = (resultado: ResultadoAuth): void => {
    setEstado(resultado.estado)
    setAviso(resultado.aviso ?? null)
  }

  const entrar = async (email: string, senha: string): Promise<void> => {
    setCarregando(true)
    setAviso(null)
    try {
      aplicar(await window.api.authEntrar({ email, senha }))
    } catch (e) {
      setEstado(estadoComErro(e instanceof Error ? e.message : String(e)))
    } finally {
      setCarregando(false)
    }
  }

  const cadastrar = async (nome: string, email: string, senha: string): Promise<void> => {
    setCarregando(true)
    setAviso(null)
    try {
      aplicar(await window.api.authCadastrar({ nome, email, senha }))
    } catch (e) {
      setEstado(estadoComErro(e instanceof Error ? e.message : String(e)))
    } finally {
      setCarregando(false)
    }
  }

  const sair = async (): Promise<void> => {
    setCarregando(true)
    setAviso(null)
    try {
      setEstado(await window.api.authSair())
    } finally {
      setCarregando(false)
    }
  }

  const recarregar = async (): Promise<void> => {
    setCarregando(true)
    setAviso(null)
    try {
      setEstado(await window.api.authEstado())
    } finally {
      setCarregando(false)
    }
  }

  const configurar = async (config: ConfiguracaoSupabase): Promise<void> => {
    setCarregando(true)
    setAviso(null)
    try {
      setEstado(await window.api.authConfigurar(config))
    } finally {
      setCarregando(false)
    }
  }

  return { estado, carregando, aviso, entrar, cadastrar, sair, recarregar, configurar }
}

/** Fase 9A — tradução de erros do Supabase/rede para mensagens claras em pt-BR. */

const ERROS: Array<{ chave: RegExp; mensagem: string }> = [
  { chave: /invalid login credentials|invalid_grant/i, mensagem: 'E-mail ou senha inválidos.' },
  {
    chave: /email not confirmed/i,
    mensagem: 'Confirme o e-mail enviado pelo sistema antes de entrar.'
  },
  {
    chave: /user already registered|already been registered/i,
    mensagem: 'Este e-mail já tem conta. Use “Já tenho conta”.'
  },
  {
    chave: /password should be at least|password is too short/i,
    mensagem: 'A senha precisa ter pelo menos 6 caracteres.'
  },
  { chave: /invalid email|valid email/i, mensagem: 'Informe um e-mail válido.' },
  { chave: /rate limit|too many requests/i, mensagem: 'Muitas tentativas. Aguarde um minuto.' }
]

/** Verdadeiro quando o erro parece falta de conexão (não erro de credencial). */
export function erroDeRede(erro: unknown): boolean {
  const texto = erro instanceof Error ? `${erro.name} ${erro.message}` : String(erro)
  return /fetch failed|ENOTFOUND|ECONNREFUSED|ETIMEDOUT|EAI_AGAIN|network|Failed to fetch|socket hang up/i.test(
    texto
  )
}

/** Mensagem amigável a partir do corpo/HTTP devolvido pelo servidor. */
export function mensagemDoCorpo(corpo: unknown, status: number): string {
  const texto = JSON.stringify(corpo ?? '')
  const encontrado = ERROS.find((item) => item.chave.test(texto))
  if (encontrado) return encontrado.mensagem
  if (status === 401 || status === 403) return 'Sessão expirada. Entre novamente.'
  if (status === 404) return 'O servidor respondeu 404 — confira a URL do projeto.'
  if (status === 409) return 'Este registro já existe no servidor.'
  if (status === 422) return 'Dados recusados pelo servidor. Revise as informações.'
  if (status >= 500) return 'O servidor está fora do ar. Tente novamente em instantes.'
  return 'Não foi possível concluir a operação. Confira os dados e tente novamente.'
}

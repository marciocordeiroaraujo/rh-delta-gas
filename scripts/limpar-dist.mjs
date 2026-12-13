/**
 * Remove da pasta dist os executáveis de versões antigas, para nunca publicar
 * ou entregar o arquivo errado. Roda automaticamente no fim do `build:win`.
 */
import { readFileSync, readdirSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'

const RAIZ = process.cwd()
const DIST = join(RAIZ, 'dist')

let versao = ''
try {
  versao = String(JSON.parse(readFileSync(join(RAIZ, 'package.json'), 'utf8')).version ?? '')
} catch {
  console.error('Não consegui ler a versão do package.json.')
  process.exit(1)
}
if (!versao) {
  console.error('O package.json está sem versão.')
  process.exit(1)
}

let removidos = 0
let bytes = 0
for (const nome of readdirSync(DIST)) {
  const arquivo = join(DIST, nome)
  let ehArquivo = true
  try {
    ehArquivo = statSync(arquivo).isFile()
  } catch {
    ehArquivo = false
  }
  if (!ehArquivo) continue

  const ehSaidaDeVersao = /\.exe(\.blockmap)?$/i.test(nome) || /\.nsis\.7z$/i.test(nome)
  if (ehSaidaDeVersao && !nome.includes(versao)) {
    try {
      bytes += statSync(arquivo).size
    } catch {
      /* segue */
    }
    rmSync(arquivo, { force: true })
    console.log(`  - removido ${nome}`)
    removidos += 1
  }
}

console.log(
  removidos
    ? `dist limpa: ${removidos} arquivo(s) de versão antiga removido(s) (~${Math.round(bytes / 1024 / 1024)} MB). Ficou só a ${versao}.`
    : `dist já tinha apenas a versão ${versao}.`
)

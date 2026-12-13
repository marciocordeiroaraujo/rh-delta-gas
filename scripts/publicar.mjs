/**
 * Fase 10 — publica uma versão nova no GitHub Releases.
 *
 * Uso (na pasta app-rh, depois de rodar `npm run build:win`):
 *   $env:GITHUB_TOKEN = '<token com permissão Contents: Read and write>'
 *   node scripts/publicar.mjs "Correções na escala e no PDF"
 *
 * Envia os dois executáveis, gera o `latest.json` (com sha256) e publica tudo na
 * release da versão que está no package.json. O app de quem já usa procura esse
 * endereço e mostra o botão de atualizar.
 */
import { createHash } from 'node:crypto'
import { createReadStream, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { request } from 'node:https'
import { join } from 'node:path'

const REPO = process.env.GITHUB_REPO ?? 'marciocordeiroaraujo/rh-delta-gas'
const TOKEN = process.env.GITHUB_TOKEN ?? ''
const RAIZ = process.cwd()
const DIST = join(RAIZ, 'dist')

const versao = JSON.parse(readFileSync(join(RAIZ, 'package.json'), 'utf8')).version
const tag = `v${versao}`
const notas = process.argv.slice(2).join(' ') || `Atualização ${new Date().toLocaleDateString('pt-BR')}`

if (!TOKEN) {
  console.error('Falta o GITHUB_TOKEN no ambiente.')
  process.exit(1)
}
if (!/^[^/]+\/[^/]+$/.test(REPO)) {
  console.error(`GITHUB_REPO inválido: ${REPO}`)
  process.exit(1)
}

const sha256 = (caminho) =>
  new Promise((ok, erro) => {
    const hash = createHash('sha256')
    createReadStream(caminho)
      .on('data', (pedaco) => hash.update(pedaco))
      .on('end', () => ok(hash.digest('hex')))
      .on('error', erro)
  })

/** Chamada JSON na API do GitHub. */
function api(metodo, caminho, corpo) {
  return new Promise((ok, erro) => {
    const requisicao = request(
      {
        hostname: 'api.github.com',
        path: caminho,
        method: metodo,
        headers: {
          Authorization: `Bearer ${TOKEN}`,
          Accept: 'application/vnd.github+json',
          'User-Agent': 'rh-delta-gas-release',
          'Content-Type': 'application/json'
        }
      },
      (resposta) => {
        let texto = ''
        resposta.on('data', (pedaco) => (texto += pedaco))
        resposta.on('end', () => {
          if (resposta.statusCode >= 200 && resposta.statusCode < 300) {
            ok(texto ? JSON.parse(texto) : null)
          } else {
            erro(new Error(`${metodo} ${caminho} → ${resposta.statusCode}: ${texto}`))
          }
        })
      }
    )
    requisicao.on('error', erro)
    if (corpo) requisicao.write(JSON.stringify(corpo))
    requisicao.end()
  })
}

/** Envia um arquivo em fluxo (aguenta 130 MB sem estourar a memória). */
function enviarAsset(releaseId, caminho, nome) {
  const tamanho = statSync(caminho).size
  return new Promise((ok, erro) => {
    const requisicao = request(
      {
        hostname: 'uploads.github.com',
        path: `/repos/${REPO}/releases/${releaseId}/assets?name=${encodeURIComponent(nome)}`,
        method: 'POST',
        headers: {
          Authorization: `Bearer ${TOKEN}`,
          Accept: 'application/vnd.github+json',
          'User-Agent': 'rh-delta-gas-release',
          'Content-Type': 'application/octet-stream',
          'Content-Length': tamanho
        }
      },
      (resposta) => {
        let texto = ''
        resposta.on('data', (pedaco) => (texto += pedaco))
        resposta.on('end', () => {
          if (resposta.statusCode >= 200 && resposta.statusCode < 300) {
            console.log(`  ok ${nome} (${(tamanho / 1024 / 1024).toFixed(1)} MB)`)
            ok(JSON.parse(texto))
          } else {
            erro(new Error(`upload ${nome} → ${resposta.statusCode}: ${texto}`))
          }
        })
      }
    )
    requisicao.on('error', erro)
    createReadStream(caminho).pipe(requisicao)
  })
}

const arquivos = readdirSync(DIST)
/** Escolhe o executável da versão atual (a pasta dist pode ter versões antigas). */
const achar = (alvo) =>
  arquivos.find((nome) => nome.includes(alvo) && nome.includes(versao) && nome.endsWith('.exe'))
const nomeInstalador = achar('Instalador')
const nomePortatil = achar('Portatil')

if (!nomeInstalador) {
  console.error(`Não achei o instalador da versão ${versao} em ${DIST}. Rode "npm run build:win" antes.`)
  process.exit(1)
}

const caminhoInstalador = join(DIST, nomeInstalador)
const caminhoPortatil = nomePortatil ? join(DIST, nomePortatil) : null

console.log(`Publicando ${tag} em ${REPO}...`)

let release
try {
  const antiga = await api('GET', `/repos/${REPO}/releases/tags/${tag}`)
  await api('DELETE', `/repos/${REPO}/releases/${antiga.id}`)
  console.log(`  Release ${tag} anterior removida (id ${antiga.id}); vou publicar do zero.`)
  try {
    await api('DELETE', `/repos/${REPO}/git/refs/tags/${tag}`)
  } catch {
    /* a tag já não existia */
  }
} catch {
  /* ainda não existia release para esta versão */
}

release = await api('POST', `/repos/${REPO}/releases`, {
  tag_name: tag,
  name: tag,
  body: notas,
  draft: false,
  prerelease: false
})
console.log(`  Release ${tag} criada (id ${release.id}).`)

// O GitHub normaliza o nome do arquivo enviado (troca espaços por pontos), então a
// URL do manifesto é montada com o nome que ele devolve — nunca com o nome local.
const assetInstalador = await enviarAsset(release.id, caminhoInstalador, nomeInstalador)
const assetPortatil = caminhoPortatil
  ? await enviarAsset(release.id, caminhoPortatil, nomePortatil)
  : null

const urlDoAsset = (nome) =>
  `https://github.com/${REPO}/releases/download/${tag}/${encodeURIComponent(nome)}`

/** Confere se o arquivo chegou inteiro no GitHub. */
function conferirTamanho(asset, tamanhoLocal) {
  if (Number(asset.size) !== Number(tamanhoLocal)) {
    throw new Error(
      `O GitHub recebeu ${asset.size} bytes, mas o arquivo local tem ${tamanhoLocal}. ` +
        'A publicação ficou inconsistente — rode o publicar de novo.'
    )
  }
}

const manifesto = {
  versao,
  notas,
  publicadoEm: new Date().toISOString(),
  instalador: {
    url: urlDoAsset(assetInstalador.name),
    tamanho: statSync(caminhoInstalador).size,
    sha256: await sha256(caminhoInstalador)
  }
}
conferirTamanho(assetInstalador, manifesto.instalador.tamanho)

if (assetPortatil && caminhoPortatil) {
  manifesto.portatil = {
    url: urlDoAsset(assetPortatil.name),
    tamanho: statSync(caminhoPortatil).size,
    sha256: await sha256(caminhoPortatil)
  }
  conferirTamanho(assetPortatil, manifesto.portatil.tamanho)
}

const caminhoManifesto = join(DIST, 'latest.json')
writeFileSync(caminhoManifesto, `${JSON.stringify(manifesto, null, 2)}\n`, 'utf8')
await enviarAsset(release.id, caminhoManifesto, 'latest.json')
console.log(`  nome no GitHub: ${assetInstalador.name}`)

console.log('Pronto! O botão de atualização já aparece para quem tem versão anterior.')
console.log(`https://github.com/${REPO}/releases/tag/${tag}`)

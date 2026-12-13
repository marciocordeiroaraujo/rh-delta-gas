/**
 * Fase 8C — HTML para impressão da escala (A4 paisagem, uma semana por página).
 * Só mostra o que o funcionário precisa ver: horários, FOLGA, FÉRIAS e AFASTADO.
 * Nada de códigos internos, custos, sexo, bloqueios ou alertas de auditoria.
 */
import type { EscalaSemana, LinhaEscala } from '../../preload/tipos'

const DIAS = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo']

function escapar(texto: string | null | undefined): string {
  return (texto ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function faixa(abre: string | null, fecha: string | null): string {
  if (!abre || !fecha) return 'Fechado'
  return `${escapar(abre)} às ${escapar(fecha)}`
}

/** Texto que aparece na célula do dia (apenas informação pública da escala). */
function textoDoDia(linha: LinhaEscala, dia: number): string {
  const celula = linha.dias[dia]
  if (celula.status === 'trabalho' || celula.status === 'plantao') {
    if (celula.periodos.length) {
      return celula.periodos
        .map((periodo) => `${escapar(periodo.entrada)}–${escapar(periodo.saida)}`)
        .join(' / ')
    }
    return escapar(celula.horario) || '—'
  }

  const detalhe = (celula.detalhe ?? '').toUpperCase()
  if (celula.status === 'folga') return 'FOLGA'
  if (detalhe.includes('FÉRIA') || detalhe.includes('FERIA')) return 'FÉRIAS'
  if (detalhe.includes('AFASTADO')) return 'AFASTADO'
  if (detalhe.includes('AUSENTE')) return 'AUSENTE'
  return '—'
}

function classeDaCelula(linha: LinhaEscala, dia: number): string {
  const texto = textoDoDia(linha, dia)
  if (texto === 'FOLGA') return 'folga'
  if (texto === 'FÉRIAS' || texto === 'AFASTADO' || texto === 'AUSENTE') return 'ausente'
  if (texto === '—') return 'vazio'
  return 'turno'
}

function horariosDaLoja(escala: EscalaSemana): string {
  const { loja } = escala
  const almoco = loja.fechaAlmoco ? ' · fecha para o almoço das 12h às 14h' : ''
  return [
    `Segunda a sexta: <strong>${faixa(loja.segAbre, loja.segFecha)}</strong>${almoco}`,
    `Sábado: <strong>${faixa(loja.sabAbre, loja.sabFecha)}</strong>`,
    `Domingo: <strong>${faixa(loja.domAbre, loja.domFecha)}</strong>`
  ].join('<br />')
}

function pagina(escala: EscalaSemana): string {
  const linhasHtml = escala.linhas
    .map((linha) => {
      const volante = Boolean(linha.volanteGrupo)
      const nome = volante
        ? `${escapar(linha.nome)} <span class="tag">volante regional</span>`
        : escapar(linha.nome)
      const cargo =
        !volante && linha.cargo ? `<span class="cargo">${escapar(linha.cargo)}</span>` : ''
      const celulas = DIAS.map(
        (_, dia) => `<td class="${classeDaCelula(linha, dia)}">${textoDoDia(linha, dia)}</td>`
      ).join('')
      return `<tr class="${volante ? 'volante' : ''}"><th class="nome">${nome}${cargo}</th>${celulas}</tr>`
    })
    .join('')

  const gerado = new Date().toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

  return `<section class="pagina">
  <header class="topo">
    <div class="titulo">
      <h1>${escapar(escala.loja.nome)}</h1>
      <p class="sub">Regional ${escapar(escala.loja.regional)} · <strong>Semana ${escala.semana} de 6</strong> do ciclo de folgas</p>
    </div>
    <div class="funcionamento">
      <p class="rotulo">Horário de funcionamento</p>
      <p>${horariosDaLoja(escala)}</p>
    </div>
  </header>

  <table>
    <thead>
      <tr>
        <th class="nome">Colaborador</th>
        ${DIAS.map((dia) => `<th>${dia}</th>`).join('')}
      </tr>
    </thead>
    <tbody>${linhasHtml}</tbody>
  </table>

  <footer class="rodape">
    <span><strong>FOLGA</strong> = descanso semanal</span>
    <span><strong>FÉRIAS</strong> / <strong>AFASTADO</strong> = fora da loja no período</span>
    <span class="gerado">Gerado em ${escapar(gerado)}</span>
  </footer>
</section>`
}

/** Monta o documento completo (uma página por semana). */
export function montarHtmlEscalas(escalas: EscalaSemana[]): string {
  const paginas = escalas.map(pagina).join('\n')

  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<title>Escala da loja</title>
<style>
  @page { margin: 8mm; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    font-family: "Segoe UI", Arial, Helvetica, sans-serif;
    color: #111827;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .pagina { padding: 0 0 2mm; }
  .pagina + .pagina { break-before: page; }
  .topo {
    display: flex; justify-content: space-between; align-items: flex-start;
    gap: 8mm; border-bottom: 2px solid #1f2937; padding-bottom: 3mm; margin-bottom: 4mm;
  }
  h1 { margin: 0; font-size: 20pt; letter-spacing: .2px; }
  .sub { margin: 1mm 0 0; font-size: 11pt; color: #374151; }
  .funcionamento { text-align: right; font-size: 9.5pt; line-height: 1.5; color: #1f2937; }
  .rotulo {
    margin: 0 0 1mm; font-size: 8pt; font-weight: 700; letter-spacing: .6px;
    text-transform: uppercase; color: #6b7280;
  }
  table { width: 100%; border-collapse: collapse; }
  thead th {
    background: #1f2937; color: #ffffff; font-size: 9pt; text-transform: uppercase;
    letter-spacing: .5px; padding: 2.2mm 1.5mm; border: 1px solid #111827;
  }
  tbody th.nome {
    text-align: left; font-size: 11pt; font-weight: 600; padding: 2mm 2.5mm;
    border: 1px solid #cbd5e1; background: #f8fafc; width: 24%;
  }
  tbody th .cargo { display: block; font-size: 8pt; font-weight: 400; color: #6b7280; }
  tbody th .tag {
    display: inline-block; margin-left: 1.5mm; padding: 0 1.2mm; border-radius: 1mm;
    background: #e0e7ff; color: #3730a3; font-size: 7.5pt; font-weight: 600;
    text-transform: uppercase;
  }
  tbody td {
    border: 1px solid #cbd5e1; padding: 2.4mm 1mm; text-align: center;
    font-size: 10pt; font-weight: 600; vertical-align: middle;
  }
  td.turno { font-size: 9.5pt; }
  td.folga { background: #fee2e2; color: #991b1b; font-size: 9pt; }
  td.ausente { background: #fef3c7; color: #92400e; font-size: 9pt; }
  td.vazio { color: #9ca3af; font-weight: 400; }
  tr.volante th.nome { background: #e0f2fe; color: #0c4a6e; }
  tr { page-break-inside: avoid; }
  .rodape {
    display: flex; justify-content: space-between; gap: 6mm; margin-top: 3mm;
    font-size: 8.5pt; color: #4b5563; border-top: 1px solid #e5e7eb; padding-top: 2mm;
  }
  .gerado { margin-left: auto; color: #6b7280; }
</style>
</head>
<body>${paginas}</body>
</html>`
}

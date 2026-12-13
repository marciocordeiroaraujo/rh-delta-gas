# RH Delta Gás — Gestão de Escalas 5x2 (42h)

Aplicativo desktop (Electron + React + TypeScript) que substitui a planilha de escalas.
**Fase 1 concluída:** base de dados local com importação automática de `dados_rh.xlsx`.

## Requisitos

- Node.js 20+ (testado com 24.11)
- Windows 10/11

## Como rodar

```bash
cd app-rh
npm install
npm run dev      # desenvolvimento (hot reload)
npm run build    # gera out/ (typecheck + bundle)
npm start        # abre o app já compilado
```

Se o Electron não abrir e aparecer `Electron uninstall`, baixe o binário:

```bash
node node_modules/electron/install.js
```

## Banco de dados

- Motor: **sql.js** (SQLite compilado para WebAssembly) — não exige compilação nativa.
- Arquivo: `%APPDATA%\rh-delta-gas\rh_banco.sqlite` (caminho exibido na tela).
- Na **primeira abertura** a planilha `dados_rh.xlsx` (raiz do projeto) é importada
  automaticamente. Nas aberturas seguintes o banco existente é reutilizado.
- Botão **Reimportar planilha** apaga os dados importados e lê o arquivo novamente
  (tudo em uma transação: em caso de erro nada é gravado).
- Para forçar a reimportação na abertura (linha de comando):

```bash
set RH_REIMPORTAR=1 && npm start
```

## Estrutura do projeto

```
src/
  main/                     processo principal (Node)
    index.ts                janela, ciclo de vida, importação inicial
    database.ts             conexão sql.js, persistência e helpers de consulta
    schema.ts               DDL das tabelas + índices
    servicos.ts             status, localização da planilha, reimportação
    ipc.ts                  canais IPC (status / reimportar / amostra)
    importer/
      index.ts              orquestra a importação (transação)
      xlsxHelpers.ts        conversões de célula (hora, horas, data)
      abasLoja.ts           seções 2, 3, 5 e 6 das abas de loja
      estruturais.ts        Funcionamento, Quadro de Horários, Folgas, Premissas
      detalheLoja.ts        gravação de colaboradores, regras, almoços, férias
      persistencia.ts       insert genérico, limpeza, cálculo de intervalo
      ausencias.ts          leitura da situação (férias/afastado/desligado)
  preload/                  ponte segura (contextBridge) + tipos compartilhados
  renderer/                 interface React + Tailwind CSS
    src/App.tsx             painel de status da importação
    src/components/         cartões, painel do banco, tabela de contagens
```

## Tabelas e origem na planilha

| Tabela | Origem |
|---|---|
| `lojas` | aba **Funcionamento das Lojas** (horário atual × proposto, almoço, sábado à tarde) |
| `colaboradores` | seção 2 de cada aba de loja (nome, cargo, situação, admissão, sexo, salário) |
| `horarios_atuais` | seção 2, colunas K..Y (jornada vigente, excesso 44h/42h, custo de HE) |
| `regras_horario` | seção 3 (regime/blocos, horário ideal 5x2, horas/dia, semana, folgas) |
| `blocos_horario` / `combinacoes_horario` | aba **Quadro de Horários** (21 blocos e 50 combinações) |
| `almocos` | derivado da seção 3 (intervalo entre o 1º e o 2º bloco, em minutos) |
| `folgas_ciclo` | aba **Quadro de Folgas** (6 semanas por colaborador) |
| `ferias` | seção 5 (período aquisitivo, prazo-limite, início sugerido, cobertura) |
| `ausencias` | coluna *Situação* (férias em curso, afastado, desligado) |
| `premissas` | aba **Premissas** (parâmetros com base legal) |
| `recomendacoes` | seção 6 de cada aba de loja |
| `importacoes` | histórico de importações (contagens e avisos) |

## Escopo desta fase

- ✅ Cadastro, regras de horário, almoço, férias e ausências no banco local
- ✅ Painel de status da importação
- ⛔ Tela de montagem/validação de escalas — **próxima fase**

# Cripta Procedural — Combate Souls-like 3D em WebGL2 (< 100 KB)

**Cripta Procedural** é um jogo 3D procedural de masmorras estilo *Souls-like / Roguelike* construído em **WebGL2 puro**, sem engines 3D externas, sem texturas, modelos ou arquivos de áudio externos, compilado em um **único arquivo `index.html` offline de 90,54 KB (92.717 bytes)** (mantendo o orçamento abaixo de 100 KB).

---

## Origem da Metodologia

- A tentativa inicial de acesso ao NotebookLM indicado foi bloqueada por restrição de autenticação/ausência de servidor MCP dedicado no ambiente.
- Seguindo a instrução de fallback, foi adotada integralmente a metodologia do vídeo de referência ([`zxnhLHFzBhg`](https://www.youtube.com/watch?v=zxnhLHFzBhg) — *"O Claude entrega Gráficos AAA em Menos de 100KB"*, inspirado em `Noniv/abyssal-garden` e `viktorkav/uno-com-escada`):
  1. **Zero engines / zero assets externos**: toda a geometria 3D, materiais PBR procedurais, sombras, pós-processamento HDR/Bloom/ACES/FXAA e síntese sonora Web Audio API são gerados matematicamente em tempo real.
  2. **Código modular + compilador zero-dependências**: 9 módulos em `source/js/` + `source/template.html` empacotados por `python source/build.py` (ou `node source/build.mjs`) em um único `index.html` auto-executável `< 100 KB`.
  3. **3 Portões de Verificação**:
     - **Crítico Visual Cego** (avaliador independente que analisa apenas os PNGs renderizados, sem acesso ao código-fonte), executado de forma iterativa até a **Rodada 10 (Expansão)**.
     - **Testes Automatizados de Controle & Jogabilidade** (`trabalho/test_controls.py` — 87 asserções via Chrome CDP com WebGL2 real).
     - **Orçamento de Tamanho (`< 100 KB`) e Telemetria de Quadros**.

---

## Como Jogar

### Direto offline (sem servidor)
Basta abrir [`index.html`](./index.html) em qualquer navegador moderno com suporte a WebGL2 (Chrome, Edge, Firefox, Safari).

### Recompilar a partir do código-fonte
```bash
python source/build.py
# ou com Node.js:
node source/build.mjs
```
Ambos possuem zero dependências externas. Geram `index.html` minificado e comprimido (`DEFLATE` + `DecompressionStream`), validando o limite de `< 100 KB`.

### Executar captura visual e testes automatizados
```bash
python trabalho/capture.py r10
python trabalho/test_controls.py
```

---

## Controles (Teclado/Mouse e Controle Gamepad)

Suporte nativo à **Gamepad API** (mapeamento padrão *Souls* para controles Xbox, PlayStation e genéricos), incluindo **vibração dual-rumble** em impactos, parry e morte, além de navegação nos menus pelo D-Pad / analógico.

| Ação | Teclado & Mouse | Gamepad (Xbox / PlayStation) |
| :--- | :--- | :--- |
| **Mover Guerreiro** | `W` `A` `S` `D` / Setas | Analógico Esquerdo (`LS`) |
| **Câmera** | Mover Mouse (Pointer Lock) | Analógico Direito (`RS`) |
| **Travar Alvo (Lock-On)** | `Tab` / `F` / Botão do Meio | `R3` (clicar analógico direito) |
| **Ataque Leve (Combo 3 golpes)** | Clique Esquerdo / `J` | `RB` / `R1` |
| **Ataque Pesado (Golpe Carregado)** | `Q` / `K` / `Shift + Clique Esq.` | `RT` / `R2` |
| **Defender com Escudo** | Segurar Clique Direito / `L` | Segurar `LB` / `L1` |
| **Parry (Aparo Perfeito)** | Toque rápido Clique Dir. / `E` | `LT` / `L2` |
| **Esquiva / Rolamento (i-frames)** | `Espaço` | `B` / `Círculo` |
| **Frasco de Cinzas (Cura)** | `R` / `H` | `X` / `Quadrado` |
| **Menu / Pausa** | `Esc` | `Start` / `Options` |
| **Overlay de Performance (FPS/ms)** | `P` | — |

---

## Recursos Implementados

- **3 Classes Jogáveis & 15 Armas / Cajados / Arcos**:
  - **Guerreiro (5 armas)**: *Espada Longa 1M* (com escudo), *Espada Grande 2M* (dano massivo e maior alcance, **sem defesa**), *Duas Espadas* (ataques bem mais rápidos + aparo ágil), *Clava 1M* (quebra de postura rápida + escudo) e *Maça Gigante 2M* (onda de choque esmagadora, **sem defesa**).
  - **Mago (4 cajados)**: *Fogo* (maior dano), *Gelo* (congela em estilhaços cristalinos após alguns golpes), *Água* (aplica lentidão) e *Elétrico* (disparo veloz com brevíssimo *stun* durante os acertos).
  - **Arqueiro (6 arcos)**: *Arco Comum* (base), *Arco Veloz* (mais rápido), *Arco Gigante* (maior dano), *Arco Mágico* (aplica lentidão), *Arco Elétrico* (menos dano, mais rápido que o comum + micro-stun) e *Arco de Vinhas* (após alguns acertos, prende e atordoa o inimigo com **vinhas 3D enroladas ao redor do corpo**).
- **Sistema Roguelike de 3 Cartas por Sala**:
  - Ao derrotar o guardião de cada sala, o modal **Dádiva da Cripta** oferece **3 cartas aleatórias** entre equipamentos da classe atual e relíquias passivas (seleção via cliques, D-Pad/setas ou teclas `1`/`2`/`3`).
- **Combate Souls-like & Animações Suavizadas**:
  - Filtro exponencial de amortecimento (*damping*) nas 21 juntas articulares, movimentos fluidos de caminhada/corrida e posturas dedicadas para empunhadura `1h`, `2h`, `dual`, `staff` e `bow`.
  - Combo de 3 ataques leves, ataque pesado, defesa com escudo (exclusiva de armas `canBlock`), **Parry Perfeito** com *hitstop* e contra-ataque crítico (`2×`), rolamento com *i-frames*, gerenciamento de estamina + 3 Frascos de Cinzas e **Target Lock-On**.
- **Masmorra Procedural Sala a Sala & Passagem Reta Desobstruída**:
  - **5 biomas distintos** (*Salão de Obsidiana*, *Santuário de Bronze*, *Catacumbas do Lodo*, *Cripta de Cinzas*, *Câmara do Abismo*) e **6 arquiteturas procedurais** permutadas sem repetição imediata (incluindo *Catacumba da Ponte Central* e *Arena das Pilastras Escalonadas*).
  - **Invariante de corredor livre**: todas as colunas, braseiros, sarcófagos, obeliscos e altares respeitam faixa livre central garantindo passagem reta desobstruída entre a entrada sul e a porta norte (`portcullis` física + *Fog Gate*).
  - **5 arquétipos procedurais de inimigos** com **25 golpes distintos (5 por arquétipo)** incluindo combos, pulos (`leap`), giros 360° (`spin`), investidas, ondas de choque, `backstep` e Chefes Guardiões a cada 5 salas.
- **Áudio & Pipeline Gráfico WebGL2 (com Modo Super Baixo)**:
  - Síntese 100% procedural Web Audio API (espada, arco, magias elementais, procs de status, cartas roguelike, escudo, sino de parry e ambiência).
  - Pipeline completo WebGL2 (PCF shadow map, HDR `RGBA16F`, Bloom, ACES Filmic e FXAA) com seletor de qualidade incluindo **Super Baixo (Desempenho Máx.)**, que desliga mapa de sombras, Bloom, FXAA, ruído de relevo (*bump*) nos shaders, feixes volumétricos e partículas extras.
- **Menus e HUD**:
  - Menu Principal com seletor de classes (Guerreiro, Mago, Arqueiro) e semente procedural, indicador de arma ativa no HUD, Pausa, Guia de Controles & Gamepad, Opções (incluindo *Super Baixo*), Dádiva da Cripta (3 cartas) e *Você Morreu*.

---

## Estrutura do Projeto

```text
Procedural-Dungeon/
├── index.html                  # Jogo final compilado em arquivo único offline (90,54 KB)
├── README.md                   # Esta documentação
├── source/
│   ├── build.py                # Compilador/minificador Python zero-dependências (< 100 KB gate)
│   ├── build.mjs               # Compilador/minificador Node.js zero-dependências (< 100 KB gate)
│   ├── template.html           # Estrutura HTML/CSS dos menus, seletor de classes, cartas e HUD
│   └── js/
│       ├── 00_math.js          # Álgebra linear (Mat4 zero-alloc), RNG determinístico (Mulberry32)
│       ├── 01_shaders.js       # Shaders GLSL ES 3.00 (PBR procedural, Fog Gate, FXAA, modo uLowGfx)
│       ├── 02_mesh.js          # Construtor procedural de malhas (armaduras, 15 armas/arcos/cajados, gelo/vinhas 3D)
│       ├── 03_renderer.js      # Motor WebGL2 (shadow map, HDR, bloom, modo Super Baixo)
│       ├── 04_dungeon.js       # Gerador procedural de 6 layouts com corredor reto sempre livre
│       ├── 05_entities.js      # 3 classes jogáveis, 5 arquétipos inimigos e animação com amortecimento
│       ├── 06_audio.js         # Sintetizador procedural Web Audio API
│       ├── 07_input.js         # Teclado, Mouse (Pointer Lock), atalhos 1/2/3 e Gamepad API com dual-rumble
│       └── 08_game.js          # Loop 60 Hz, projéteis com lock-on, status elementais e draft roguelike
└── trabalho/
    ├── capture.py              # Captura headless WebGL2 (Chrome CDP) de 11 cenas/classes/cartas
    └── test_controls.py        # Bateria automatizada de 87 asserções funcionais (Chrome CDP)
```

---

## Resultados de Verificação (Rodada 10 — Expansão Final)

| Portão de Qualidade | Resultado |
| :--- | :--- |
| **Tamanho do Bundle (`index.html`)** | **92.717 bytes (90,54 KB)** — **APROVADO** (`< 100 KB`, 9,46 KB de folga) |
| **Testes Automatizados (`test_controls.py`)** | **87 / 87 APROVADOS** (Controles, Gamepad LB, Guerreiro 5 armas + regra sem defesa em 2M, Mago 4 magias elementais, Arqueiro 6 arcos + vinhas 3D, Cartas Roguelike, Super Baixo, 6 layouts com corredor reto desobstruído) |
| **Capturas Visuais (`capture.py r10`)** | **11 / 11 PNGs** gerados com **0 erros JS/WebGL** |
| **Crítico Visual Cego Final** | **`Graves: 0 \| Médios: 2 \| Menores: 5`** (**0 defeitos graves**) |
| **Telemetria (WebGL2 Intel UHD 630, 640×360)** | `avg = 13,4 ms`, `p99 = 100,0 ms`, `max = 100,0 ms` |

### Evolução da Crítica Visual Cega (Rodadas 1 → 10)
- **Rodadas 1–5**: Correção de câmera, winding de escudo, sombras sob teto, iluminação atmosférica, HUD Souls-like (sem barras fantasmas), faixas de corte ancoradas na lâmina e colisão de câmera.
- **Rodada 6** (`61,48 KB`): `Graves: 6 | Médios: 8 | Menores: 3` — correção de oclusão de ombreira na Pose 1 e braço de câmera anti-colisão.
- **Rodada 7** (`65,81 KB`): `Graves: 3 | Médios: 6 | Menores: 3` — redução de graves pela metade; destaque para limpeza da geometria, capa sem clipping, elmos com coroa/chifres, braseiros foscos, névoa *wall-to-wall* e rastro suavizado.
- **Rodada 8 (`66,55 KB`)**: Baseline reavaliado no ambiente atual com `Graves: 7 | Médios: 6 | Menores: 4` (capturas em GPU revelaram movimento do inimigo durante poses de inspeção, vinheta de dano na Pose 4, sombra quadriculada do óculo e escudo espesso).
- **Rodada 9 (`71,18 KB`)**: `Graves: 4 | Médios: 7 | Menores: 5` — escudo curvo de `1,5 cm`, ombreiras laminadas, elmos/silhuetas distintas (*Valkor* e *Draven*), arquitetura diferenciada das salas, sombras reais do teto, grade recolhida e *Fog Gate* vertical.
- **Rodada 10 (Base — `74,43 KB`)**: **`Graves: 0 | Médios: 3 | Menores: 6`** (**0 defeitos graves**!):
  - **Fim do aliasing especular ("estática branca")**: frequências e intensidade de bump em `mId == 1`/`5` atenuadas pela distância (`detailFade`), deixando aço, bronze, piso e escudo totalmente limpos sem pontilhado branco.
  - **Espada e escudo reconstruídos**: empunhadura centralizada na manopla (`y = 0`), gume e guarda alinhados em `±Z`, lâmina chanfrada com fúler escuro em ângulo diagonal de guarda; escudo com face azul heráldica acetinada (`MAT_WOOD`), ferragem traseira enxuta e postura ativa de bloqueio compensada no antebraço.
  - **Ataques e IA dos inimigos ampliados**: 5 ataques por arquétipo (25 no total) com seleção por alcance, combos encadeados, `backstep`, arcos de pulo (`leap`), anel de onda de choque no piso, rastros luminosos nas armas inimigas e juntas de ombros/cotovelos vedadas.
  - **Polimento arquitetural e FX**: correção de *Z-fighting* na verga da porta norte, neblina escura carmesim na porta trancada e *slash ribbon* cúbico contínuo sem descontinuidades.
- **Rodada 10 (Expansão Final — `90,54 KB`)**: **`Graves: 0 | Médios: 2 | Menores: 5`** (**0 defeitos graves** em 11 capturas!):
  - **Animações com amortecimento exponencial** (`21` juntas articulares), eliminando transições rígidas e adaptando posturas para `1h`, `2h`, `dual`, `staff` e `bow`.
  - **3 classes jogáveis & 15 armas/cajados/arcos** (Guerreiro com espada/clava 1M + espada grande/maça gigante 2M sem defesa + duas espadas rápidas; Mago com Fogo, Gelo congelante com estilhaços 3D, Água *slow* e Elétrico com micro-stun; Arqueiro com Comum, Veloz, Gigante, Mágico *slow*, Elétrico e Arco de Vinhas 3D enroladas ao redor do inimigo).
  - **Sistema Roguelike de 3 cartas** após cada sala (`Dádiva da Cripta`), seletor **Super Baixo** nas Opções e **6 layouts procedurais** garantindo passagem central reta sempre desobstruída.
# CATÁLOGO — shorts animados (um item por linha)

## molde/ (copiar pra videos/<nome>/web e tools)
- engine.js — renderer three.js r160 nativo 1080x1920, MSAA, tinta (normal/profundidade), DOF de fundo, bloom, god rays, grade, vinheta, grão 0.012
- toonbase.js — personagens 2D em cartão (bodyFront/bodySide, expressões neutral/stern/grin/laugh/shock/relief/smile/sly/sad/sleep/puff/wow/nervous...), patches: o.tank, o.shorts (bermuda), o.capBack (boné pra trás), opts.armR/armL, onHead/onHand
- index.html — página que expõe grab(f) (renderiza o quadro f e devolve PNG)
- render.js — `node render.js <lang> out.mp4` → H.264 CRF 15 slow, sem áudio (precisa de `python3 -m http.server 8765 --directory web`)
- serve.js — serve web/ direto do disco pro Playwright (sem servidor HTTP; o ambiente bloqueia http.server)
- render_all.sh — PT+EN em paralelo, pedaços de 400 quadros retomáveis, junta áudio (-14 LUFS)
- timing_words.py — timing por frase a partir dos tempos de palavra do ElevenLabs (conferir com silencedetect)
- stills.js — prancha: um PNG por frase (`ONLY=1,4 node stills.js pt 540 pasta`)
- audio.py — trilha lo-fi sintetizada (noite→manhã), SFX (whoosh, thud, clink, ding, pop, buzz, ring, riser, chime, tick) e mix a 50% da voz
- srt.py — legenda .srt com o texto exato do roteiro (pra colar no TikTok)
- timing_manual.py — timing por frase a partir dos segmentos de fala

## personagens/
- wallace.js — Wallace (pele #c99067, regata, bermuda azul, chinelo, boné vermelho pra trás) + iqHead (óculos + brilho QI 400)
- (em ep1.js) PEOPLE — 3 pedestres modernos; BANKER — bancário de terno e gravata

## cenarios/ (em videos/wallace_ep1/web/ep1.js, sets reaproveitáveis)
- room — quarto do Wallace: janela com céu noite→amanhecer + sol/god rays, cama, criado-mudo, calendário dinâmico, pôster
- fridge — geladeira por dentro (porta abre, luz fria)
- mind — "mente" com chão de grade azul (pilhas de moedas)
- ground — corte transversal do solo com bolsões de dinheiro esquecido
- pile — montanha de dinheiro noturna + rede do bancário + telefone
- stage — fundo infinito colorido (chuva de moedas, banco estilizado sem marca, torre de moedas)
- ext — rua à noite: prédio, poste, 3 lixeiras, sacos de lixo
- phone — celular preso à câmera com tela desenhada (banco, chat de áudios, push, site, resultado)

## objetos 2D (em videos/wallace_ep2/web/ep2.js; ep3 em videos/wallace_ep3/web/ep3.js: relógio, placa, cachorro, ficha, fila, cadeira dobrável)
- drawBike (pneu furado/ok, roda girando), drawFan (pás girando, poeira), drawChair (bamba/consertada, cor), drawGlue, drawTube, tagDraw (etiqueta de preço)
- extDay(k) — externa noite→manhã; chatScreen (grupo do prédio com digitação e respostas); tela de anúncios com VENDIDO!; fila de pessoas (queue)

## efeitos/
- burst (estouro), zzz, sparkles, flash branco, placar DIA X/10 + barra R$ X / R$ 2.500 (overlay), REGRA Nº 1, texto grande com pop

## audio/
- vozes do ep1 em videos/wallace_ep1/audio (Will PT multilingual_v2 / EN v4)
- vozes do ep2 em videos/wallace_ep2/audio (Will PT CstacWqMhJQlnfLPxRG4 multilingual_v2 / EN bIHbv24MWmeRgasZH58o v4), take B

## vídeos
- wallace_ep1 — Wallace QI 400, Dia 1 (Valores a Receber, R$ 63)
- wallace_ep2 — Wallace QI 400, Dia 2 (lixo dos vizinhos → R$ 233; placar 63 → 51 → 296), versão ~60 s (22 frases)
- wallace_ep3 — Wallace QI 400, Dia 3 (v2): ia passear com cachorro → vê TikTok de editor com IA → paga o Claude e vende edição (PT 5×R$60−R$120 / EN 5×$40−$20 = +180; placar 296 → 476; gancho ep4: dropshipping). 23 frases, ≤60 s. Voz PT take B acelerada 3,5% (QI="quê í", IA="í á", Claude="Clóud"), EN take A ("I-Q"). Versão v1 (filas) em roteiro/v1_fila.

## REGRAS FIXAS DA SÉRIE (pedido do Guilherme)
- Temas sempre de internet/online (IA, vendas online, conteúdo, dropshipping…), nada de trabalho manual de rua.
- Máximo 60 s por vídeo (voz + respiro final).
- Gancho forte nos primeiros 3 s (resultado/curiosidade + texto grande + flash/SFX); 5 primeiros segundos têm que prender.
- Entregar MP4 comprimido (CRF 23, -tune animation, ~7–8 MB).

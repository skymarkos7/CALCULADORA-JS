# CALCULADORA

## Versões
[![v1.0](https://badgen.net/badge/projeto-original/v1.0/blue?)](https://calculadoras.marcos7.dev/origem/original/) 
[![v1.1](https://badgen.net/badge/legado-otimizado/v1.1/green?icon=sourcegraph)](https://calculadoras.marcos7.dev/origem/legado-otimizado/)
[![v2.0](https://badgen.net/badge/versão-realista/v2.0/green?)](https://calculadoras.marcos7.dev/origem/realista/)
[![v3.0](https://badgen.net/badge/definitiva/v3.0/orange?)](https://calculadoras.marcos7.dev/)

As três antigas continuam funcionando dentro da nova: a chave deslizante transforma a máquina numa delas, e quem faz a conta é o código daquela época, sem uma letra mudada (pasta `origem/`).

## Apresentação
Calculadora feita apenas com HTML/CSS e javaScript como forma de aplicar os conhecimentos, enquanto aprendia a liguagem JavaScript em 2017.

<b>Como forma de respeito e nostalgia voltei aqui para aplicar melhorias no código legado.</b>

## Skills
- Utilizado ImageMapster para mapear a imagem
- Jquery com tags de audio, para reproduzir som nos botões
- Uso de fonts especiais para aplicar mais realismo

## O que a definitiva faz
- Conta exata: `0,1 + 0,2` dá `0,3`, e `2^200` sai com os 61 algarismos.
- Expressão inteira no visor, com parênteses, porcentagem de balcão (`1200 + 35%`), raiz, potência, trigonometria e memória.
- Fita de papel que se refaz: mude um número numa linha antiga e tudo que vem abaixo muda junto. Dá para dar nome às linhas e usar o nome na conta.
- Contas escritas: `10 pol em cm`, `hoje + 45 dias`, `1200 em 10x a 2%`. Com `x`, o visor vira gráfico.
- A fita inteira cabe num link, depois do `#`: nada é enviado para servidor nenhum.

No teclado: `Enter` é igual, `Esc` limpa, `Ctrl+Z` desfaz, setas andam na conta, e qualquer letra vai para o visor.

## Como rodar
É só arquivo parado: não tem instalação nem build. Precisa de um servidor qualquer, porque o navegador não abre módulos direto do disco.

```sh
python3 -m http.server 8000     # e abra http://localhost:8000
npm test                        # os testes, com o Node (sem instalar nada)
docker build -t calculadora . && docker run -p 8000:80 calculadora
```

Depois da primeira visita ela abre sem internet e pode ser instalada como aplicativo (`sw.js` e `manifest.json`). Funciona publicada pela imagem do `Dockerfile` ou direto da branch, pelo GitHub Pages.

## Como é por dentro
| Pasta | O que mora lá |
| --- | --- |
| `motor/` | A conta. Não sabe nada de tela: recebe texto, devolve número exato, fita e gráfico. |
| `versoes/` | As quatro calculadoras: as teclas de cada uma, a planta em milímetros e o porão, onde o código antigo roda isolado. |
| `visor/` | O cristal líquido, pintado num canvas: sete traços para o número, pontinhos para o texto. |
| `objeto/` | A máquina em 3D: formas, materiais, luz de estúdio e movimento. |
| `tela/` | A página: liga os botões HTML, a fita e o som ao resto. |
| `origem/` | As três versões antigas, intactas. |
| `testes/` | Testes do motor, das versões antigas, da planta e do uso sem internet. |

Alguns caminhos escolhidos, para quem for ler o código:

- **Uma planta só.** `versoes/planta.js` diz onde fica cada peça, em milímetros. O 3D, o CSS e os botões leem de lá, por isso sempre batem.
- **Botão de verdade.** Cada tecla é um `<button>` transparente deitado sobre a tecla em 3D, com a mesma perspectiva. Leitor de tela, `Tab` e vários dedos funcionam, e a resposta vem quando o dedo encosta.
- **Nada de modelo pronto.** As formas saem de conta: um contorno que percorre um perfil. As teclas são uma peça só, repetida e moldada na placa de vídeo.
- **Os furos são um mapa.** O corpo não tem furo na malha; um mapa diz a que distância está o vão mais perto. Misturando dois mapas, uma versão escorre para a outra.
- **Foto em vez de vídeo.** Parada, a cena é desenhada 24 vezes com pequenos desvios e o que aparece é a média. Depois disso não desenha mais nada, então não gasta bateria à toa. Tecla apertada refaz só um pedaço da imagem.
- **Sem WebGL**, a mesma planta é pintada em CSS. Quem pede menos movimento ao sistema recebe tudo sem animação.

O three.js vem recortado em `bibliotecas/three.js`. Para atualizar: `npm i --no-save three@0.188.0 esbuild && node ferramentas/recortar-three.mjs`.

Licenças de terceiros: three.js (MIT, `bibliotecas/three.LICENSE.txt`), fontes Barlow e Martian Mono (SIL OFL, em `fontes/`).

## História
Este pequeno e singelo emaranhado de código JavaScript tem um peso sentimental especial em minha memória, pois foi desenvolvido enquanto fazia companhia ao meu pai hospitalizado, pouco antes de falecer, passava meu tempo ocioso aprimorando e aplicando oque aprendia nas aulas de Js do site W3cschool.com

## Copyright ©
Author: Marcos Lourenço de Souza  
year: 2017  
version: 3.0

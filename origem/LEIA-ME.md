# Origem

Aqui ficam as três versões antigas da calculadora, copiadas byte a byte das branches. Ninguém edita estes arquivos: o
teste `testes/origem.test.js` compara a assinatura de cada um com a que está no git e quebra se algo mudar.

| Pasta | Branch | Commit |
| --- | --- | --- |
| `original/` | `original` | `aec7e26` |
| `legado-otimizado/` | `legado-otimizado` | `0f1af99` |
| `realista/` | `realist` | `ed5ec3a` |

Ficaram de fora só os arquivos que as páginas não usam: `calculadora.jpg` e `ios.jpg` (da `original`), os outros três
pesos da fonte DS-Digital, os `.DS_Store`, os fluxos de publicação e os README de cada branch. Tudo isso continua nas
branches.

As páginas ainda abrem sozinhas (`origem/original/`, `origem/legado-otimizado/`, `origem/realista/`). Na calculadora
nova, quem calcula nos modos antigos é este código aqui: veja `versoes/porao.js`.

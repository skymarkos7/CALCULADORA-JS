#!/bin/sh
# Roda dentro da pasta do site, na hora de montar a imagem. Põe os arquivos numa pasta com o código desta publicação, v/<código>/,
# e faz a página e o sw.js pedirem só dela. Sem isso, um cache no caminho pode juntar a página de hoje com o código de ontem.
set -e
v="v/$(find . -type f -exec md5sum {} + | sort | md5sum | cut -c1-8)"
mkdir -p "$v"
cp -r bibliotecas fontes motor objeto origem tela versoes visor "$v/"
sed -i -E "s#(href|src)=\"(bibliotecas|fontes|objeto|tela)/#\1=\"$v/\2/#g" index.html
sed -i "s#^const PASTA = ''#const PASTA = '$v/'#" sw.js
grep -q "src=\"$v/tela/pagina.js\"" index.html && grep -q "^const PASTA = '$v/'" sw.js

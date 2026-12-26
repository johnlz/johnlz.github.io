# João Luiz Do Nascimento Junior

Portfólio de desenvolvimento full stack com aplicações web, APIs, automação e sistemas para jogos.

O site usa HTML, CSS e JavaScript. A escultura e o mapa interativo usam WebGL. O terminal oferece comandos locais para explorar as áreas de atuação e as tecnologias.

## Prévia local

Na raiz do projeto, execute `python -m http.server 8000 --bind 127.0.0.1` e abra [localhost](http://127.0.0.1:8000/).

## Spotify

O arquivo `spotify.js` consulta a faixa atual a cada dez segundos enquanto a página está visível. O componente aparece durante a reprodução e abre a faixa no Spotify. Um clique no disco pausa ou retoma o giro.

O serviço em `_spotify/worker.mjs` tem implantação independente no Cloudflare Workers. A versão publicada fornece a faixa e o artista. A capa pode vir do oEmbed do Spotify. O contador depende dos campos `progress_ms` e `duration_ms` da versão local do Worker.

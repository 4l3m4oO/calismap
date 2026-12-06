# Calismap 💪🗺️

Mapa colaborativo de parques e espaços de calistenia. Encontre barras, paralelas e outros equipamentos perto de você, veja a condição de cada um e trace a rota até lá.

## Como usar

1. **Abra o app** e permita o acesso à sua localização. O mapa centraliza em você e a lista mostra os locais mais próximos primeiro.
2. **Procure um local** pela lista ou pelo mapa. Toque em um local para ver fotos, equipamentos, estado de conservação, preço, horários e a distância a pé, correndo, de bicicleta ou de carro.
3. **Filtre** por tipo de equipamento, condição, preço, favoritos ou locais ocultos. A busca (🔍) procura nos seus locais e, se você marcar a opção, na internet.
4. **Chegue lá** com a rota desenhada no mapa ou abrindo o destino no Google Maps ou no Waze.
5. **Adicione um local**: use o botão de adicionar, ou segure o dedo (ou clique com o botão direito) no ponto do mapa. Informe nome, equipamentos, condição, acesso e fotos.
   - **Sem login**, o local fica salvo só no seu aparelho.
   - **Entrando com o Google**, você pode publicá-lo na nuvem para toda a comunidade. Locais a menos de 20 m de outro já existente são bloqueados para evitar duplicatas.
6. **Personalize**: tema claro/escuro, idioma (Português/English), estilo do mapa e modo de exibição da lista.

Também dá para **instalar como app** (PWA) pelo menu do navegador, importar e exportar seus locais (JSON, CSV e Google Takeout) e denunciar locais incorretos.

## Rodando localmente

O projeto é um site estático, sem build e sem dependências para instalar. Basta servir a pasta:

```bash
git clone https://github.com/4l3m4oO/calismap.git
cd calismap
python3 -m http.server 8080
```

Abra <http://localhost:8080>. O `localhost` é tratado como contexto seguro, então a geolocalização e o service worker funcionam normalmente.

> O login com Google só funciona em domínios autorizados no projeto Firebase. Em `localhost` o app roda normalmente, mas o login pode ser recusado; locais salvos no aparelho funcionam sem login.

## Estrutura

| Arquivo | Para que serve |
| --- | --- |
| `index.html` | A estrutura (HTML) da página |
| `css/style.css` | Estilos e as variáveis de tema |
| `js/i18n.js` | Traduções (PT/EN); carregado antes do `app.js` |
| `js/app.js` | Toda a lógica do app (mapa, locais, Firebase, UI) |
| `sw.js` | Service worker (funcionamento offline) |
| `manifest.json` | Manifesto do PWA |
| `vercel.json` | Configuração de deploy na Vercel |
| `well-known/assetlinks.json` | Vínculo com o app Android (servido em `/.well-known/`) |
| `docs/privacy.html` | Política de privacidade |

## Tecnologias

[Leaflet](https://leafletjs.com/) + [OpenStreetMap](https://www.openstreetmap.org/) (mapa), [Tailwind CSS](https://tailwindcss.com/) (estilo), [Lucide](https://lucide.dev/) (ícones), [Firebase](https://firebase.google.com/) (login e banco na nuvem), [OSRM](https://project-osrm.org/) (rotas) e [Nominatim](https://nominatim.org/) (busca de endereços).

## Personalizando o tema (cores)

Todas as cores dos temas ficam em **um só lugar**: um bloco de variáveis CSS dentro do `<style>` do `index.html` (procure por `THEME TOKENS`). Há dois grupos:

- `:root` — tema **claro** (tons quentes).
- `html.dark` — tema **escuro** (tons mais frios).

Cada variável aparece nos dois grupos. Para mudar uma cor, troque o valor hexadecimal e salve.

| Variável | Onde aparece |
| --- | --- |
| `--page` | fundo da página |
| `--surface` | navbar, cartões e modais |
| `--surface-2` | campos e blocos internos |
| `--surface-3` | preenchimentos sutis |
| `--border-1`, `--border-2` | bordas |
| `--hover-1`, `--hover-2`, `--hover-3` | fundo ao passar o mouse |
| `--popup-bg`, `--popup-text` | balões (popups) do mapa |

Dicas:

- Depois de salvar, recarregue com **Ctrl+Shift+R** (ou aba anônima) para o service worker não servir a versão antiga do cache.
- Cada cor tem um **valor de reserva** embutido no código; se uma variável for apagada ou escrita errada, o app continua renderizando em vez de quebrar.
- As medidas usam `rem` (relativas), então o texto acompanha o tamanho de fonte do navegador. Quem ativa "reduzir movimento" no sistema não vê as animações.
- O **tema da interface** (sol/lua) e o **tema do mapa** (claro/escuro dos tiles) são controles independentes.

## Contribuindo

Contribuições são bem-vindas!

1. Faça um fork e crie uma branch por mudança (`fix/...`, `feat/...`, `docs/...`).
2. Mantenha as mudanças pequenas e focadas, e abra um pull request descrevendo o que mudou.
3. O código e as mensagens de commit são em **inglês**; só este README é em português.

## Licença

[MIT](LICENSE)

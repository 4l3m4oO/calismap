# Calismap 💪🗺️

Mapa colaborativo de parques e espaços de calistenia. Encontre barras, paralelas e outros equipamentos perto de você, veja a condição de cada um e trace a rota até lá.

## Como usar

1. **Abra o app** e permita o acesso à sua localização. O mapa centraliza em você e a lista mostra os locais mais próximos primeiro.
2. **Toque em um local** (na lista ou no mapa) para ver fotos, equipamentos, condição, preço, horários e a distância a pé, de bike ou de carro.
3. **Filtre** por equipamento, condição, preço ou favoritos, e **trace a rota** no mapa ou abra no Google Maps / Waze.
4. **Adicione um local** pelo botão de adicionar ou segurando o dedo (clique direito) no mapa.
   - **Sem login**, o local fica salvo só no seu aparelho.
   - **Entrando com o Google**, você pode publicá-lo na nuvem para a comunidade.
5. **Personalize**: tema claro/escuro, idioma (Português/English) e estilo do mapa.

Também dá para **instalar como app** (PWA) pelo navegador e importar/exportar seus locais (JSON, CSV, Google Takeout).

## Rodando localmente

É um site estático, sem build. Basta servir a pasta:

```bash
git clone https://github.com/4l3m4oO/calismap.git
cd calismap
python3 -m http.server 8080
```

Abra <http://localhost:8080>. Em `localhost` a geolocalização e o service worker funcionam; o login com Google pode ser recusado fora dos domínios autorizados no Firebase (os locais salvos no aparelho funcionam sem login).

## Estrutura

| Arquivo | Para que serve |
| --- | --- |
| `index.html` | Estrutura (HTML) da página |
| `css/style.css` | Estilos e variáveis de tema |
| `js/` | Lógica do app, dividida em módulos (veja abaixo) |
| `sw.js` | Service worker (offline) |
| `manifest.json` | Manifesto do PWA |

O JavaScript foi dividido em arquivos pequenos dentro de `js/`. Eles são carregados **nesta ordem** no fim do `index.html` — a ordem importa, porque um arquivo usa o que o anterior definiu:

`i18n.js` (traduções) → `helpers.js` → `state.js` → `init.js` → `firebase.js` → `map.js` → `data.js` → `render.js` → `locations.js` → `sw-register.js`

> São carregados como scripts clássicos (sem `type="module"`), de propósito: assim as funções continuam globais e os `onclick="..."` do HTML seguem funcionando. Ao editar, mantenha a ordem acima.

## Tecnologias

[Leaflet](https://leafletjs.com/) + [OpenStreetMap](https://www.openstreetmap.org/) (mapa), [Tailwind CSS](https://tailwindcss.com/) (estilo), [Lucide](https://lucide.dev/) (ícones), [Firebase](https://firebase.google.com/) (login e nuvem), [OSRM](https://project-osrm.org/) (rotas) e [Nominatim](https://nominatim.org/) (busca de endereços).

## Personalizando o tema (cores)

As cores ficam em **um só lugar**: um bloco de variáveis CSS no topo do `css/style.css` (procure por `THEME TOKENS`). `:root` é o tema **claro** (tons quentes) e `html.dark` é o **escuro** (tons mais frios). Para mudar uma cor, troque o valor hexadecimal e salve.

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

- Depois de salvar, recarregue com **Ctrl+Shift+R** para o service worker não servir a versão antiga do cache. Se mudar a lista de arquivos, suba o `CACHE_VERSION` no `sw.js`.
- Cada cor tem um **valor de reserva** no `var()`; se uma variável sumir ou for escrita errada, o app continua renderizando em vez de quebrar.
- As medidas usam `rem` (relativas), então o texto acompanha o tamanho de fonte do navegador.
- O **tema da interface** (sol/lua) e o **tema do mapa** (claro/escuro dos tiles) são controles independentes.

## Tarefas pendentes

Coisas que ficaram para depois (pode ir marcando conforme resolver):

- [ ] Definir regras de segurança do Firestore (hoje a nuvem depende das regras do projeto).
- [ ] Corrigir o botão de desfavoritar (remover dos favoritos nem sempre funciona).
- [ ] Mover para o `i18n.js` os textos que ainda estão fixos em português no código.
- [ ] Hospedar os ícones do PWA no próprio projeto (192×192 e 512×512), hoje vêm de uma URL externa.
- [ ] Acessibilidade: `aria-label` nos botões de ícone e revisar contraste.
- [ ] Avaliar trocar o Lucide pelo [Iconify](https://iconify.design/) (são muitos `data-lucide`, trocar é arriscado sem ganho funcional).
- [ ] Avaliar um build do Tailwind (hoje é via CDN).

## Contribuindo

1. Faça um fork e crie uma branch por mudança (`fix/...`, `feat/...`, `docs/...`).
2. Mantenha as mudanças pequenas e abra um pull request descrevendo o que mudou.
3. O código e os commits são em **inglês**; só este README é em português.

## Licença

[MIT](LICENSE)

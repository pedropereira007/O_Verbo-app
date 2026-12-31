// Guarda o programa no aparelho para abrir sem internet. Não guarda nem envia os estudos.
// Ao publicar uma mudança, aumentar a versão aqui e em js/versao.js.
const VERSAO = "verbo-2.16.1";
const ARQUIVOS = ["./", "index.html", "estilo.css", "letra/nunito.woff2", "manifest.webmanifest", "js/tema.js", "js/app.js", "js/versao.js", "js/guardar.js", "js/icones.js", "js/texto.js", "js/biblia.js", "js/editor.js", "js/efeitos.js", "js/escrituras.js", "js/backup.js", "js/guia.js", "js/relogio.js", "js/voz.js", "js/viva.js", "icones/icone-180.png", "icones/icone-192.png", "icones/icone-512.png"];
// a Bíblia é grande e não muda: fica em um lugar só dela, para não ser baixada de novo a cada versão
const BIBLIA = "biblia-viva-1", TEXTO = "biblia/nova-biblia-viva.json";

self.addEventListener("install", e => e.waitUntil(Promise.all([
  caches.open(VERSAO).then(c => c.addAll(ARQUIVOS.map(a => new Request(a, { cache: "reload" })))),
  caches.open(BIBLIA).then(async c => { if (!await c.match(TEXTO)) await c.add(new Request(TEXTO, { cache: "reload" })); }),
])));

self.addEventListener("activate", e => e.waitUntil(
  caches.keys().then(nomes => Promise.all(nomes.filter(n => n.startsWith("verbo-") && n !== VERSAO).map(n => caches.delete(n))))
    .then(() => self.clients.claim())));

// a versão nova só entra quando o dono toca em "atualizar"
self.addEventListener("message", e => { if (e.data === "atualizar") self.skipWaiting(); });

self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(caches.open(e.request.url.endsWith(TEXTO) ? BIBLIA : VERSAO).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});

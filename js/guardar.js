// Tudo fica só neste aparelho (IndexedDB). Nada vai para a internet.
// Duas gavetas: "estudos" e "anotacoes".
const GAVETAS = ["estudos", "anotacoes"];
let aberto;
const abrir = () => aberto ??= new Promise((ok, erro) => {
  const p = indexedDB.open("verbo", 2);
  // só cria o que falta: o que já existe não é tocado
  p.onupgradeneeded = () => { for (const g of GAVETAS) if (!p.result.objectStoreNames.contains(g)) p.result.createObjectStore(g, { keyPath: "id" }); };
  p.onblocked = () => document.dispatchEvent(new Event("outra-aba"));
  p.onsuccess = () => {
    p.result.onversionchange = () => { p.result.close(); aberto = null; };
    ok(p.result);
  };
  p.onerror = () => { aberto = null; erro(p.error); };
});

async function fazer(modo, gavetas, acao) {
  const banco = await abrir();
  return new Promise((ok, erro) => {
    const t = banco.transaction(gavetas, modo);
    const p = acao(g => t.objectStore(g));
    t.oncomplete = () => ok(p?.result);
    t.onerror = t.onabort = () => erro(t.error);
  });
}

export const todos = (gaveta = "estudos") => fazer("readonly", gaveta, g => g(gaveta).getAll());
export const ler = (id, gaveta = "estudos") => fazer("readonly", gaveta, g => g(gaveta).get(id));
export const gravar = (item, gaveta = "estudos") => fazer("readwrite", gaveta, g => g(gaveta).put(item));
export const apagar = (id, gaveta = "estudos") => fazer("readwrite", gaveta, g => g(gaveta).delete(id));
// tudo ou nada: se um falhar, nenhum entra
export const gravarVarios = porGaveta => fazer("readwrite", GAVETAS, g => { for (const n of GAVETAS) for (const x of porGaveta[n] || []) g(n).put(x); });

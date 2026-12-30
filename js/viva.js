// Nova Bíblia Viva, guardada no próprio app: busca o texto de uma referência sem internet.
import { LIVROS } from "./biblia.js";
import { semAcento } from "./texto.js";

let livros = null;
const carregar = () => livros ??= fetch("biblia/nova-biblia-viva.json").then(r => { if (!r.ok) throw new Error(); return r.json(); })
  .catch(erro => { livros = null; throw erro; });

// "1-3,5" vira [1, 2, 3, 5]; intervalo ao contrário devolve null
function numeros(versos) {
  const saida = [];
  for (const parte of versos.split(",")) {
    const [de, ate = de] = parte.split("-").map(Number);
    if (!(de >= 1 && ate >= de)) return null;
    for (let n = de; n <= ate; n++) saida.push(n);
  }
  return saida;
}
const nomeDe = (livro, n) => livro === "Salmos" ? `Salmo ${n}` : `${livro} ${n}`;

// devolve { texto } ou { problema }
export async function buscar({ livro, capitulo, versos }) {
  let tudo;
  try { tudo = await carregar(); } catch { return { problema: "Não consegui abrir a Bíblia. Tente de novo ou escreva o texto." }; }
  const caps = tudo[LIVROS.indexOf(livro)], cap = caps[capitulo - 1];
  if (!cap) return { problema: `${livro} tem ${caps.length === 1 ? "só 1 capítulo" : `${caps.length} capítulos`}.` };
  if (!versos) return { problema: `Falta o versículo, como ${livro} ${capitulo}:1.` };
  const quais = numeros(versos);
  if (!quais) return { problema: "Confira os versículos, como 1-4 ou 1,3." };
  if (quais.some(n => n > cap.length)) return { problema: `${nomeDe(livro, capitulo)} vai até o versículo ${cap.length}.` };
  return { texto: quais.map(n => cap[n - 1]).join(" ") };
}

export const capitulo = async (livro, n) => (await carregar())[LIVROS.indexOf(livro)]?.[n - 1] || null;
export const quantos = async () => (await carregar()).map(l => l.length);

// pesquisa: as palavras podem estar em qualquer ordem e valem pelo começo ("pastor" acha "pastores");
// quem tem as palavras exatas vem primeiro, e palavra de 2 letras, como "fé", só vale inteira
const simples = s => semAcento(s).replace(/[^a-z0-9]/g, " ");
let indice = null;
async function indexar() {
  const tudo = await carregar();
  return indice ??= tudo.flatMap((caps, l) => caps.flatMap((versos, c) => versos.map((texto, v) => ({ l, c: c + 1, v: v + 1, texto, busca: ` ${simples(texto)} ` }))));
}
export async function procurar(pedido) {
  const palavras = simples(pedido).split(" ").filter(Boolean).map(p => p.length < 3 ? ` ${p} ` : ` ${p}`);
  if (!palavras.some(p => p.trim().length > 1)) return null;
  const achados = (await indexar()).filter(x => palavras.every(p => x.busca.includes(p)));
  const exato = x => palavras.every(p => x.busca.includes(`${p.trimEnd()} `));
  return [...achados.filter(exato), ...achados.filter(x => !exato(x))]
    .map(x => ({ livro: LIVROS[x.l], capitulo: x.c, verso: x.v, partes: marcar(x, palavras) }));
}
// devolve [[texto, achado], ...]
function marcar({ texto, busca }, palavras) {
  if (busca.length !== texto.length + 2) return [[texto, false]];
  const ligado = new Array(texto.length).fill(false);
  for (const p of palavras) for (let i = busca.indexOf(p); i >= 0; i = busca.indexOf(p, i + 1)) ligado.fill(true, i, i + p.trim().length);
  const partes = [];
  for (let i = 0; i < texto.length; i++) { const fim = partes.at(-1); if (fim && fim[1] === ligado[i]) fim[0] += texto[i]; else partes.push([texto[i], ligado[i]]); }
  return partes;
}

// A Mensagem tem direitos autorais: o app só abre o site, no capítulo
const NO_SITE = { "Cânticos": "cantares", Filemom: "filemon" };
export const siteMensagem = r => `https://biblia-a-mensagem.com/${NO_SITE[r.livro] || semAcento(r.livro).replace(/\s/g, "")}/${r.capitulo}`;

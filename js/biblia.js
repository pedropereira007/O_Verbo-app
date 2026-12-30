// Nomes dos livros e leitura de referências como "João 10:1-18".
import { semAcento } from "./texto.js";

export const ANTIGO = ["Gênesis", "Êxodo", "Levítico", "Números", "Deuteronômio", "Josué", "Juízes", "Rute", "1 Samuel", "2 Samuel", "1 Reis", "2 Reis", "1 Crônicas", "2 Crônicas", "Esdras", "Neemias", "Ester", "Jó", "Salmos", "Provérbios", "Eclesiastes", "Cânticos", "Isaías", "Jeremias", "Lamentações", "Ezequiel", "Daniel", "Oseias", "Joel", "Amós", "Obadias", "Jonas", "Miqueias", "Naum", "Habacuque", "Sofonias", "Ageu", "Zacarias", "Malaquias"];
export const NOVO = ["Mateus", "Marcos", "Lucas", "João", "Atos", "Romanos", "1 Coríntios", "2 Coríntios", "Gálatas", "Efésios", "Filipenses", "Colossenses", "1 Tessalonicenses", "2 Tessalonicenses", "1 Timóteo", "2 Timóteo", "Tito", "Filemom", "Hebreus", "Tiago", "1 Pedro", "2 Pedro", "1 João", "2 João", "3 João", "Judas", "Apocalipse"];
export const LIVROS = [...ANTIGO, ...NOVO];

// abreviações na mesma ordem dos livros ("Jo" é João; Jó só com acento ou por extenso)
const CURTOS = "gn ex lv nm dt js jz rt 1sm 2sm 1rs 2rs 1cr 2cr ed ne et - sl pv ec ct is jr lm ez dn os jl am ob jn mq na hc sf ag zc ml mt mc lc jo at rm 1co 2co gl ef fp cl 1ts 2ts 1tm 2tm tt fm hb tg 1pe 2pe 1jo 2jo 3jo jd ap".split(" ");
const APELIDOS = { cantares: "Cânticos", filemon: "Filemom", ...Object.fromEntries(CURTOS.map((c, i) => [c.replace(/^(\d)/, "$1 "), LIVROS[i]])) };

function acharLivro(nome) {
  const limpo = nome.trim().toLowerCase().replace(/\.$/, "").replace(/^([1-3])\s*[ªºa]?\s+|^([1-3])(?=\D)/, (_, a, b) => `${a || b} `).replace(/\s+/g, " ");
  const exato = LIVROS.find(l => l.toLowerCase() === limpo.normalize("NFC"));
  if (exato) return exato;
  const n = semAcento(limpo);
  return APELIDOS[n] || LIVROS.find(l => semAcento(l) === n)
    || (n.replace(/^\d /, "").length >= 3 && LIVROS.find(l => semAcento(l).startsWith(n))) || null;
}

// devolve { livro, capitulo, versos, texto } ou null
export function lerReferencia(s) {
  const m = String(s).trim().match(/^(\d?\s*[^\d:.,;]+\.?)\s*(\d{1,3})(?:\s*[:.,]\s*(\d{1,3}(?:\s*[-–,]\s*\d{1,3})*))?$/);
  const livro = m && acharLivro(m[1]);
  if (!livro) return null;
  const versos = (m[3] || "").replace(/\s/g, "").replace(/–/g, "-");
  return { livro, capitulo: +m[2], versos, texto: `${livro} ${+m[2]}${versos ? `:${versos}` : ""}` };
}

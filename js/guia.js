// Monta o texto guia a partir dos blocos do estudo, só com regras. Não cria nem muda palavras.
import { protegido as e, TRADUCOES, ehSinal, htmlSinal, classeDoSinal, VISTO } from "./texto.js";

export const TEMPOS = [5, 15, 30, 45, 60];
export const tempoValido = n => Number.isInteger(n) && n >= 1 && n <= 180;

// pontos que não terminam frase: "v. 3", "cap. 4", "Pr. João", "a.C."
const ABREVIADAS = new Set(["v", "vv", "vs", "cap", "caps", "sr", "sra", "dr", "dra", "pr", "pra", "pe", "st", "sto", "sta", "ex", "p", "pp", "pág", "obs", "ref", "a.c", "d.c", "séc", "gr", "hb", "heb", "lit", "cf"]);

function cortes(texto) {
  const saida = [];
  for (const m of texto.matchAll(/([.!?…]+)["”'’»)\]]*\s+/g)) {
    const fim = m.index + m[0].length, antes = texto.slice(saida.at(-1) || 0, m.index);
    if (!/^[●➜\u2705\u2611\u2714\uFE0F\s]*["“'‘«(\[—–-]*\s*[\p{Lu}\d]/u.test(texto.slice(fim))) continue;
    if (m[1] === ".") {
      const palavra = antes.match(/[\p{L}.]+$/u)?.[0].toLowerCase();
      if (palavra && (ABREVIADAS.has(palavra) || palavra.length === 1)) continue;
      if (/^\s*\d{1,2}$/.test(antes)) continue; // "1. Primeiro ponto"
    }
    saida.push(fim);
  }
  return saida;
}
// corta os pedaços [texto, destacado] nas posições dadas, sem perder o destaque
function fatiar(x, pontos) {
  const total = x.reduce((n, p) => n + p[0].length, 0), saida = [];
  let de = 0;
  for (const ate of [...pontos, total]) {
    let pos = 0;
    const parte = [];
    for (const [t, marca] of x) {
      const f = t.slice(Math.max(0, de - pos), Math.max(0, ate - pos));
      if (f) parte.push([f, marca]);
      pos += t.length;
    }
    de = ate;
    if (!parte.length) continue;
    parte[0][0] = parte[0][0].trimStart();
    parte.at(-1)[0] = parte.at(-1)[0].trimEnd();
    if (parte.some(p => p[0].trim())) saida.push(parte.filter(p => p[0]));
  }
  return saida;
}
const texto = x => x.map(p => p[0]).join("");
export const frases = x => fatiar(x, cortes(texto(x)));
const maisCurtas = x => texto(x).length <= 160 ? [x] : fatiar(x, [...texto(x).matchAll(/;\s+/g)].map(m => m.index + m[0].length));
const destacada = f => f.some(p => p[1] && p[0].trim() || VISTO.test(p[0]));

export function gerar(blocos, minutos) {
  const saida = [];
  let parte = []; // o que há entre um tópico e outro
  const fechar = () => {
    // menos de 15 minutos: o que foi destacado; sem destaque, a primeira frase da parte
    const temMarca = parte.some(b => b.t !== "v" && destacada(b.x));
    let faltaIdeia = !temMarca;
    for (const b of parte) {
      if (b.t === "v") { saida.push(b); continue; }
      const f = frases(b.x);
      let ficam;
      if (minutos >= 30) ficam = f.flatMap(maisCurtas);
      else if (minutos >= 15) ficam = b.t === "l" ? f : f.filter((y, n) => !n || destacada(y));
      else { ficam = temMarca ? f.filter(destacada) : faltaIdeia ? f.slice(0, 1) : []; if (ficam.length) faltaIdeia = false; }
      // um item de lista curto fica inteiro na mesma linha
      if (b.t === "l" && ficam.length === f.length && texto(b.x).length <= 160) ficam = ficam.length ? [b.x] : [];
      for (const y of ficam) saida.push({ t: "p", x: y });
    }
    parte = [];
  };
  for (const b of blocos) { if (b.t === "h") { fechar(); saida.push(b); } else parte.push(b); }
  fechar();
  return saida;
}

// impressão digital do estudo: serve para saber se ele mudou depois de uma correção
export function marcaDe(blocos) {
  let h = 5381;
  for (const c of JSON.stringify(blocos)) h = (h * 33 ^ c.codePointAt(0)) >>> 0;
  return h;
}
// minutos para ler o estudo em voz alta, a uns 130 palavras por minuto
export const leitura = blocos => blocos.reduce((n, b) => n + (texto(b.x).match(/\S+/g) || []).length, 0) / 130;

// texto puro, para mandar por mensagem: os sinais viram emoji
const BOLINHAS = ["🟡", "🟢", "🔵", "🔴"];
const comEmoji = x => x.map(([t, m]) => ehSinal(m) ? t.replaceAll("●", BOLINHAS[m - 11]).replaceAll("➜", "➡️") : t).join("");
export const emTexto = (s, blocos) => [[s.titulo.trim(), s.base.trim()].filter(Boolean).join("\n"), ...blocos.map(b => b.t === "h" ? `\n${comEmoji(b.x).toUpperCase()}`
  : b.t === "v" ? `${b.r}${b.o ? ` (${TRADUCOES[b.o]})` : ""}${texto(b.x) ? `: ${texto(b.x)}` : ""}` : `${classeDoSinal(b.x) ? "" : "• "}${comEmoji(b.x)}`)].filter(Boolean).join("\n").trim();

const comMarca = x => x.map(([t, m]) => ehSinal(m) ? [...t].map(s => htmlSinal(s, m)).join("") : m ? `<mark data-cor="${m}">${e(t)}</mark>` : e(t)).join("");
export const mostrar = blocos => blocos.map(b => b.t === "h" ? `<h2>${comMarca(b.x)}</h2>`
  : b.t === "v" ? `<div class="versiculo parado"><b>${e(b.r)}${b.o ? `<i>${TRADUCOES[b.o]}</i>` : ""}</b>${texto(b.x) ? `<span>${e(texto(b.x))}</span>` : ""}</div>`
  : `<p class="${classeDoSinal(b.x)}">${comMarca(b.x)}</p>`).join("");

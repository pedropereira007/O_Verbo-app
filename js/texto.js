// O estudo é guardado em blocos simples: { t: tipo, x: [[texto, destacado], ...], r: referência }.
// Tipos: p parágrafo, h tópico, l item de lista, v versículo.
// Nunca guardamos HTML: na volta, tudo entra como texto puro.
export const semAcento = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export const protegido = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const textoDe = blocos => blocos.map(b => `${b.r ? `${b.r} ` : ""}${b.x.map(p => p[0]).join("")}`).join("\n");

// o destaque é reconhecido por esta cor exata; a cor que aparece na tela vem do estilo.css
export const AMARELO = "rgb(255, 227, 138)";
const BLOCO = /^(P|DIV|H[1-6]|LI|UL|OL)$/;
const tipoDe = nome => /^H/.test(nome) ? "h" : nome === "LI" ? "l" : "p";

export function lerBlocos(raiz) {
  const saida = [];
  let atual = null;
  const comecar = t => { atual = { t, x: [] }; saida.push(atual); };
  const juntar = (texto, marca) => {
    const fim = atual.x.at(-1);
    if (fim && fim[1] === marca) fim[0] += texto; else atual.x.push([texto, marca]);
  };
  const andar = (no, marca) => {
    for (const f of no.childNodes) {
      if (f.nodeType === 3) {
        const v = f.data.replace(/\u00a0/g, " ");
        if (!atual) { if (!v.trim()) continue; comecar("p"); }
        if (v) juntar(v, marca);
      } else if (f.nodeType !== 1) continue;
      else if (f.dataset.versiculo) { saida.push({ t: "v", r: f.dataset.versiculo, x: [[f.lastChild.textContent, 0]], ...(f.dataset.traducao ? { o: f.dataset.traducao } : {}) }); atual = null; }
      else if (f.nodeName === "BR") { if (atual?.x.length) comecar(atual.t); }
      else if (BLOCO.test(f.nodeName)) { comecar(tipoDe(f.nodeName)); andar(f, marca); atual = null; }
      else andar(f, f.style.backgroundColor ? +(f.style.backgroundColor === AMARELO) : marca);
    }
  };
  andar(raiz, 0);
  return saida.filter(b => b.t === "v" || b.x.some(p => p[0].trim()));
}

// de qual tradução veio o versículo
export const TRADUCOES = { NBV: "NBV", MSG: "A Mensagem" };
export function criarVersiculo(referencia, texto, traducao) {
  const d = document.createElement("div"), b = document.createElement("b"), s = document.createElement("span");
  d.className = "versiculo";
  d.contentEditable = "false";
  d.dataset.versiculo = b.textContent = referencia;
  s.textContent = texto;
  if (TRADUCOES[traducao]) {
    const i = document.createElement("i");
    d.dataset.traducao = traducao;
    i.textContent = TRADUCOES[traducao];
    b.append(i);
  }
  d.append(b, s);
  return d;
}
export function paragrafoVazio() {
  const p = document.createElement("p");
  p.append(document.createElement("br"));
  return p;
}

export function montarBlocos(raiz, blocos) {
  raiz.replaceChildren();
  let ul = null;
  for (const b of blocos) {
    // linha livre antes do versículo quando não há onde pôr o cursor
    if (b.t === "v" && (!raiz.lastElementChild || raiz.lastElementChild.dataset.versiculo)) raiz.append(paragrafoVazio());
    if (b.t === "v") { raiz.append(criarVersiculo(b.r, b.x.map(p => p[0]).join(""), b.o)); ul = null; continue; }
    const el = document.createElement({ h: "h2", l: "li" }[b.t] || "p");
    for (const [texto, marca] of b.x) {
      if (!marca) { el.append(texto); continue; }
      const s = document.createElement("span");
      s.style.backgroundColor = AMARELO;
      s.textContent = texto;
      el.append(s);
    }
    if (b.t === "l") { if (!ul) raiz.append(ul = document.createElement("ul")); ul.append(el); }
    else { raiz.append(el); ul = null; }
  }
  if (!raiz.lastElementChild || raiz.lastElementChild.dataset.versiculo) raiz.append(paragrafoVazio());
}

// O estudo é guardado em blocos simples: { t: tipo, x: [[texto, marca], ...], r: referência }.
// Marca: 0 nada; 1 a 4 cor do destaque; 11 a 14 cor de um sinal (● bolinha ou ➜ seta).
// Tipos: p parágrafo, h tópico, l item de lista, v versículo.
// Nunca guardamos HTML: na volta, tudo entra como texto puro.
export const semAcento = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export const protegido = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const textoDe = blocos => blocos.map(b => `${b.r ? `${b.r} ` : ""}${b.x.map(p => p[0]).join("")}`).join("\n");

// o destaque é reconhecido por estas cores exatas; a cor que aparece na tela vem do estilo.css
export const CORES = ["transparent", "rgb(255, 227, 138)", "rgb(191, 232, 201)", "rgb(191, 223, 251)", "rgb(251, 203, 221)"];
export const NOMES = ["", "amarelo", "verde", "azul", "vermelho"];
export const ehSinal = marca => marca > 10;
export const marcaValida = (texto, m) => Number.isInteger(m) && (m >= 1 && m <= 4 || m >= 11 && m <= 14 && /^[●➜]+$/.test(texto)) ? m : 0;
export const htmlSinal = (s, marca, solto = "") => `<i class="sinal${s === "➜" ? " seta" : ""}" data-sinal="${marca}"${solto}>${s}</i>`;
// ✅ ☑️ ✔️ são emojis comuns, guardados como texto; também valem quando vêm do teclado
export const VISTO = /[\u2705\u2611\u2714]/;
export const classeDoSinal = x => {
  const p = x.find(p => p[0].trim());
  return ehSinal(p?.[1]) ? "com-sinal" : p && VISTO.test(p[0].trim()[0]) ? "com-sinal com-visto" : "";
};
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
      else if (f.dataset.sinal) {
        const [s, ...resto] = f.textContent, m = marcaValida(s, +f.dataset.sinal);
        if (!atual) comecar("p");
        if (s) juntar(s, m);
        if (resto.length) juntar(resto.join(""), marca); // letra que o teclado pôs dentro do sinal
      }
      else if (f.dataset.versiculo) { saida.push({ t: "v", r: f.dataset.versiculo, x: [[f.lastChild.textContent, 0]], ...(f.dataset.traducao ? { o: f.dataset.traducao } : {}) }); atual = null; }
      else if (f.nodeName === "BR") { if (atual?.x.length) comecar(atual.t); }
      else if (BLOCO.test(f.nodeName)) { comecar(tipoDe(f.nodeName)); andar(f, marca); atual = null; }
      else andar(f, f.style.backgroundColor ? Math.max(0, CORES.indexOf(f.style.backgroundColor)) : marca);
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
      if (ehSinal(marca)) { el.insertAdjacentHTML("beforeend", [...texto].map(s => htmlSinal(s, marca, ' contenteditable="false"')).join("")); continue; }
      const s = document.createElement("span");
      s.style.backgroundColor = CORES[marca];
      s.textContent = texto;
      el.append(s);
    }
    if (b.t === "p" && classeDoSinal(b.x)) el.className = classeDoSinal(b.x);
    if (b.t === "l") { if (!ul) raiz.append(ul = document.createElement("ul")); ul.append(el); }
    else { raiz.append(el); ul = null; }
  }
  if (!raiz.lastElementChild || raiz.lastElementChild.dataset.versiculo) raiz.append(paragrafoVazio());
}

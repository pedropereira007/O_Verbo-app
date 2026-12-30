// Botões que ficam junto do texto do estudo.
import { AMARELO, criarVersiculo, paragrafoVazio } from "./texto.js";

const campo = () => document.querySelector("#texto");
let ultima = null;

const dentro = no => { const c = campo(); return !!c && c.contains(no); };
const acima = seletor => {
  const s = getSelection();
  const n = s.anchorNode && dentro(s.anchorNode) ? s.anchorNode : null;
  const el = (n?.nodeType === 1 ? n : n?.parentElement)?.closest(seletor);
  return el && el !== campo() && dentro(el) ? el : null;
};

export function esquecer() { ultima = null; }
export function voltarAoTexto() {
  const c = campo(), s = getSelection();
  c.focus();
  s.removeAllRanges();
  if (ultima && dentro(ultima.startContainer)) return s.addRange(ultima);
  const r = document.createRange();
  r.selectNodeContents(c.lastElementChild?.dataset.versiculo ? c : c.lastElementChild || c);
  r.collapse(false);
  s.addRange(r);
}

export function topico() {
  voltarAoTexto();
  const era = acima("h1,h2,h3");
  if (acima("li")) document.execCommand("insertUnorderedList");
  document.execCommand("formatBlock", false, era ? "<p>" : "<h2>");
}
export function lista() {
  voltarAoTexto();
  if (acima("h1,h2,h3")) document.execCommand("formatBlock", false, "<p>");
  document.execCommand("insertUnorderedList");
}
// devolve false se não havia nada selecionado
export function destacar() {
  voltarAoTexto();
  if (getSelection().isCollapsed) return false;
  const r = getSelection().getRangeAt(0);
  const pedacos = [], anda = document.createTreeWalker(campo(), NodeFilter.SHOW_TEXT);
  while (anda.nextNode()) {
    const n = anda.currentNode;
    if (!r.intersectsNode(n) || n.parentElement.closest("[data-versiculo]")) continue;
    const de = n === r.startContainer ? r.startOffset : 0, ate = n === r.endContainer ? r.endOffset : n.length;
    if (n.data.slice(de, ate).trim()) pedacos.push(n);
  }
  if (!pedacos.length) return false;
  const marcado = n => n.parentElement.closest("span[style]")?.style.backgroundColor === AMARELO;
  document.execCommand("styleWithCSS", false, true);
  document.execCommand("hiliteColor", false, pedacos.every(marcado) ? "transparent" : AMARELO);
  return true;
}

export function porVersiculo(referencia, texto, traducao) {
  voltarAoTexto();
  const c = campo(), novo = criarVersiculo(referencia, texto, traducao);
  let bloco = getSelection().anchorNode;
  while (bloco && bloco !== c && bloco.parentNode !== c) bloco = bloco.parentNode;
  if (!bloco || bloco === c) c.append(novo);
  else if (bloco.nodeName === "P" && !bloco.textContent.trim()) bloco.replaceWith(novo);
  else bloco.after(novo);
  // sempre uma linha livre depois, para o texto novo não entrar no que já existia
  const depois = novo.nextElementSibling;
  if (depois?.nodeName !== "P" || depois.textContent.trim()) novo.after(paragrafoVazio());
  const r = document.createRange();
  r.setStart(novo.nextElementSibling, 0);
  getSelection().removeAllRanges();
  getSelection().addRange(r);
}

// guarda onde o cursor estava e acende os botões
document.addEventListener("selectionchange", () => {
  const s = getSelection();
  if (!s.rangeCount || !dentro(s.anchorNode)) return;
  ultima = s.getRangeAt(0).cloneRange();
  const acender = (acao, sim) => document.querySelector(`#barra [data-acao="${acao}"]`)?.setAttribute("aria-pressed", sim);
  acender("topico", !!acima("h1,h2,h3"));
  acender("lista", !!acima("li"));
});
// tocar num botão não pode tirar o cursor do texto
document.addEventListener("pointerdown", ev => { if (ev.target.closest("#barra, #ouvir")) ev.preventDefault(); });
document.addEventListener("mousedown", ev => { if (ev.target.closest("#barra, #ouvir")) ev.preventDefault(); });

// no celular, a barra sobe junto com o teclado
const vv = window.visualViewport;
const subir = () => document.documentElement.style.setProperty("--teclado", `${Math.max(0, Math.round(innerHeight - vv.height - vv.offsetTop))}px`);
if (vv) { vv.addEventListener("resize", subir); vv.addEventListener("scroll", subir); }

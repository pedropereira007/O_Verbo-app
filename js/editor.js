// Botões que ficam junto do texto do estudo.
import { CORES, VISTO, htmlSinal, criarVersiculo, paragrafoVazio } from "./texto.js";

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
// pinta a frase; a mesma cor outra vez, ou a cor 0, tira. Devolve false se não havia nada selecionado
export function destacar(cor) {
  voltarAoTexto();
  if (getSelection().isCollapsed) return false;
  const r = getSelection().getRangeAt(0);
  const pedacos = [], anda = document.createTreeWalker(campo(), NodeFilter.SHOW_TEXT);
  while (anda.nextNode()) {
    const n = anda.currentNode;
    if (!r.intersectsNode(n) || n.parentElement.closest("[data-versiculo], [data-sinal]")) continue;
    const de = n === r.startContainer ? r.startOffset : 0, ate = n === r.endContainer ? r.endOffset : n.length;
    if (n.data.slice(de, ate).trim()) pedacos.push(n);
  }
  if (!pedacos.length) return false;
  const marcado = n => n.parentElement.closest("span[style]")?.style.backgroundColor === CORES[cor];
  document.execCommand("styleWithCSS", false, true);
  document.execCommand("hiliteColor", false, pedacos.every(marcado) ? "transparent" : CORES[cor]);
  return true;
}

// bolinha ou seta colorida, ou o emoji de visto (sem marca), onde está o cursor
export function porSinal(sinal, marca) {
  voltarAoTexto();
  const c = campo(), r = getSelection().getRangeAt(0).cloneRange();
  r.collapse(true); // com uma frase marcada, o sinal vai na frente dela, sem apagar
  if (r.startContainer === c) { // o cursor está entre as linhas: usa a linha seguinte ou abre uma
    const perto = c.childNodes[r.startOffset];
    let alvo = perto?.nodeName === "UL" ? perto.firstElementChild : perto?.nodeType === 1 && !perto.dataset.versiculo ? perto : null;
    if (!alvo) c.insertBefore(alvo = paragrafoVazio(), perto || null);
    r.setStart(alvo, 0); r.collapse(true);
  }
  // na ponta de uma frase pintada, o sinal fica do lado de fora da cor
  const cor = (r.startContainer.nodeType === 3 ? r.startContainer.parentElement : r.startContainer).closest("span[style]");
  if (cor && dentro(cor)) {
    const antes = document.createRange();
    antes.setStart(cor, 0); antes.setEnd(r.startContainer, r.startOffset);
    if (!antes.toString()) r.setStartBefore(cor); else if (antes.toString() === cor.textContent) r.setStartAfter(cor);
    r.collapse(true);
  }
  const caixa = document.createElement("template"), espaco = document.createTextNode("\u00a0");
  caixa.innerHTML = marca ? htmlSinal(sinal, marca, ' contenteditable="false"') : sinal;
  r.insertNode(espaco);
  r.insertNode(caixa.content.firstChild);
  if (espaco.nextSibling?.nodeName === "BR" && !espaco.nextSibling.nextSibling) espaco.nextSibling.remove();
  getSelection().collapse(espaco, 1);
  const p = acima("p"), primeiro = p && [...p.childNodes].find(n => n.textContent.trim());
  const visto = VISTO.test(primeiro?.textContent.trim()[0]);
  p?.classList.toggle("com-sinal", visto || !!primeiro?.dataset?.sinal);
  p?.classList.toggle("com-visto", visto);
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
const NAO_TIRA = "#barra, #ouvir, .paleta, [data-acao=destacar]";
document.addEventListener("pointerdown", ev => { if (ev.target.closest(NAO_TIRA)) ev.preventDefault(); });
document.addEventListener("mousedown", ev => { if (ev.target.closest(NAO_TIRA)) ev.preventDefault(); });

// no celular, a barra sobe junto com o teclado
const vv = window.visualViewport;
const subir = () => document.documentElement.style.setProperty("--teclado", `${Math.max(0, Math.round(innerHeight - vv.height - vv.offsetTop))}px`);
if (vv) { vv.addEventListener("resize", subir); vv.addEventListener("scroll", subir); }

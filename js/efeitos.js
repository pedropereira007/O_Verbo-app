// Movimentos do app: o + que se arrasta, puxar para atualizar e a entrada dos quadros.
const parado = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
const largo = () => matchMedia("(min-width:900px)").matches; // no computador o + é um botão fixo do menu

// ---- o + mora na barra (ponta direita ou esquerda) ou flutua num canto de cima: b/t = baixo ou topo, d/e = direita ou esquerda
let canto = "bd";
try { const c = localStorage.getItem("verbo-canto"); if (["bd", "be", "td", "te"].includes(c)) canto = c; } catch { /* sem memória, fica na direita */ }
export function porNoCanto(leque) {
  leque.classList.toggle("alto", canto[0] === "t");
  leque.classList.toggle("esq", canto[1] === "e");
}
/** Os ouvintes ficam no menu, que não é refeito a cada tela. */
export function arrastarMais(menu, fechar) {
  let inicio = null, movendo = false, arrastou = false;
  const prender = (v, max) => Math.max(6, Math.min(v, max - 50));
  menu.addEventListener("pointerdown", ev => {
    const botao = ev.target.closest(".novo");
    if (!botao || largo() || ev.button) return;
    const r = botao.getBoundingClientRect();
    inicio = { botao, x: ev.clientX, y: ev.clientY, left: r.left, top: r.top };
    movendo = arrastou = false;
    try { botao.setPointerCapture(ev.pointerId); } catch { /* o dedo já saiu */ }
  });
  menu.addEventListener("pointermove", ev => {
    if (!inicio) return;
    const dx = ev.clientX - inicio.x, dy = ev.clientY - inicio.y;
    if (!movendo && Math.hypot(dx, dy) < 8) return;
    if (!movendo) { movendo = true; fechar(); inicio.botao.parentElement.classList.add("movendo"); }
    inicio.botao.style.left = `${prender(inicio.left + dx, innerWidth)}px`;
    inicio.botao.style.top = `${prender(inicio.top + dy, innerHeight)}px`;
  });
  const soltar = () => {
    const botao = inicio?.botao;
    inicio = null;
    if (!movendo) return;
    movendo = false; arrastou = true;
    setTimeout(() => { arrastou = false; }, 60);
    const antes = botao.getBoundingClientRect(), leque = botao.parentElement;
    canto = (antes.top + antes.height / 2 < innerHeight / 2 ? "t" : "b") + (antes.left + antes.width / 2 < innerWidth / 2 ? "e" : "d");
    try { localStorage.setItem("verbo-canto", canto); } catch { /* vale só até fechar */ }
    botao.removeAttribute("style");
    leque.classList.remove("movendo");
    porNoCanto(leque);
    if (parado()) return;
    const depois = botao.getBoundingClientRect();
    const dx = antes.left + antes.width / 2 - depois.left - depois.width / 2, dy = antes.top + antes.height / 2 - depois.top - depois.height / 2;
    botao.animate([{ translate: `${dx}px ${dy}px`, scale: 1.2 }, { translate: "0px 0px", scale: 1 }], { duration: 450, easing: "cubic-bezier(.3,1.4,.5,1)" });
  };
  menu.addEventListener("pointerup", soltar);
  menu.addEventListener("pointercancel", soltar);
  // soltar depois de arrastar não abre as opções
  menu.addEventListener("click", ev => { if (arrastou) { arrastou = false; ev.stopPropagation(); ev.preventDefault(); } }, true);
}

// ---- puxar para baixo, no alto da tela
const PUXAO = 70;
export function puxarParaAtualizar(pode, atualizar) {
  const roda = Object.assign(document.createElement("div"), { className: "puxar", innerHTML: "<i></i>" });
  roda.setAttribute("aria-hidden", "true");
  document.body.append(roda);
  let toque = null, girando = false;
  const mostrar = d => {
    roda.style.translate = `0 ${d}px`;
    roda.style.opacity = Math.min(1, d / PUXAO);
    roda.firstChild.style.rotate = `${d * 4}deg`;
  };
  document.addEventListener("touchstart", ev => {
    toque = null;
    if (girando || largo() || ev.touches.length > 1 || scrollY > 0 || ev.target.closest(".novo, input, textarea") || !pode()) return;
    toque = { x: ev.touches[0].clientX, y: ev.touches[0].clientY, d: 0 };
  }, { passive: true });
  document.addEventListener("touchmove", ev => {
    if (!toque) return;
    const dx = ev.touches[0].clientX - toque.x, dy = ev.touches[0].clientY - toque.y;
    toque.d = ev.touches.length > 1 || dy <= 0 || Math.abs(dx) > dy || scrollY > 0 ? 0 : Math.min(110, dy / 2);
    mostrar(toque.d);
  }, { passive: true });
  document.addEventListener("touchend", async () => {
    const d = toque?.d || 0;
    if (!toque) return;
    toque = null;
    if (d < PUXAO) return mostrar(0);
    girando = true;
    mostrar(PUXAO);
    roda.classList.add("girando");
    try { await atualizar(); }
    finally { roda.classList.remove("girando"); mostrar(0); girando = false; }
  });
  document.addEventListener("touchcancel", () => { if (toque) { toque = null; mostrar(0); } });
}

// ---- os quadros entram só na troca de tela, não a cada vez que algo é salvo
let espera;
export function entrar() { clearTimeout(espera); document.body.classList.add("entrando"); }
export function entrou() { clearTimeout(espera); espera = setTimeout(() => document.body.classList.remove("entrando"), 450); }

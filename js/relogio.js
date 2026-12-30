// Relógio da ministração. Conta pela hora do aparelho, então não atrasa se a tela apagar,
// e continua de onde estava se a pessoa sair da tela e voltar.
const CHAVE = "verbo-relogio";
let estado = null, pintar = null, tique = 0, trava = null;

const lembrar = () => { try { sessionStorage.setItem(CHAVE, JSON.stringify(estado)); } catch { /* só não sobrevive a recarregar */ } };
export const resta = () => estado.fim ? estado.fim - Date.now() : estado.resta;
export const correndo = () => !!estado?.fim;
export const usado = () => resta() < estado.total;

export function abrir(chave, minutos, aoMudar) {
  if (!estado) try { estado = JSON.parse(sessionStorage.getItem(CHAVE)); } catch { /* começa do zero */ }
  const total = minutos * 60000;
  if (estado?.chave !== chave || estado.total !== total) estado = { chave, total, resta: total, fim: 0 };
  pintar = aoMudar;
  clearInterval(tique);
  tique = setInterval(() => { if (estado.fim) pintar(); }, 250);
  acordado();
  pintar();
}
export function sair() { clearInterval(tique); pintar = null; acordado(); }
export function tocar() {
  estado = estado.fim ? { ...estado, resta: resta(), fim: 0 } : { ...estado, fim: Date.now() + estado.resta };
  lembrar(); acordado(); pintar();
}
export function recomecar() { estado = { ...estado, resta: estado.total, fim: 0 }; lembrar(); acordado(); pintar(); }

// depois do fim, mostra quanto passou: +0:12
export function mostrador(ms) {
  const s = ms >= 0 ? Math.ceil(ms / 1000) : Math.floor(-ms / 1000);
  return `${ms < 0 && s ? "+" : ""}${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

// pede para a tela não apagar enquanto o relógio corre
async function acordado() {
  const quer = !!pintar && correndo() && !document.hidden;
  if (!quer) { trava?.release().catch(() => {}); trava = null; return; }
  if (trava || !navigator.wakeLock) return;
  try {
    const nova = await navigator.wakeLock.request("screen");
    nova.addEventListener("release", () => { if (trava === nova) trava = null; });
    if (pintar && correndo()) trava = nova; else nova.release();
  } catch { /* o aparelho não deixou: segue sem isso */ }
}
document.addEventListener("visibilitychange", () => { acordado(); if (!document.hidden) pintar?.(); });

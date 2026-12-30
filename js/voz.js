// Fala vira texto pelo reconhecimento de voz do próprio navegador.
// O Verbo não grava nem guarda áudio, mas o navegador pode enviar a voz para a empresa que o faz.
const Reconhecedor = () => window.SpeechRecognition || window.webkitSpeechRecognition;
export const existe = () => !!Reconhecedor();

const SILENCIO = 45000; // para sozinho depois deste tempo sem fala
const ERROS = {
  "not-allowed": "O microfone está bloqueado. Libere nas configurações do navegador.",
  "service-not-allowed": "Este aparelho não liberou a voz para o app. Use o microfone do teclado.",
  "audio-capture": "Não encontrei um microfone neste aparelho.",
  "network": "Não consegui falar com o serviço de voz. Confira a internet ou use o microfone do teclado.",
  "language-not-supported": "Este navegador não entende português por voz. Use o microfone do teclado.",
};

let rec = null, quer = false, solto = "", ouvidos = 0, relogio = 0, vazias = 0, avisos = null;
export const ouvindo = () => quer;

const contarSilencio = () => { clearTimeout(relogio); relogio = setTimeout(() => parar("Parei de ouvir, porque ficou em silêncio."), SILENCIO); };
const entregar = t => { if (t.trim()) avisos?.texto(t.trim()); };

// avisos: { texto(frase pronta), previa(o que está sendo ouvido), estado(ligado, recado) }
export function comecar(novos) {
  if (quer) return;
  largar();
  avisos = novos; quer = true; vazias = 0;
  contarSilencio();
  ligar();
  if (quer) avisos.estado(true);
}

function ligar() {
  const r = rec = new (Reconhecedor())(), inicio = Date.now();
  let houve = false, erro = "";
  solto = ""; ouvidos = 0;
  r.lang = "pt-BR";
  r.interimResults = true;
  // no celular, uma frase por vez: o modo contínuo repete palavras em alguns aparelhos
  r.continuous = !matchMedia("(pointer:coarse)").matches;
  r.onresult = ev => {
    if (r !== rec) return;
    houve = true; vazias = 0;
    if (quer) contarSilencio();
    solto = "";
    for (let i = ouvidos; i < ev.results.length; i++) {
      const frase = ev.results[i][0].transcript;
      if (ev.results[i].isFinal && !solto) { ouvidos = i + 1; entregar(frase); } else solto += frase;
    }
    avisos.previa(solto.trim());
  };
  r.onerror = ev => { erro = ev.error; };
  r.onend = () => {
    if (r !== rec) return;
    // alguns navegadores terminam sem confirmar a última frase
    entregar(solto); solto = ""; avisos.previa("");
    if (ERROS[erro]) return terminar(ERROS[erro]);
    if (!quer) return terminar();
    // o navegador encerra sozinho nas pausas: liga de novo, sem insistir se ele estiver recusando
    if (!houve && Date.now() - inicio < 1000 && ++vazias >= 3) return terminar("O microfone não ficou ligado. Tente de novo ou use o microfone do teclado.");
    setTimeout(() => { if (quer && r === rec) ligar(); }, 250);
  };
  try { r.start(); } catch { terminar("Não consegui ligar o microfone. Tente de novo."); }
}

function terminar(recado = "") {
  clearTimeout(relogio);
  quer = false; rec = null;
  const a = avisos; avisos = null;
  a?.estado(false, recado);
}

// espera a última frase chegar antes de encerrar
export function parar(recado = "") {
  if (!quer) return;
  quer = false;
  clearTimeout(relogio);
  const r = rec, a = avisos;
  a.estado(false, recado);
  if (recado) avisos = { ...a, estado() {} };
  try { r.stop(); } catch { terminar(); }
  setTimeout(() => { if (r === rec) largar(); }, 3000);
}

// ao sair da tela: aproveita o que já foi ouvido e desliga na hora
export function largar() {
  if (!rec) return;
  const r = rec;
  entregar(solto); solto = "";
  rec = null;
  r.onresult = r.onerror = r.onend = null;
  try { r.abort(); } catch { /* já estava desligado */ }
  terminar();
}

// junta a frase ao texto: espaço e letra maiúscula conforme o que vem antes
export function encaixar(antes, frase, depois) {
  const comeco = !antes.trim() || /[.!?…]["”']?\s*$|\n\s*$/.test(antes);
  const f = comeco ? frase.charAt(0).toUpperCase() + frase.slice(1) : frase;
  return `${antes && !/\s$/.test(antes) ? " " : ""}${f}${depois && !/^[\s.,;:!?]/.test(depois) ? " " : ""}`;
}

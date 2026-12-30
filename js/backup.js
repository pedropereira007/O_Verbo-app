// Cópia de segurança em um arquivo .json, que o próprio app restaura.
import { tempoValido } from "./guia.js";
import { TRADUCOES } from "./texto.js";
const texto = (v, max = 1e6) => typeof v === "string" ? v.slice(0, max) : "";
const data = v => Number.isFinite(v) && v > 0 ? v : Date.now();

const limparBlocos = v => (Array.isArray(v) ? v : []).filter(b => b && ["p", "h", "l", "v"].includes(b.t) && Array.isArray(b.x)).map(b => ({
  // a ordem dos campos é a mesma de lerBlocos: guia.marcaDe compara os blocos como texto
  t: b.t, ...(b.t === "v" ? { r: texto(b.r, 80) } : {}), x: b.x.filter(p => Array.isArray(p) && typeof p[0] === "string").map(p => [p[0], p[1] ? 1 : 0]),
  ...(b.t === "v" && Object.hasOwn(TRADUCOES, b.o) ? { o: b.o } : {}) }));
function limparGuias(g) {
  const bons = Object.keys(g && typeof g === "object" ? g : {}).map(Number).filter(n => tempoValido(n) && Array.isArray(g[n]?.blocos)).map(n => [n, { blocos: limparBlocos(g[n].blocos), origem: Number(g[n].origem) || 0 }]);
  return bons.length ? { guias: Object.fromEntries(bons) } : {};
}

// o arquivo pode ter sido mexido: só entra o que tem o formato certo
function limpar(s) {
  if (!s || typeof s !== "object" || !/^[\w-]{1,64}$/.test(s.id)) return null;
  return { id: s.id, titulo: texto(s.titulo), base: texto(s.base), pronto: s.pronto === true, blocos: limparBlocos(s.blocos), guardado: true, ...limparGuias(s.guias),
    ...(s.fixado === true ? { fixado: true } : {}), ...(tempoValido(s.tempo) ? { tempo: s.tempo } : {}),
    etiquetas: (Array.isArray(s.etiquetas) ? s.etiquetas : []).filter(e => typeof e === "string" && e.trim()).map(e => e.slice(0, 40)),
    criado: data(s.criado), mudado: data(s.mudado) };
}

function limparNota(n) {
  if (!n || typeof n !== "object" || !/^[\w-]{1,64}$/.test(n.id)) return null;
  return { id: n.id, titulo: texto(n.titulo), texto: texto(n.texto), guardado: true, criado: data(n.criado), mudado: data(n.mudado) };
}

export function montar({ estudos, anotacoes }, agora = new Date()) {
  const p = n => String(n).padStart(2, "0");
  const nome = `Verbo backup ${agora.getFullYear()}-${p(agora.getMonth() + 1)}-${p(agora.getDate())} ${p(agora.getHours())}h${p(agora.getMinutes())}.json`;
  return new File([JSON.stringify({ app: "verbo", formato: 4, feito: agora.toISOString(), estudos, anotacoes }, null, 1)], nome, { type: "application/json" });
}

// no celular abre "Compartilhar" (Arquivos, e-mail…); no computador baixa o arquivo. Devolve false se a pessoa desistiu.
export async function entregar(arquivo) {
  if (matchMedia("(pointer:coarse)").matches && navigator.canShare?.({ files: [arquivo] })) {
    try { await navigator.share({ files: [arquivo] }); return true; }
    catch (erro) { if (erro.name === "AbortError") return false; }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(arquivo);
  a.download = arquivo.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  return true;
}

// compara com o que já existe: entra o que falta e o que é mais novo; nada é apagado
export function comparar(conteudo, atuais) {
  let lido;
  try { lido = JSON.parse(conteudo.replace(/^\uFEFF/, "")); } catch { throw new Error("Este arquivo não é um backup do Verbo."); }
  if (lido?.app !== "verbo" || !Array.isArray(lido.estudos)) throw new Error("Este arquivo não é um backup do Verbo.");
  if (lido.formato > 4) throw new Error("Este backup é de uma versão mais nova. Atualize o app primeiro.");
  const saida = { iguais: 0, ruins: 0 };
  // formato 1: só estudos; 2: com anotações; 3: com guias corrigidos; 4: com tempo escolhido e fixados
  for (const [gaveta, limpo] of [["estudos", limpar], ["anotacoes", limparNota]]) {
    const vieram = Array.isArray(lido[gaveta]) ? lido[gaveta] : [];
    const bons = new Map(vieram.map(limpo).filter(Boolean).map(s => [s.id, s]));
    const meus = new Map(atuais[gaveta].map(s => [s.id, s]));
    const novos = [], trocar = [];
    for (const s of bons.values()) {
      if (!meus.has(s.id)) novos.push(s);
      else if (s.mudado > meus.get(s.id).mudado) trocar.push(s);
    }
    saida[gaveta] = { novos, trocar };
    saida.iguais += bons.size - novos.length - trocar.length;
    saida.ruins += vieram.length - bons.size;
  }
  return saida;
}

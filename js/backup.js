// Cópia de segurança em um arquivo .json, que o próprio app restaura.
import { tempoValido } from "./guia.js";
import { TRADUCOES, marcaValida } from "./texto.js";
const texto = (v, max = 1e6) => typeof v === "string" ? v.slice(0, max) : "";
const data = v => Number.isFinite(v) && v > 0 ? v : Date.now();

const limparBlocos = v => (Array.isArray(v) ? v : []).filter(b => b && ["p", "h", "l", "v"].includes(b.t) && Array.isArray(b.x)).map(b => ({
  // a ordem dos campos é a mesma de lerBlocos: guia.marcaDe compara os blocos como texto
  t: b.t, ...(b.t === "v" ? { r: texto(b.r, 80) } : {}), x: b.x.filter(p => Array.isArray(p) && typeof p[0] === "string").map(p => [p[0], marcaValida(p[0], p[1])]),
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
  return new File([JSON.stringify({ app: "verbo", formato: 5, feito: agora.toISOString(), estudos, anotacoes }, null, 1)], nome, { type: "application/json" });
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

// o que a pessoa escreveu; pronto, fixado e tempo não contam como versão diferente
const escrito = (s, limpo) => { const x = limpo(s); return JSON.stringify([x.titulo, x.base, x.texto, x.blocos, x.etiquetas, x.guias]); };
// a versão mais antiga vira um item à parte. A identidade sai da data, para a mesma cópia não ser criada duas vezes
const idDaCopia = s => `${s.id.slice(0, 40)}-v${s.mudado}`;
export function copiaDe(s) {
  const d = new Date(s.mudado), ano = d.getFullYear() === new Date().getFullYear() ? {} : { year: "numeric" };
  const dia = d.toLocaleDateString("pt-BR", { day: "numeric", month: "short", ...ano }).replace(/ de |\./g, " ").replace(/ +/g, " ").trim();
  const { fixado, ...resto } = s;
  return { ...resto, id: idDaCopia(s), titulo: `${nomeDe(s)} (versão de ${dia})`, guardado: true };
}
export const nomeDe = s => (s.titulo.trim() || (s.texto || "").split("\n").map(x => x.trim()).find(Boolean) || "Sem título").slice(0, 80);

// compara com o que já existe, pela identidade e não pelo nome. Nada é apagado.
// novos: só existem no arquivo; trocar: o arquivo tem algo mais novo sem perder texto; conflitos: o texto está diferente nos dois
export function comparar(conteudo, atuais) {
  let lido;
  try { lido = JSON.parse(conteudo.replace(/^\uFEFF/, "")); } catch { throw new Error("Este arquivo não é do Verbo."); }
  if (lido?.app !== "verbo" || !Array.isArray(lido.estudos)) throw new Error("Este arquivo não é do Verbo.");
  if (lido.formato > 5) throw new Error("Este arquivo é de uma versão mais nova. Atualize o app primeiro.");
  const saida = { iguais: 0, ruins: 0 };
  // formato 1: só estudos; 2: com anotações; 3: com guias corrigidos; 4: com tempo escolhido e fixados; 5: com cores e sinais
  for (const [gaveta, limpo] of [["estudos", limpar], ["anotacoes", limparNota]]) {
    const vieram = Array.isArray(lido[gaveta]) ? lido[gaveta] : [];
    const bons = new Map(vieram.map(limpo).filter(Boolean).map(s => [s.id, s]));
    const meus = new Map(atuais[gaveta].map(s => [s.id, s]));
    const novos = [], trocar = [], conflitos = [];
    for (const veio of bons.values()) {
      const meu = meus.get(veio.id);
      if (!meu) { novos.push(veio); continue; }
      const s = meu.fixado ? { ...veio, fixado: true } : veio; // o alfinete daqui não se perde
      const velho = s.mudado > meu.mudado ? meu : s, copia = idDaCopia(velho);
      if (escrito(s, limpo) !== escrito(meu, limpo) && !meus.has(copia) && !bons.has(copia)) conflitos.push({ gaveta, meu, veio: s, velho });
      else if (s.mudado > meu.mudado) trocar.push(s);
    }
    saida[gaveta] = { novos, trocar, conflitos };
    saida.iguais += bons.size - novos.length - trocar.length - conflitos.length;
    saida.ruins += vieram.length - bons.size;
  }
  return saida;
}

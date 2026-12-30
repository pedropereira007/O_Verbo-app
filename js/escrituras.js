// A tela Bíblia: ler, pesquisar e ver os versículos que já estão nos estudos.
// O que é dos estudos não é guardado à parte: vem deles, então está sempre em dia.
import { LIVROS, ANTIGO, lerReferencia } from "./biblia.js";
import * as viva from "./viva.js";
import { icone } from "./icones.js";
import { semAcento, protegido as e, TRADUCOES } from "./texto.js";

export const filtro = { texto: "", quantos: 50 };

const lerVarias = base => base.split(/;|\s+e\s+/).map(s => lerReferencia(s) || lerReferencia(s.replace(/\s*[-–]\s*\d+\s*:\s*\d+\s*$/, ""))).filter(Boolean);

export function reunir(estudos) {
  const livros = new Map();
  const capitulo = ({ livro, capitulo: n }) => {
    if (!livros.has(livro)) livros.set(livro, new Map());
    const l = livros.get(livro);
    if (!l.has(n)) l.set(n, { versos: new Map(), estudos: new Map() });
    return l.get(n);
  };
  for (const s of estudos) {
    for (const r of lerVarias(s.base)) capitulo(r).estudos.set(s.id, s);
    for (const b of s.blocos) {
      const r = b.t === "v" && lerReferencia(b.r);
      if (!r) continue;
      const c = capitulo(r), texto = b.x.map(p => p[0]).join("");
      c.estudos.set(s.id, s);
      c.versos.set(`${r.texto}|${texto}`, { ref: r.texto, traducao: TRADUCOES[b.o] || "", numero: r.versos, texto, primeiro: parseInt(r.versos) || 0 });
    }
  }
  return new Map(LIVROS.filter(l => livros.has(l)).map(l => [l, new Map([...livros.get(l)].sort((a, b) => a[0] - b[0]))]));
}

const conta = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const cor = livro => ANTIGO.includes(livro) ? "antigo" : "novo";
const ordenados = c => [...c.versos.values()].sort((a, b) => a.primeiro - b.primeiro);


const lerEm = (livro, n, v) => `#/capitulo/${encodeURIComponent(livro)}/${n}${v ? `/${v}` : ""}`;
export const nomeDoCapitulo = (livro, n) => livro === "Salmos" ? `Salmo ${n}` : `${livro} ${n}`;

// os livros em grupos: [nome, quantos livros], na ordem da Bíblia
const GRUPOS = [["Pentateuco", 5], ["Livros históricos", 12], ["Livros poéticos", 5], ["Profetas maiores", 5], ["Profetas menores", 12],
  ["Evangelhos e Atos", 5], ["Cartas de Paulo", 13], ["Cartas gerais e Apocalipse", 9]];
// "item" desenha cada livro: link na tela Bíblia, botão na janela de trocar
function emGrupos(item) {
  let i = 0;
  return GRUPOS.map(([nome, n]) => {
    const livros = LIVROS.slice(i, i += n);
    const testamento = livros[0] === LIVROS[0] ? "Antigo Testamento" : livros[0] === LIVROS[ANTIGO.length] ? "Novo Testamento" : "";
    return `${testamento ? `<h2>${testamento}</h2>` : ""}<h3 class="${cor(livros[0])}">${nome}<small>${n}</small></h3><div class="lista-livros">${livros.map(item).join("")}</div>`;
  }).join("");
}
const linhaLivro = (l, caps, meus) => `${l}${meus.has(l) ? '<i role="img" aria-label="nos seus estudos"></i>' : ""}<small>${caps[LIVROS.indexOf(l)]}</small>`;
const linkLivro = (caps, meus) => l => `<a href="#/livro/${encodeURIComponent(l)}">${linhaLivro(l, caps, meus)}</a>`;
const grade = (livro, total, caps, atual) => `<div class="numeros">${Array.from({ length: total }, (_, i) => i + 1).map(n => `<a href="${lerEm(livro, n)}" ${caps?.has(n) ? 'class="estudado"' : ""} ${n === atual ? 'aria-current="true"' : ""} aria-label="${nomeDoCapitulo(livro, n)}${caps?.has(n) ? ", nos seus estudos" : ""}">${n}</a>`).join("")}</div>`;

// o que vai dentro da janela de trocar: os capítulos de um livro ou, sem livro, todos os livros
export async function escolha(livro, aberto, estudos) {
  const caps = await viva.quantos(), meus = reunir(estudos), total = caps[LIVROS.indexOf(livro)];
  return livro ? `<div class="topo-escolha"><h2>${livro}</h2><button type="button" data-livro="">Trocar livro</button></div>${grade(livro, total, meus.get(livro), livro === aberto.livro && aberto.n)}
      ${meus.has(livro) ? `<p>Em verde: capítulos que estão nos seus estudos.</p>` : ""}`
    : emGrupos(l => `<button type="button" data-livro="${l}" ${l === aberto.livro ? 'aria-current="true"' : ""}>${linhaLivro(l, caps, meus)}</button>`);
}

export const continuar = ultima => ultima ? `<a class="retomar" href="${lerEm(...ultima)}">${icone("livro")}<span>Continuar em <b>${nomeDoCapitulo(...ultima)}</b></span>${icone("voltar", "vira")}</a>` : "";

export async function resultados(estudos) {
  const busca = filtro.texto.trim();
  if (!busca) {
    return emGrupos(linkLivro(await viva.quantos(), reunir(estudos)));
  }
  // uma referência leva direto ao capítulo
  const r = lerReferencia(busca), cap = r && await viva.capitulo(r.livro, r.capitulo);
  if (r) {
    const achado = r.versos && await viva.buscar(r);
    if (!cap || achado?.problema) return `<p class="vazio">${e((achado || await viva.buscar(r)).problema)}</p>${cap ? `<a class="botao" href="${lerEm(r.livro, r.capitulo)}">Ler ${nomeDoCapitulo(r.livro, r.capitulo)}</a>` : ""}`;
    return `<a class="continuar" href="${lerEm(r.livro, r.capitulo, r.versos ? parseInt(r.versos) : 0)}">${icone("livro")}<span><small>Ler o capítulo</small><b>${nomeDoCapitulo(r.livro, r.capitulo)}</b></span></a>
      ${achado ? `<a class="versiculo parado" href="${lerEm(r.livro, r.capitulo, parseInt(r.versos))}"><b>${e(r.texto)}<i>NBV</i></b><span>${e(achado.texto)}</span></a>` : ""}`;
  }
  const n = semAcento(busca), nomes = LIVROS.filter(l => semAcento(l).includes(n));
  const versos = await viva.procurar(busca) || [], link = linkLivro(await viva.quantos(), reunir(estudos));
  return (nomes.length ? `<h2>Livros</h2><div class="lista-livros">${nomes.map(link).join("")}</div>` : "")
    + (versos.length ? `<h2>${conta(versos.length, "versículo", "versículos")}</h2>${versos.slice(0, filtro.quantos).map(v => `<a class="versiculo parado" href="${lerEm(v.livro, v.capitulo, v.verso)}"><b>${v.livro} ${v.capitulo}:${v.verso}</b><span>${v.partes.map(([t, m]) => m ? `<mark>${e(t)}</mark>` : e(t)).join("")}</span></a>`).join("")}` : "")
    + (versos.length > filtro.quantos ? `<button class="botao simples" data-acao="maisVersos">Mostrar mais</button>` : "")
    || `<p class="vazio">${n.length < 2 ? "Escreva mais um pouco para pesquisar." : "Nada encontrado na Bíblia com essas palavras."}</p>`;
}



const cabeca = (para, dica, nome, livro) => `<header><a class="so-icone" href="${para}" aria-label="${dica}">${icone("voltar")}</a><h1 class="${cor(livro)}">${e(nome)}</h1><i class="so-icone"></i></header>`;
const ondeAparece = c => [...c.estudos.values()].sort((a, b) => b.mudado - a.mudado).map(s => `<a href="#/estudo/${e(s.id)}">${icone("livro", s.pronto ? "certo" : "andando")}${e(s.titulo.trim() || "Sem título")}</a>`).join("");

export async function telaLivro(livro, estudos) {
  const caps = reunir(estudos).get(livro), total = (await viva.quantos())[LIVROS.indexOf(livro)];
  return `${cabeca("#/biblia", "Voltar para a Bíblia", livro, livro)}
    ${grade(livro, total, caps)}
    ${caps ? `<h2 class="separa">Nos seus estudos</h2>${[...caps].map(([n, c]) => `<section class="capitulo"><h2>${livro === "Salmos" ? "Salmo" : "Capítulo"} ${n}</h2>${ordenados(c).map(v => `<p><b>${e(v.numero || v.ref)}</b>${e(v.texto)}</p>`).join("")}
      <h3>Onde aparece</h3>${ondeAparece(c)}</section>`).join("")}` : ""}`;
}

export async function telaCapitulo(livro, n, estudos) {
  const versos = await viva.capitulo(livro, n);
  if (!versos) return null;
  const caps = await viva.quantos(), i = LIVROS.indexOf(livro), c = reunir(estudos).get(livro)?.get(n);
  const antes = n > 1 ? [livro, n - 1] : i ? [LIVROS[i - 1], caps[i - 1]] : null, depois = n < caps[i] ? [livro, n + 1] : LIVROS[i + 1] ? [LIVROS[i + 1], 1] : null;
  const seta = (para, dica, vira) => para ? `<a class="so-icone" href="${lerEm(...para)}" aria-label="${dica}: ${nomeDoCapitulo(...para)}">${icone("voltar", vira)}</a>` : `<i class="so-icone"></i>`;
  return `<h1 class="oculto">${nomeDoCapitulo(livro, n)}</h1><div class="ler"><button data-acao="trocarLivro" aria-label="${livro}. Trocar de livro">${livro}${icone("baixo")}</button><button data-acao="trocarCapitulo" aria-label="Capítulo ${n}. Trocar de capítulo">${n}${icone("baixo")}</button><u></u>${seta(antes, "Anterior")}${seta(depois, "Próximo", "vira")}</div>
    <p class="dica" id="dica-versos">Toque nos versículos que quer copiar ou levar a um estudo.</p>
    <div class="leitura">${versos.map((v, k) => `<p data-verso="${k + 1}" role="button" tabindex="0" aria-pressed="false"><b>${k + 1}</b><span>${e(v)}</span></p>`).join("")}</div>
    <div class="passar">${antes ? `<a href="${lerEm(...antes)}">${icone("voltar")}${nomeDoCapitulo(...antes)}</a>` : "<i></i>"}${depois ? `<a href="${lerEm(...depois)}">${nomeDoCapitulo(...depois)}${icone("voltar", "vira")}</a>` : "<i></i>"}</div>
    ${c ? `<section class="capitulo"><h3>Nos seus estudos</h3>${ondeAparece(c)}</section>` : ""}
    <a class="botao simples" data-mensagem="${nomeDoCapitulo(livro, n)}" href="${viva.siteMensagem({ livro, capitulo: n })}" target="_blank" rel="noopener noreferrer">Ler ${nomeDoCapitulo(livro, n)} em A Mensagem</a>
    <div id="escolhidos" hidden><b></b><button data-acao="copiarVersos">Copiar</button><button class="cheio" data-acao="levarVersos">Levar ao estudo</button><button class="so-icone" data-acao="soltarVersos" aria-label="Soltar os versículos">${icone("mais", "fecha")}</button></div>`;
}

// [11, 12, 14] vira "11-12,14"
export function juntarNumeros(lista) {
  const grupos = [];
  for (const n of [...lista].sort((a, b) => a - b)) { const g = grupos.at(-1); if (g && g[1] === n - 1) g[1] = n; else grupos.push([n, n]); }
  return grupos.map(([a, b]) => a === b ? a : `${a}-${b}`).join(",");
}

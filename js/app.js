import { todos, ler, gravar, gravarVarios, apagar } from "./guardar.js";
import { icone, iconeCheio } from "./icones.js";
import { semAcento, protegido as e, NOMES, htmlSinal, textoDe, lerBlocos, montarBlocos, criarVersiculo, paragrafoVazio } from "./texto.js";
import { lerReferencia, LIVROS } from "./biblia.js";
import * as editor from "./editor.js";
import * as escrituras from "./escrituras.js";
import * as guia from "./guia.js";
import * as relogio from "./relogio.js";
import * as voz from "./voz.js";
import * as viva from "./viva.js";
import * as backup from "./backup.js";
import * as efeitos from "./efeitos.js";
import { VERSAO } from "./versao.js";

const $ = s => document.querySelector(s);
const menu = $("#menu"), lista = $("#lista"), tela = $("#tela"), janela = $("#janela");
const filtro = { estudos: "", anotacoes: "", situacao: "todos" };
const lupa = { estudos: false, anotacoes: false, biblia: false }; // pesquisa aberta
const SITUACOES = [["todos", "Todos"], ["andamento", "Em andamento"], ["prontos", "Prontos"]];
let secao = "estudos"; // o que a lista mostra e onde o item aberto é guardado: "estudos" ou "anotacoes"
let volta = "#/estudos"; // para onde o estudo volta: a lista ou o livro da Bíblia
let atual = null, pendente = 0, fila = Promise.resolve();

const PAGINAS = [["estudos", "livro", "Estudos"], ["anotacoes", "nota", "Anotações"], ["biblia", "escritura", "Bíblia"], ["ajustes", "ajustes", "Ajustes"]];

// o topo é o mesmo em todas as telas: nome e, no canto, só o que muda o que se vê ali
const botaoTopo = (acao, desenho, nome, ligado) => `<button class="so-icone${ligado ? " ligado" : ""}" data-acao="${acao}" aria-label="${nome}">${icone(desenho)}</button>`;
const topo = (nome, botoes = "", total = "") => `<header class="alto"><div><h1>${nome}</h1>${total}</div>${botoes ? `<div class="icones">${botoes}</div>` : ""}</header>`;
const campoBusca = (id, valor, dica, nome) => `<label class="busca">${icone("busca")}<input id="${id}" type="search" value="${e(valor)}" placeholder="${dica}" aria-label="Pesquisar em ${nome}" autocomplete="off"></label>`;
const botaoDaLupa = (acao, aberta) => `<button class="so-icone${aberta ? " ligado" : ""}" data-acao="${acao}" aria-expanded="${aberta}" aria-label="${aberta ? "Fechar a pesquisa" : "Pesquisar"}">${icone(aberta ? "mais" : "busca", aberta ? "fecha" : "")}</button>`;
const etiquetaFiltro = (acao, nome) => `<button class="ativo" data-acao="${acao}" aria-label="Tirar o filtro ${nome}">${nome}${icone("mais", "fecha")}</button>`;

function avisar(texto, desfazer) {
  const a = $("#aviso");
  a.textContent = texto;
  if (desfazer) {
    const b = document.createElement("button");
    b.textContent = "Desfazer";
    b.addEventListener("click", () => { a.textContent = ""; desfazer(); });
    a.append(b);
  }
  clearTimeout(avisar.t);
  avisar.t = setTimeout(() => { a.textContent = ""; }, desfazer ? 10000 : 4000);
}

// ---- guardar: espera uma pausa na digitação e grava na ordem
const ehNota = () => secao === "anotacoes";
const vazio = s => !s.titulo.trim() && ("texto" in s ? !s.texto.trim() : !s.base.trim() && !s.blocos.length && !s.etiquetas.length);
const situacao = texto => { const s = $("#situacao"); if (!s) return; s.innerHTML = `<span>${texto}</span>`; s.classList.remove("quieto"); s.classList.toggle("salvo", texto === "Salvo"); s.classList.toggle("falhou", texto === "Não salvou"); };

function mudou() {
  if (!atual || !$("#titulo")) return;
  atual.titulo = $("#titulo").value;
  if (ehNota()) atual.texto = $("#nota").value;
  else { atual.base = $("#base").value; atual.blocos = lerBlocos($("#texto")); }
  marcarMudanca();
}
function marcarMudanca() {
  atual.mudado = Date.now();
  situacao("Salvando…");
  clearTimeout(pendente);
  pendente = setTimeout(salvar, 400);
}
function salvar() {
  clearTimeout(pendente);
  if (!pendente || !atual) return fila;
  pendente = 0;
  const copia = structuredClone(atual), gaveta = secao;
  if (vazio(copia) && !copia.guardado) { situacao(""); return fila; }
  if (!copia.guardado) navigator.storage?.persist?.().catch(() => {}); // pede ao navegador para não apagar os estudos sozinho
  copia.guardado = atual.guardado = true;
  fila = fila.then(() => gravar(copia, gaveta)).then(() => { if (!pendente) situacao("Salvo"); mostrarLista(); },
    () => { situacao("Não salvou"); avisar("Não consegui guardar. Copie seu texto antes de sair."); });
  return fila;
}
document.addEventListener("visibilitychange", () => { if (document.hidden) { voz.largar(); salvar(); } });
addEventListener("pagehide", salvar);

// ---- telas
// a bolha de vidro marca a tela aberta e desliza de um ícone para o outro
function mostrarMenu(pagina) {
  const antes = menu.querySelector(".bolha")?.getBoundingClientRect();
  menu.innerHTML = `<h1>O Verbo</h1>${PAGINAS.map(([id, i, nome]) =>
    `<a href="#/${id}" ${id === pagina ? 'aria-current="page"><span class="bolha"></span' : ""}><i>${id === pagina ? iconeCheio(i) : icone(i)}</i>${nome}${id === "ajustes" ? `<em class="sino" role="img" aria-label="Nova atualização">${icone("sino")}</em>` : ""}</a>`).join("")}
    <div class="leque"><div class="opcoes" role="group" aria-label="O que criar">${CRIAR.map(([rota, i, nome]) => `<a href="#/${rota}"><span>${nome}</span><i>${icone(i)}</i></a>`).join("")}</div>
    <button class="novo" data-acao="criar" aria-label="Criar" aria-expanded="false">${icone("mais")}<span>Novo</span></button></div>`;
  efeitos.porNoCanto(menu.querySelector(".leque"));
  const bolha = menu.querySelector(".bolha"), dx = antes?.width && bolha ? antes.left - bolha.getBoundingClientRect().left : 0;
  if (Math.abs(dx) < 2 || matchMedia("(prefers-reduced-motion:reduce)").matches) return;
  bolha.animate([
    { transform: `translateX(${dx}px)` },
    { transform: `translateX(${dx * .35}px) scale(1.3, .86)`, offset: .4 },
    { transform: `translateX(${dx * -.04}px) scale(.95, 1.07)`, offset: .75 },
    { transform: "none" }], { duration: 460, easing: "ease-out" });
}
// o + abre as opções em leque, como no Money
const CRIAR = [["novo", "livro", "Estudo"], ["novo/roteiro", "lista", "Estudo com roteiro"], ["nova", "nota", "Anotação"], ["nova/falar", "microfone", "Anotar falando"]];
function abrirLeque(sim) {
  const l = $(".leque");
  if (!l || l.classList.contains("aberto") === sim) return;
  l.classList.toggle("aberto", sim);
  l.querySelector(".novo").setAttribute("aria-expanded", sim);
  (sim ? l.querySelector(".opcoes a") : l.querySelector(".novo")).focus({ preventScroll: true });
}
document.addEventListener("keydown", ev => {
  if (ev.key === "Escape") { abrirLeque(false); abrirPaleta(false); }
  if ((ev.key === "Enter" || ev.key === " ") && ev.target.matches?.("[data-verso]")) { ev.preventDefault(); marcarVerso(ev.target); }
});

const chips = lista => lista.map(x => `<em>${e(x)}</em>`).join("");
// título, texto bíblico, começo do estudo e situação; o que se faz com ele fica nos três pontinhos
function cartao(s) {
  const nome = s.titulo.trim() || "Sem título", guias = Object.keys(s.guias || {});
  // a prévia é o texto; quando só há tópicos, mostra os nomes deles
  const linhas = topicos => textoDe(s.blocos.filter(b => (b.t === "h") === topicos)).split("\n").map(x => x.trim()).filter(Boolean);
  const previa = (linhas(false).join(" ") || linhas(true).join(" · ")).slice(0, 200);
  const d = new Date(s.mudado), perto = ["Hoje", "Ontem"].includes(grupoDaData(s.mudado));
  const quando = perto ? d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : d.toLocaleDateString("pt-BR", { day: "numeric", month: "short" }).replace(" de ", " ").replace(".", "");
  return `<div class="item"><a class="cartao" href="#/estudo/${e(s.id)}" ${s.id === atual?.id ? 'aria-current="true"' : ""}>
    <b>${s.fixado ? icone("fixar") : ""}${e(nome)}</b>${s.base.trim() ? `<small class="onde">${e(s.base.trim())}</small>` : ""}${previa ? `<small class="previa">${e(previa)}</small>` : ""}
    <span class="pe"><small class="${s.pronto ? "esta-pronto" : ""}">${s.pronto ? "Pronto" : "Em andamento"}</small><small>${quando}</small>${guias.length ? `<small>Guia de ${new Intl.ListFormat("pt-BR").format(guias)} min</small>` : ""}${chips(s.etiquetas)}</span></a>
    <button class="mais-acoes" data-opcoes="${e(s.id)}" aria-label="${e(`Opções: ${nome}`)}">${icone("pontos")}</button>
    ${s.pronto && s.blocos.length ? `<a class="ja" href="#/ministrar/${e(s.id)}/${tempoDe(s)}/lista">${icone("comecar")}Ministrar<small>${tempoDe(s)} min</small></a>` : ""}</div>`;
}
async function opcoesDoEstudo(botao) {
  const id = botao.dataset.opcoes, s = await ler(id);
  if (!s) return;
  const v = await escolherFiltro("Opções do estudo", [["fixar", s.fixado ? "Soltar do topo" : "Fixar no topo", "", "fixar"], ["pronto", s.pronto ? "Ainda em andamento" : "Marcar como pronto", "", "certo"], ["excluir", "Excluir", "", "lixeira"]], "", botao);
  if (v === "fixar") {
    await guardarAjuste(id, x => { if (s.fixado) delete x.fixado; else x.fixado = true; });
    avisar(s.fixado ? "Solto do topo" : "Fixado no topo");
  } else if (v === "pronto") {
    await guardarAjuste(id, x => { x.pronto = !s.pronto; });
    if (atual?.id === id && $('[role="switch"]')) marcarPronto();
    avisar(s.pronto ? "De volta para em andamento" : "Pronto para ministrar");
  } else if (v === "excluir") return void await excluirItem(atual?.id === id ? atual : s, "estudos");
  lista.querySelector(`[data-opcoes="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
}

// sem título, a primeira linha faz esse papel
// as anotações vêm em grupos por data, com o dia no lugar do ícone
function linhaNota(n) {
  const linhas = [n.titulo, ...n.texto.split("\n")].map(x => x.trim()).filter(Boolean), d = new Date(n.mudado);
  return `<a class="folha" href="#/anotacao/${e(n.id)}" ${n.id === atual?.id ? 'aria-current="true"' : ""}><time datetime="${d.toISOString()}"><b>${d.getDate()}</b>${d.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "")}</time>
    <span><b>${e((linhas[0] || "Sem título").slice(0, 120))}</b>${linhas[1] ? `<small>${e(linhas.slice(1).join(" ").slice(0, 200))}</small>` : ""}</span>${icone("voltar", "vira")}</a>`;
}
function grupoDaData(ms) {
  const d = new Date(ms), dias = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(ms).setHours(0, 0, 0, 0)) / 864e5);
  if (dias <= 0) return "Hoje";
  if (dias === 1) return "Ontem";
  if (dias <= 7) return "Últimos 7 dias";
  const mes = d.toLocaleDateString("pt-BR", { month: "long", ...(d.getFullYear() === new Date().getFullYear() ? {} : { year: "numeric" }) });
  return mes[0].toUpperCase() + mes.slice(1);
}
function emGruposDeData(itens, linha) {
  const grupos = new Map();
  for (const n of itens) { const g = n.fixado ? "Fixados" : grupoDaData(n.mudado); grupos.set(g, [...(grupos.get(g) || []), n]); }
  return [...grupos].map(([nome, ns]) => `<section class="ajuste"><h2>${nome}</h2><div>${ns.map(linha).join("")}</div></section>`).join("");
}
function dia(ms) {
  const d = new Date(ms), hora = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  const dias = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(ms).setHours(0, 0, 0, 0)) / 864e5);
  if (dias === 0 || dias === 1) return `${dias ? "Ontem" : "Hoje"}, ${hora}`;
  return d.toLocaleDateString("pt-BR", { day: "numeric", month: "long", ...(d.getFullYear() === new Date().getFullYear() ? {} : { year: "numeric" }) });
}

// os estudos aparecem em lista ou em grade; o aparelho lembra a escolha
const modelo = () => lembrar.ler("verbo-modelo") === "grade" ? "grade" : "lista";
// a janela do filtro abre por cima da tela, embaixo do botão, com o resto escurecido
// menu leve que sai do botão: cada opção é [valor, nome, observação ou quantidade]
async function escolherFiltro(titulo, opcoes, escolhido, botao = $(`[data-acao^="filtrar"]`)) {
  const r = botao.getBoundingClientRect(), largura = 236, x = r.right - largura >= 12 ? r.right - largura : Math.max(12, r.left);
  const espera = abrirJanela(opcoes.map(([v, n, q, desenho]) => `<button value="${v}" ${v === escolhido ? 'aria-current="true"' : ""}${v === "excluir" ? ' class="perigo"' : ""}><i>${desenho ? icone(desenho) : v === escolhido ? icone("certo") : ""}</i><span>${n}${q && typeof q === "string" ? `<small>${q}</small>` : ""}</span>${typeof q === "number" ? `<small>${q}</small>` : ""}</button>`).join(""));
  janela.classList.add("filtro");
  janela.setAttribute("aria-label", titulo);
  janela.style.cssText = `margin:${Math.round(r.bottom + 6)}px auto auto ${Math.round(x)}px;width:${largura}px;max-height:${Math.round(Math.max(150, innerHeight - r.bottom - 18))}px`;
  if (janela.scrollHeight > janela.clientHeight + 1 && r.top > innerHeight - r.bottom) { // perto do fim da tela, abre para cima do botão
    janela.style.maxHeight = `${Math.round(r.top - 18)}px`;
    janela.style.marginTop = `${Math.round(Math.max(12, r.top - 6 - janela.offsetHeight))}px`;
    janela.classList.add("acima");
  }
  janela.querySelector("[aria-current]")?.focus({ preventScroll: true });
  const v = await espera;
  janela.classList.remove("filtro", "acima");
  janela.removeAttribute("aria-label");
  janela.style.cssText = "";
  return v;
}
janela.addEventListener("click", ev => { if (ev.target === janela && (janela.classList.contains("filtro") || janela.classList.contains("troca"))) janela.close(); });
addEventListener("resize", () => { if (janela.open && janela.classList.contains("filtro")) janela.close(); }); // girar o aparelho tira o botão do lugar
function montarLista() {
  lista.dataset.modelo = modelo();
  lista.setAttribute("aria-label", ehNota() ? "Anotações" : "Estudos");
  lista.dataset.secao = secao;
  const nota = ehNota(), aberta = lupa[secao] || !!filtro[secao], grade = modelo() === "grade", situacao = SITUACOES.find(([v]) => v === filtro.situacao);
  const botaoLupa = botaoDaLupa("lupa", aberta);
  lista.innerHTML = topo(nota ? "Anotações" : "Estudos", nota ? botaoLupa
    : botaoTopo("modelo", grade ? "lista" : "grade", grade ? "Mostrar em lista" : "Mostrar em grade") + botaoLupa + botaoTopo("filtrar", "filtro", "Filtrar os estudos", filtro.situacao !== "todos"), `<p id="total"></p>`)
    + (aberta ? campoBusca("busca", filtro[secao], nota ? "Palavra ou assunto" : "Tema, palavra ou versículo", nota ? "Anotações" : "Estudos") : "")
    + (!nota && filtro.situacao !== "todos" ? etiquetaFiltro("limparFiltro", situacao[1]) : "") + `<div id="cartoes"></div>`;
}
// lembra do backup quando há algo novo sem cópia há mais dias que o escolhido em Ajustes (0 é nunca); "Depois" adia por 7
const DIA = 864e5;
const diasBackup = () => { const v = lembrar.ler("verbo-lembrar"); return ["0", "7", "30"].includes(v) ? Number(v) : 14; };
async function lembrete() {
  const dias = diasBackup();
  if (!dias) return "";
  const g = await tudoGuardado(), tudo = [...g.estudos, ...g.anotacoes];
  const ultimo = Date.parse(lembrar.ler("verbo-backup")) || 0, adiado = Number(lembrar.ler("verbo-lembrete")) || 0;
  if (Date.now() < adiado || (ultimo ? Date.now() - ultimo < dias * DIA : tudo.length < 3)) return "";
  const novos = tudo.filter(x => x.mudado > ultimo).length;
  return novos ? `<div class="lembrete"><p><b>${ultimo ? "Hora de um novo backup" : "Você ainda não fez backup"}</b>${conta(novos, "item está", "itens estão")} só neste aparelho.</p>
    <button data-acao="fazerBackup">Fazer backup</button><button data-acao="adiarBackup">Depois</button></div>` : "";
}
async function mostrarLista() {
  const qual = secao, nota = ehNota();
  const tudo = (await todos(qual)).sort((a, b) => !!b.fixado - !!a.fixado || b.mudado - a.mudado);
  const aviso = atual ? "" : await lembrete();
  if (qual !== secao) return; // mudou de tela enquanto lia
  if (lista.dataset.secao !== secao) montarLista();
  const palavras = semAcento(filtro[secao]).split(/\s+/).filter(Boolean);
  const textoTodo = s => semAcento((nota ? [s.titulo, s.texto] : [s.titulo, s.base, ...s.etiquetas, textoDe(s.blocos)]).join(" "));
  const achados = tudo.filter(s => (nota || filtro.situacao === "todos" || s.pronto === (filtro.situacao === "prontos")) && palavras.every(p => textoTodo(s).includes(p)));
  $("#total").textContent = !tudo.length ? "" : `${achados.length < tudo.length ? `${achados.length} de ` : ""}${nota ? conta(tudo.length, "anotação", "anotações") : conta(tudo.length, "estudo", "estudos")}`;
  $("#cartoes").innerHTML = (filtro[secao] ? "" : aviso) + ((nota ? emGruposDeData(achados, linhaNota) : modelo() === "grade" ? achados.map(cartao).join("") : emGruposDeData(achados, cartao)) || (tudo.length
    ? `<p class="vazio">${nota ? "Nenhuma anotação com essa busca." : filtro.estudos ? "Nenhum estudo com essa busca." : "Nenhum estudo aqui ainda."}</p>`
    : nota ? `<div class="vazio">${icone("nota")}<p>Guarde aqui ideias, frases do culto e o que quer pesquisar depois.</p><a class="botao" href="#/nova">Escrever anotação</a></div>`
      : `<div class="vazio">${icone("livro")}<p>Seu primeiro estudo começa aqui.</p><a class="botao" href="#/novo">Escrever estudo</a></div>`));
}

function mostrarNota(n) {
  atual = n;
  tela.innerHTML = `<header class="navega"><a class="voltar" href="#/anotacoes">${icone("voltar")}Anotações</a><b>${new Date(n.criado).getFullYear() === new Date().getFullYear() ? dia(n.criado) : new Date(n.criado).toLocaleDateString("pt-BR", { day: "numeric", month: "short", year: "numeric" }).replace(/ de |\./g, " ").replace(/ +/g, " ")}</b>
      <span id="situacao" role="status"${n.guardado ? ' class="salvo quieto"><span>Salvo</span>' : ">"}</span></header>
    <article class="ajuste papel"><div><input id="titulo" placeholder="Título" aria-label="Título (opcional)" autocomplete="off">
      <textarea id="nota" placeholder="Escreva sua anotação…" aria-label="Texto da anotação"></textarea></div></article>
    <section class="ajuste acoes"><div><button data-acao="virarEstudo"><i>${icone("livro")}</i><b>Virar estudo</b>${icone("voltar", "vira")}</button>
      <button class="apagar" data-acao="excluir"><i>${icone("lixeira")}</i><b>Excluir anotação</b></button></div></section>
    <button id="ouvir" data-acao="ouvir"></button>`;
  $("#titulo").value = n.titulo;
  $("#nota").value = n.texto;
  $("#nota").setSelectionRange(n.texto.length, n.texto.length); // a fala entra no fim, se ninguém tocar no texto
  pintarOuvir(false);
  crescer();
}

// ---- microfone: a frase pronta entra onde está o cursor
function pintarOuvir(ligado, previa = "") {
  const b = $("#ouvir");
  if (!b) return;
  if (b.getAttribute("aria-pressed") !== String(ligado)) {
    b.setAttribute("aria-pressed", ligado);
    b.innerHTML = `<i>${icone("microfone")}</i><span><b>${ligado ? "Ouvindo" : "Anotar falando"}</b><small></small></span>`;
  }
  b.querySelector("small").textContent = previa ? (previa.length > 90 ? `…${previa.slice(-88)}` : previa) : ligado ? "Fale normalmente. Toque para parar" : "Toque, fale e o app escreve";
}
function escreverFala(frase) {
  const c = $("#nota");
  if (!c) return;
  const de = c.selectionStart, ate = c.selectionEnd, noFim = ate === c.value.length;
  c.setRangeText(voz.encaixar(c.value.slice(0, de), frase, c.value.slice(ate)), de, ate, "end");
  crescer(); mudou();
  if (noFim) scrollTo(0, document.documentElement.scrollHeight);
}
async function ouvir() {
  if (voz.ouvindo()) return voz.parar();
  if (!voz.existe()) return avisar("Este navegador não escreve por voz. Use o microfone do teclado.");
  const alvo = atual;
  if (!lembrar.ler("verbo-voz")) {
    if (!await perguntar("Usar o microfone?", "Para transformar sua fala em texto, o navegador pode enviar o áudio para a empresa que o faz, como Google, Microsoft ou Apple. O Verbo não grava nem guarda o áudio.", "Usar o microfone", "")) return;
    lembrar.por("verbo-voz", "sim");
  }
  if (atual !== alvo || !$("#ouvir")) return;
  voz.comecar({ texto: escreverFala, previa: t => pintarOuvir(voz.ouvindo(), t), estado(ligado, recado) { pintarOuvir(ligado); if (recado) avisar(recado); } });
}
// o campo acompanha o tamanho do texto
function crescer() {
  const c = $("#nota");
  if (!c || CSS.supports("field-sizing", "content")) return;
  const y = scrollY;
  c.style.height = "auto";
  c.style.height = `${c.scrollHeight}px`;
  scrollTo(0, y);
}

const lados = noGuia => `<div class="lados"><button data-acao="ladoEstudo" aria-pressed="${!noGuia}">Estudo</button><button data-acao="ladoGuia" aria-pressed="${noGuia}">Guia</button></div>`;
// cada estudo lembra o tempo escolhido por último
const tempoDe = s => s.tempo || Number(Object.keys(s.guias || {})[0]) || 15;
// tempo e alfinete não contam como mudança no estudo: não alteram a ordem da lista nem a data
async function guardarAjuste(id, mudar) {
  await salvar();
  const s = atual?.id === id ? atual : await ler(id);
  if (!s) return;
  mudar(s);
  const copia = structuredClone(s);
  fila = fila.then(() => gravar(copia)).catch(() => avisar("Não consegui guardar essa mudança."));
  await fila;
  await mostrarLista();
}
async function janelaTempo() {
  const pedido = () => Number($("#t-min").value.trim());
  const espera = abrirJanela(`<h2>Tempo da palavra</h2><label>Quantos minutos?<input id="t-min" inputmode="numeric" autocomplete="off" maxlength="3" placeholder="20"></label>
    <button class="botao" value="sim">Usar este tempo</button><button class="botao simples" value="nao">Cancelar</button>`, () => guia.tempoValido(pedido()) ? "" : "Escreva um número de 1 a 180.");
  if (!guia.TEMPOS.includes(minutos)) $("#t-min").value = minutos;
  return await espera === "sim" ? pedido() : 0;
}
async function usarTempo(n) {
  const id = atual.id;
  if (n === minutos) return;
  await guardarAjuste(id, s => { s.tempo = n; });
  if (atual?.id === id) location.replace(`#/guia/${id}/${n}`);
}
const guiaDe = (s, min) => s.guias?.[min]?.blocos || guia.gerar(s.blocos, min);

// ---- guia: monta na hora a partir do estudo; só o que foi corrigido à mão fica guardado
let minutos = 15, corrigindo = false;
const barraDoEstudo = (noGuia, fim) => `<header class="navega"><a class="voltar" href="${e(volta)}">${icone("voltar")}<span>${volta === "#/estudos" ? "Estudos" : "Bíblia"}</span></a>${lados(noGuia)}${fim}</header>`;
function mostrarGuia(s, min) {
  atual = s; minutos = min; corrigindo = false;
  const feito = s.guias?.[min], blocos = guiaDe(s, min), ler = guia.leitura(s.blocos);
  const recado = feito && feito.origem !== guia.marcaDe(s.blocos)
    ? `<div class="recado"><p>O estudo mudou depois que você corrigiu este guia.</p><button data-acao="refazerGuia">Refazer do estudo</button><button data-acao="manterGuia">Manter assim</button></div>`
    : feito ? `<div class="recado calmo"><p>Guia corrigido por você.</p><button data-acao="refazerGuia">Refazer do estudo</button></div>`
    : blocos.length && ler < min / 2 ? `<p class="dica fora">Estudo curto para ${min} minutos: lido em voz alta, dá ${ler < 1 ? "menos de 1 minuto" : `cerca de ${conta(Math.round(ler), "minuto", "minutos")}`}.</p>` : "";
  tela.innerHTML = `${barraDoEstudo(true, `<div class="botoes">${blocos.length ? `<button class="so-icone" data-acao="corrigirGuia" aria-label="Corrigir este guia">${icone("lapis")}</button><button class="so-icone" data-acao="compartilharGuia" aria-label="Compartilhar este guia">${icone("compartilhar")}</button>` : ""}</div>`)}
    <section id="guia"><div class="ajuste"><div><button data-acao="escolherTempo" aria-haspopup="dialog"><i>${icone("relogio")}</i><b>Tempo da palavra</b><span>${min} min</span>${icone("escolher")}</button></div></div>${recado}
      ${blocos.length ? `<div class="ajuste papel"><div><div class="guia-texto">${guia.mostrar(blocos)}</div></div></div>` : `<div class="vazio">${icone("livro")}<p>${feito ? "Este guia ficou vazio." : "Escreva o estudo, e o guia aparece aqui."}</p></div>`}</section>
    ${blocos.length ? `<a class="flutua" href="#/ministrar/${e(s.id)}/${min}">${icone("comecar")}Ministrar</a>` : ""}`;
}
function guardarCorrecao() {
  const antes = atual.guias?.[minutos];
  atual.guias = { ...atual.guias, [minutos]: { blocos: lerBlocos($("#texto")), origem: antes ? antes.origem : guia.marcaDe(atual.blocos) } };
  marcarMudanca();
}

// ---- ministrar: letra grande e relógio
const LETRA = { min: 18, max: 48, passo: 3, padrao: 27 };
const letra = () => Math.min(LETRA.max, Math.max(LETRA.min, Number(lembrar.ler("verbo-letra")) || LETRA.padrao));
function mostrarMinistrar(s, min, daLista) {
  atual = s; minutos = min;
  tela.innerHTML = `<header class="navega"><a class="voltar" href="${daLista ? "#/estudos" : `#/guia/${e(s.id)}/${min}`}">${icone("voltar")}<span>${daLista ? "Estudos" : "Guia"}</span></a>
      <button id="relogio" data-acao="relogio"><span><u></u><b></b></span><small></small></button>
      <div class="botoes"><button class="so-icone" id="recomecar" data-acao="recomecar" aria-label="Recomeçar o relógio">${icone("recomecar")}</button></div><i id="falta"></i></header>
    <div class="guia-texto" style="font-size:${letra()}px"><small>${e([s.titulo.trim(), s.base.trim()].filter(Boolean).join(" • "))}</small>${guia.mostrar(guiaDe(s, min))}</div>
    <div class="letra" role="group" aria-label="Tamanho da letra"><button data-acao="letraMenor" aria-label="Diminuir a letra">A</button><button data-acao="letraMaior" aria-label="Aumentar a letra">A</button></div>`;
  relogio.abrir(`${s.id}/${min}`, min, () => {
    const b = $("#relogio"), falta = relogio.resta(), corre = relogio.correndo(), mostra = relogio.mostrador(falta);
    // parado, a hora de terminar anda junto com o relógio do aparelho
    const hora = new Date(Date.now() + falta).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    const fim = falta > 0 ? `termina às ${hora}` : corre ? `passou das ${hora}` : "tempo esgotado";
    if (!b || b.dataset.visto === `${mostra}${corre}${fim}`) return;
    b.dataset.visto = `${mostra}${corre}${fim}`;
    b.querySelector("b").textContent = mostra;
    b.querySelector("small").textContent = fim;
    b.querySelector("u").innerHTML = icone(corre ? "pausar" : "comecar");
    b.setAttribute("aria-label", `${corre ? "Pausar" : "Começar"} o relógio, ${mostra}, ${fim}`);
    b.parentElement.dataset.tempo = falta <= 0 ? "acabou" : falta <= 60000 ? "fim" : "";
    $("#falta").style.scale = `${falta <= 0 ? 1 : Math.min(1, falta / (min * 60000))} 1`;
    $("#recomecar").style.visibility = !corre && relogio.usado() ? "" : "hidden";
  });
}
// muda a letra sem perder o ponto da leitura
function mudarLetra(passo) {
  const caixa = $(".guia-texto"), nova = Math.min(LETRA.max, Math.max(LETRA.min, letra() + passo));
  const alto = $("header").getBoundingClientRect().bottom;
  const linha = [...caixa.children].find(x => x.getBoundingClientRect().bottom > alto + 8), onde = linha?.getBoundingClientRect().top;
  lembrar.por("verbo-letra", nova);
  caixa.style.fontSize = `${nova}px`;
  if (linha && scrollY > 0) scrollBy(0, linha.getBoundingClientRect().top - onde);
}

function mostrarEstudo(s) {
  atual = s;
  tela.innerHTML = `${barraDoEstudo(false, `<span id="situacao" role="status"${s.guardado ? ' class="salvo quieto"><span>Salvo</span>' : ">"}</span>`)}
    <article class="ajuste papel"><div><input id="titulo" placeholder="Título do estudo" aria-label="Título" autocomplete="off">
      <label class="base">${icone("escritura")}<input id="base" placeholder="Texto bíblico" aria-label="Texto bíblico" autocomplete="off"></label>
      <div id="texto" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Texto do estudo" data-dica="Escreva seu estudo…"></div></div></article>
    <section class="ajuste comecos"><h2>Por onde começar</h2><div>${COMECOS.map(([a, i, n, d]) => `<button data-acao="${a}"><i>${icone(i)}</i><b>${n}<small>${d}</small></b></button>`).join("")}</div></section>
    <section class="ajuste acoes"><div><button data-acao="pronto" role="switch"><i>${icone("certo")}</i><b>Pronto para ministrar</b><u class="chave"></u></button>
      <button data-acao="etiquetas"><i>${icone("etiqueta")}</i><b>Etiquetas</b><span id="etiquetas"></span>${icone("voltar", "vira")}</button>
      <button class="apagar" data-acao="excluir"><i>${icone("lixeira")}</i><b>Excluir estudo</b></button></div></section>
    <div id="barra" role="toolbar" aria-label="Formatar o texto">${BARRA.map(([a, i, n, liga]) =>
      `<button data-acao="${a}" ${liga ? 'aria-pressed="false"' : ""}>${icone(i)}${n}</button>`).join("")}${PALETA}</div>`;
  editor.esquecer();
  $("#titulo").value = s.titulo;
  $("#base").value = s.base;
  montarBlocos($("#texto"), s.blocos);
  marcarPronto();
  marcarEtiquetas();
  marcarVazio();
}
const COMECOS = [["versiculo", "escritura", "Colocar o versículo", "O texto que deu origem ao estudo"], ["topico", "topico", "Abrir um tópico", "Uma ideia principal, para desenvolver embaixo"], ["roteiro", "lista", "Usar um roteiro", "Contexto, o que o texto diz, o que aprendo e como aplicar"]];
const ROTEIRO = ["Contexto", "O que o texto diz", "O que aprendo", "Como aplicar"];
// cores e sinais: a mesma janelinha no estudo e na correção do guia
const PALETA = `<div class="paleta" role="group" aria-label="Cores e sinais" hidden>
  <span>Destacar</span>${[1, 2, 3, 4].map(n => `<button data-pintar="${n}" aria-label="Destacar de ${n === 4 ? "rosa" : NOMES[n]}"><mark data-cor="${n}">A</mark></button>`).join("")}<button data-pintar="0" aria-label="Tirar a cor">${icone("mais", "fecha")}</button>
  ${[["●", "Bolinha"], ["➜", "Seta"]].map(([s, nome]) => `<span>${nome}</span>${[11, 12, 13, 14].map(n => `<button data-por="${s}" data-tinta="${n}" aria-label="${nome} ${NOMES[n - 10].replace(/o$/, "a")}">${htmlSinal(s, n)}</button>`).join("")}<b></b>`).join("")}
  <span>Visto</span>${["✅", "☑️", "✔️"].map((s, n) => `<button data-por="${s}" aria-label="Visto ${["verde", "azul", "simples"][n]}"><b class="emoji">${s}</b></button>`).join("")}</div>`;
function abrirPaleta(sim) {
  const p = $(".paleta");
  if (!p) return;
  p.hidden = !sim;
  $('[data-acao="destacar"]').setAttribute("aria-expanded", sim);
}
function usarPaleta(b) {
  if (b.dataset.por) editor.porSinal(b.dataset.por, +b.dataset.tinta || 0);
  else if (!editor.destacar(+b.dataset.pintar)) return avisar("Selecione primeiro a frase que quer pintar"); // fica aberta, para escolher a frase
  abrirPaleta(false);
  if (corrigindo) guardarCorrecao(); else { marcarVazio(); mudou(); }
}
const BARRA = [["topico", "topico", "Tópico", 1], ["versiculo", "escritura", "Versículo"], ["destacar", "destaque", "Destacar"], ["lista", "lista", "Lista", 1], ["etiquetas", "etiqueta", "Etiqueta"]];
const marcarVazio = () => $("#texto").classList.toggle("sem-texto", !$("#texto").textContent.trim() && !$("#texto").querySelector("h2, li"));
const marcarEtiquetas = () => { $("#etiquetas").innerHTML = chips(atual.etiquetas) || "nenhuma"; };
const marcarPronto = () => $('[role="switch"]').setAttribute("aria-checked", !!atual.pronto);

let vezBiblia = 0, esperaBusca = 0;
async function mostrarEscrituras() {
  const vez = ++vezBiblia, tudo = await todos();
  let html;
  try { html = await escrituras.resultados(tudo); } catch { html = `<p class="vazio">Não consegui abrir a Bíblia. Tente de novo.</p>`; }
  const onde = $("#resultados");
  if (onde && vez === vezBiblia) onde.innerHTML = html;
}
function pintarBiblia() {
  const { texto } = escrituras.filtro, aberta = lupa.biblia || !!texto;
  tela.innerHTML = topo("Bíblia", botaoDaLupa("lupaBiblia", aberta))
    + (aberta ? campoBusca("busca-escritura", texto, "João 10, ou uma palavra", "Bíblia") : escrituras.continuar(ultimaLeitura())) + `<div id="resultados" aria-live="polite"></div>
    <button class="credito" data-acao="creditos">Nova Bíblia Viva © Biblica</button>`;
  return mostrarEscrituras();
}
// troca de livro ou capítulo por cima da leitura; escolher o capítulo muda o endereço, e isso fecha a janela
async function trocarLeitura(livro) {
  const tudo = await todos(), r = $(".ler").getBoundingClientRect(), x = $(".ler button").getBoundingClientRect().left, largura = Math.min(420, innerWidth - 24);
  const mostrar = async l => {
    const html = await escrituras.escolha(l, leitura, tudo);
    caixa.innerHTML = html;
    janela.scrollTop = 0;
    const aqui = caixa.querySelector("[aria-current]");
    (aqui || caixa.querySelector(".numeros a"))?.focus({ preventScroll: true });
    aqui?.scrollIntoView({ block: "center" });
  };
  const espera = abrirJanela(`<div class="escolha"></div>`), caixa = janela.querySelector(".escolha");
  janela.classList.add("troca");
  janela.style.cssText = `margin:${Math.round(r.bottom + 6)}px auto auto ${Math.round(Math.max(12, Math.min(x, innerWidth - largura - 12)))}px;width:${largura}px;max-height:${Math.round(Math.max(200, innerHeight - r.bottom - 24))}px`;
  caixa.addEventListener("click", ev => {
    const b = ev.target.closest("[data-livro]"), a = ev.target.closest("a");
    if (b) mostrar(b.dataset.livro);
    if (a && a.hash === location.hash) janela.close();
  });
  await mostrar(livro);
  await espera;
  janela.classList.remove("troca");
  janela.style.cssText = "";
}
const ultimaLeitura = () => { const [l, n] = (lembrar.ler("verbo-leitura") || "").split("/"); return LIVROS.includes(l) && +n >= 1 ? [l, +n] : null; };

// ---- leitura: tocar marca o versículo
const leitura = { livro: "", n: 0, marcados: new Set() };
const refMarcada = () => `${leitura.livro} ${leitura.n}:${escrituras.juntarNumeros(leitura.marcados)}`;
function pintarMarcados() {
  for (const p of tela.querySelectorAll("[data-verso]")) p.setAttribute("aria-pressed", leitura.marcados.has(+p.dataset.verso));
  const barra = $("#escolhidos");
  barra.hidden = !leitura.marcados.size;
  barra.querySelector("b").textContent = leitura.marcados.size ? refMarcada() : "";
}
function marcarVerso(p) {
  const n = +p.dataset.verso;
  if (!leitura.marcados.delete(n)) leitura.marcados.add(n);
  lembrar.por("verbo-marcou", "sim"); // a dica já cumpriu o papel
  pintarMarcados();
}
async function abrirBiblia(pagina, livro, n, verso) {
  const tudo = await todos();
  document.body.dataset.pagina = "escrituras";
  mostrarMenu("biblia");
  if (pagina === "biblia") return pintarBiblia();
  if (!LIVROS.includes(livro)) return location.replace("#/biblia");
  try {
    if (pagina === "livro") { tela.innerHTML = await escrituras.telaLivro(livro, tudo); return; }
    const html = await escrituras.telaCapitulo(livro, n, tudo);
    if (!html) return location.replace(`#/livro/${encodeURIComponent(livro)}`);
    tela.innerHTML = html;
    if (lembrar.ler("verbo-marcou")) $("#dica-versos").remove();
  } catch { tela.innerHTML = `<p class="vazio">Não consegui abrir a Bíblia. Tente de novo.</p><a class="botao simples" href="#/biblia">Voltar</a>`; return; }
  Object.assign(leitura, { livro, n, marcados: new Set() });
  lembrar.por("verbo-leitura", `${livro}/${n}`);
  if (tela.querySelector(`[data-verso="${verso}"]`)) { leitura.marcados.add(verso); pintarMarcados(); }
}

async function abrirRota() {
  voz.largar();
  await salvar();
  efeitos.entrar();
  const [, pagina = "estudos", id, tempo, origem] = location.hash.split("/");
  atual = null; corrigindo = false;
  relogio.sair();
  if (janela.open) janela.close();
  if ($("#mensagem").open) $("#mensagem").close();
  document.execCommand("defaultParagraphSeparator", false, "p");
  const nota = ["anotacoes", "anotacao", "nova"].includes(pagina);
  secao = nota ? "anotacoes" : "estudos";
  if (!["novo", "estudo", "guia", "ministrar"].includes(pagina)) volta = ["livro", "biblia", "capitulo"].includes(pagina) ? location.hash : "#/estudos";
  if (pagina === "escrituras") return location.replace("#/biblia"); // endereço antigo
  if (["biblia", "livro", "capitulo"].includes(pagina)) {
    await abrirBiblia(pagina, decodeURIComponent(id || ""), +tempo, +origem);
  } else if (pagina === "ajustes") {
    document.body.dataset.pagina = "escrituras";
    mostrarMenu("ajustes");
    await mostrarAjustes();
  } else if (pagina === "novo") {
    const agora = Date.now();
    document.body.dataset.pagina = "estudo";
    mostrarMenu("estudos");
    mostrarEstudo({ id: crypto.randomUUID(), titulo: "", base: "", etiquetas: [], pronto: false, blocos: [], criado: agora, mudado: agora });
    history.replaceState(null, "", `#/estudo/${atual.id}`);
    $("#titulo").focus();
  } else if (pagina === "nova") {
    const agora = Date.now();
    document.body.dataset.pagina = "estudo";
    mostrarMenu("anotacoes");
    mostrarNota({ id: crypto.randomUUID(), titulo: "", texto: "", criado: agora, mudado: agora });
    history.replaceState(null, "", `#/anotacao/${atual.id}`);
    $("#nota").focus();
  } else if (pagina === "anotacao") {
    const n = await ler(decodeURIComponent(id || ""), "anotacoes");
    if (!n) return location.replace("#/anotacoes");
    document.body.dataset.pagina = "estudo";
    mostrarMenu("anotacoes");
    mostrarNota(n);
  } else if (pagina === "estudo") {
    const s = await ler(decodeURIComponent(id || ""));
    if (!s) return location.replace("#/estudos");
    document.body.dataset.pagina = "estudo";
    mostrarMenu("estudos");
    mostrarEstudo(s);
  } else if (pagina === "guia" || pagina === "ministrar") {
    const s = await ler(decodeURIComponent(id || "")), min = guia.tempoValido(+tempo) ? +tempo : s && tempoDe(s);
    if (!s) return location.replace("#/estudos");
    document.body.dataset.pagina = pagina === "guia" ? "estudo" : "ministrar";
    mostrarMenu("estudos");
    if (pagina === "guia") mostrarGuia(s, min); else mostrarMinistrar(s, min, origem === "lista");
  } else {
    document.body.dataset.pagina = "estudos";
    mostrarMenu(secao);
    tela.innerHTML = `<div class="vazio">${icone(nota ? "nota" : "livro")}<p>${nota ? "Escolha uma anotação na lista ou comece uma nova." : "Escolha um estudo na lista ou comece um novo."}</p></div>`;
  }
  await mostrarLista();
  scrollTo(0, 0);
  efeitos.entrou();
  if (pagina === "capitulo" && leitura.marcados.size) tela.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: "center" });
  if (pagina === "novo" && id === "roteiro") ACOES.roteiro();
  if (pagina === "nova" && id === "falar") ouvir();
}

// ---- janelas: conferir devolve um texto de erro, ou nada se estiver tudo certo
function abrirJanela(html, conferir) {
  janela.innerHTML = `<form method="dialog" novalidate>${html}<p class="erro" id="erro" role="alert"></p></form>`;
  const erro = janela.querySelector("#erro"), form = janela.querySelector("form");
  form.querySelector("p.erro").remove();
  (form.querySelector(".botao") || form.lastElementChild).before(erro);
  form.addEventListener("input", () => { erro.textContent = ""; });
  form.addEventListener("submit", ev => {
    const problema = ev.submitter?.value === "sim" && conferir?.();
    if (problema) { ev.preventDefault(); erro.textContent = problema; }
  });
  janela.returnValue = "";
  janela.showModal();
  return new Promise(ok => { janela.onclose = () => ok(janela.returnValue); });
}
const perguntar = async (titulo, texto, acao, tipo = "perigo") => await abrirJanela(`<h2>${e(titulo)}</h2><p>${e(texto)}</p>
  <button class="botao ${tipo}" value="sim">${e(acao)}</button><button class="botao simples" value="nao">Cancelar</button>`) === "sim";

// A Mensagem abre por cima do app, mas continua sendo o site: o app não lê nem guarda o que aparece ali.
// Com "colar", devolve o texto que a pessoa colou; senão, "".
function abrirMensagem(endereco, nome, colar) {
  const d = $("#mensagem");
  d.innerHTML = `<div class="topo-site"><b>${e(nome)}<small>A Mensagem</small></b>
      <a class="so-icone" href="${e(endereco)}" target="_blank" rel="noopener noreferrer" aria-label="Abrir no navegador">${icone("fora")}</a>
      <button class="so-icone" type="button" autofocus aria-label="Fechar">${icone("mais", "fecha")}</button></div>
    <div class="site-dentro"><p>${navigator.onLine ? "Abrindo o site… Se ele não aparecer, use o botão de abrir no navegador, no alto." : "Você está sem internet. A Mensagem só abre com internet."}</p></div>
    ${colar ? `<form class="colar"><textarea rows="2" placeholder="Copie no site e cole aqui" aria-label="Texto copiado de A Mensagem"></textarea><button class="cheio">Usar</button></form>` : ""}`;
  if (navigator.onLine) {
    const f = document.createElement("iframe");
    f.title = `${nome} em A Mensagem`;
    f.referrerPolicy = "no-referrer";
    f.allow = "clipboard-write"; // o botão de copiar do site
    f.setAttribute("sandbox", "allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox");
    f.src = endereco;
    d.querySelector(".site-dentro").append(f);
  }
  let texto = "";
  d.querySelector("button").addEventListener("click", () => d.close());
  d.querySelector("form")?.addEventListener("submit", ev => {
    ev.preventDefault();
    const c = d.querySelector("textarea");
    texto = c.value.trim();
    if (texto) d.close(); else c.focus();
  });
  d.showModal();
  return new Promise(ok => { d.onclose = () => { d.innerHTML = ""; ok(texto); }; });
}
const traducaoPadrao = () => { const t = lembrar.ler("verbo-traducao"); return t === "MSG" ? t : t === "outra" ? "" : "NBV"; };
async function janelaVersiculo(existente) {
  let ref = null, traducao = existente ? existente.dataset.traducao || "" : traducaoPadrao(), posto = "", problema = "", vez = 0;
  const espera = abrirJanela(`<h2>Versículo</h2>
    <label>Referência<input id="v-ref" placeholder="João 10:11" autocomplete="off" aria-describedby="erro"></label>
    <div class="traducoes" role="group" aria-label="Tradução">${[["NBV", "Nova Bíblia Viva"], ["MSG", "A Mensagem"], ["", "Outra"]].map(([v, n]) => `<button type="button" data-traducao="${v}">${n}</button>`).join("")}</div>
    <div class="site" hidden><a target="_blank" rel="noopener noreferrer"></a><small>Precisa de internet. Copie o versículo e cole no campo de baixo.</small></div>
    <label>Texto<textarea id="v-texto" rows="5"></textarea></label><small id="v-dica" role="status"></small>
    <button class="botao" value="sim">${existente ? "Salvar" : "Colocar no estudo"}</button>
    ${existente ? '<button class="botao simples tirar" value="tirar">Tirar do estudo</button>' : ""}
    <button class="botao simples" value="nao">Cancelar</button>`, () => {
    ref = lerReferencia(campo.value);
    if (!ref) { campo.focus(); return "Não reconheci a referência. Escreva como João 10:11."; }
    if (traducao === "NBV" && !caixa.value.trim()) return problema || "Um instante, o texto está chegando.";
  });
  const campo = $("#v-ref"), caixa = $("#v-texto"), site = janela.querySelector(".site"), dica = $("#v-dica");
  // o texto da Bíblia só troca o que o próprio app colocou; o que a pessoa escreveu fica
  const pintar = async () => {
    const minha = ++vez;
    ref = lerReferencia(campo.value);
    problema = ""; dica.textContent = "";
    for (const b of janela.querySelectorAll("[data-traducao]")) b.setAttribute("aria-pressed", b.dataset.traducao === traducao);
    caixa.placeholder = traducao === "NBV" ? "O texto entra sozinho" : "Cole ou escreva o versículo";
    site.hidden = traducao !== "MSG";
    const link = site.querySelector("a");
    link.textContent = ref ? `Abrir ${ref.livro} ${ref.capitulo} em A Mensagem` : "Abrir A Mensagem";
    link.href = ref ? viva.siteMensagem(ref) : "https://biblia-a-mensagem.com/";
    const livre = !caixa.value.trim() || caixa.value === posto;
    if (traducao !== "NBV") { if (livre) caixa.value = posto = ""; return; }
    if (!ref) { if (livre) caixa.value = posto = ""; return; }
    const r = await viva.buscar(ref);
    if (minha !== vez || !campo.isConnected) return;
    problema = dica.textContent = r.problema || "";
    if (!caixa.value.trim() || caixa.value === posto) caixa.value = posto = r.texto || "";
    else if (r.texto && caixa.value !== r.texto) dica.textContent = "Mantive o texto que você escreveu. Apague para usar o da Bíblia.";
  };
  if (existente) {
    campo.value = existente.dataset.versiculo;
    caixa.value = existente.lastChild.textContent;
    if (traducao === "NBV") posto = caixa.value;
  }
  site.querySelector("a").addEventListener("click", async ev => {
    ev.preventDefault();
    const colado = await abrirMensagem(ev.currentTarget.href, ref ? escrituras.nomeDoCapitulo(ref.livro, ref.capitulo) : "Bíblia", true);
    if (colado && caixa.isConnected) { caixa.value = colado; caixa.focus(); }
  });
  campo.addEventListener("input", pintar);
  caixa.addEventListener("input", () => { if (!caixa.value.trim()) pintar(); });
  for (const b of janela.querySelectorAll("[data-traducao]")) b.addEventListener("click", () => { traducao = b.dataset.traducao; pintar(); });
  pintar();
  const escolha = await espera, texto = caixa.value.trim().replace(/\s+/g, " ");
  // texto mexido à mão deixa de levar o nome da Nova Bíblia Viva
  return { escolha, ref: ref?.texto, texto, traducao: !texto || (traducao === "NBV" && caixa.value !== posto) ? "" : traducao };
}

async function janelaEtiquetas() {
  const usadas = [...new Set((await todos()).flatMap(s => s.etiquetas))].sort((a, b) => a.localeCompare(b));
  const separar = v => { const vistas = new Set(); return v.split(",").map(x => x.trim().slice(0, 40)).filter(x => x && !vistas.has(semAcento(x)) && vistas.add(semAcento(x))); };
  const espera = abrirJanela(`<h2>Etiquetas</h2><label>Separe com vírgula<input id="e-lista" placeholder="oração, liderança" autocomplete="off"></label>
    ${usadas.length ? `<div class="usadas">${usadas.map(x => `<button type="button" data-usada="${e(x)}">${e(x)}</button>`).join("")}</div>` : ""}
    <button class="botao" value="sim">Salvar</button><button class="botao simples" value="nao">Cancelar</button>`);
  const campo = $("#e-lista");
  campo.value = atual.etiquetas.join(", ");
  const pintar = () => { const tem = separar(campo.value).map(semAcento); for (const b of janela.querySelectorAll("[data-usada]")) b.setAttribute("aria-pressed", tem.includes(semAcento(b.dataset.usada))); };
  pintar();
  campo.addEventListener("input", pintar);
  for (const b of janela.querySelectorAll("[data-usada]")) b.addEventListener("click", () => {
    const tem = separar(campo.value), n = semAcento(b.dataset.usada);
    campo.value = (tem.some(x => semAcento(x) === n) ? tem.filter(x => semAcento(x) !== n) : [...tem, b.dataset.usada]).join(", ");
    pintar();
  });
  return await espera === "sim" ? separar(campo.value) : null;
}

async function mudarVersiculo(el) {
  const v = await janelaVersiculo(el);
  if (!el.isConnected) return;
  if (v.escolha === "tirar") el.remove();
  else if (v.escolha === "sim") el.replaceWith(criarVersiculo(v.ref, v.texto, v.traducao));
  else return;
  if (corrigindo) return guardarCorrecao();
  marcarVazio(); mudou();
}

// ---- backup
const lembrar = { ler: c => { try { return localStorage.getItem(c); } catch { return null; } }, por(c, v) { try { localStorage.setItem(c, v); } catch { /* só não mostra a data */ } } };
const quando = v => v ? new Date(v).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "nenhum ainda";

const conta = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const contar = (estudos, notas) => [estudos && conta(estudos, "estudo", "estudos"), notas && conta(notas, "anotação", "anotações")].filter(Boolean).join(" e ");
const tudoGuardado = async () => ({ estudos: await todos(), anotacoes: await todos("anotacoes") });

// cada escolha é uma linha que mostra o valor de agora e abre as opções ao tocar
const AJUSTES = {
  tema: { nome: "Tema", desenho: () => document.documentElement.dataset.tema === "claro" ? "sol" : "lua", atual: () => temaEscolhido(), opcoes: [["claro", "Claro"], ["escuro", "Escuro"], ["auto", "Automático", "igual ao aparelho"]], mudar: usarTema },
  escrita: { nome: "Tamanho da letra", desenho: () => "letra", atual: () => tamanhoEscrita(), opcoes: [["90", "Menor"], ["100", "Normal"], ["120", "Grande"], ["140", "Maior"]], mudar: v => usarEscrita(Number(v)) },
  traducao: { nome: "Tradução inicial", desenho: () => "escritura", atual: () => traducaoPadrao() || "outra", opcoes: [["NBV", "Viva"], ["MSG", "A Mensagem", "usa internet"], ["outra", "Outra"]] },
  lembrar: { nome: "Lembrar a cada", desenho: () => "sino", atual: () => diasBackup(), opcoes: [["7", "7 dias"], ["14", "14 dias"], ["30", "30 dias"], ["0", "Nunca"]] },
};
async function mostrarAjustes() {
  const g = await tudoGuardado(), feito = lembrar.ler("verbo-backup");
  const miolo = (desenho, nome, valor, fim) => `<i>${icone(desenho)}</i><b>${nome}</b><span>${valor}</span>${fim}`;
  const escolha = id => { const a = AJUSTES[id]; return `<button data-ajuste="${id}" aria-haspopup="dialog">${miolo(a.desenho(), a.nome, a.opcoes.find(([v]) => v === String(a.atual()))?.[1] ?? "", icone("escolher"))}</button>`; };
  const acao = (id, desenho, nome) => `<button data-acao="${id}">${miolo(desenho, nome, "", icone("voltar", "vira"))}</button>`;
  tela.innerHTML = `${topo("Ajustes")}
    <div class="sobre"><img src="icones/icone-192.png" alt="" decoding="sync"><p><b>O Verbo</b><span class="fonte">Versão ${VERSAO}</span></p><button data-acao="atualizar">Nova atualização</button></div>
    <section class="ajuste"><h2>Aparência</h2><div>${escolha("tema")}${escolha("escrita")}<p class="exemplo">O Senhor é o meu pastor; nada me faltará.<small>Salmos 23:1</small></p></div>
      <small>O tamanho vale para estudos, guia, anotações e Bíblia. A tela Ministrar tem o tamanho dela, no canto de baixo.</small></section>
    <section class="ajuste"><h2>Bíblia</h2><div>${escolha("traducao")}</div>
      <small>É a que abre primeiro quando você coloca um versículo no estudo.</small></section>
    <section class="ajuste"><h2>Outro aparelho</h2><div>${acao("enviarAparelho", "compartilhar", "Enviar para outro aparelho")}${acao("escolherBackup", "baixar", "Receber de outro aparelho")}</div>
      <small>Envie o arquivo daqui e, no outro aparelho, toque em Receber. Os estudos se juntam aos que já estão lá, sem repetir.</small></section>
    <section class="ajuste"><h2>Backup</h2><div><p class="informe${feito ? "" : " falta"}">${miolo("relogio", "Último backup", quando(feito), "")}</p>${acao("fazerBackup", "baixar", "Fazer backup")}${acao("escolherBackup", "subir", "Restaurar um backup")}${escolha("lembrar")}</div>
      <small>${contar(g.estudos.length, g.anotacoes.length) ? `Você tem ${contar(g.estudos.length, g.anotacoes.length)} só neste aparelho. O backup é a sua cópia de segurança.` : "Ainda não há nada para guardar."}</small></section>`;
}
async function escolherAjuste(id) {
  const a = AJUSTES[id], linha = () => tela.querySelector(`[data-ajuste="${id}"]`);
  const v = await escolherFiltro(a.nome, a.opcoes, String(a.atual()), linha());
  if (!v || location.hash !== "#/ajustes") return;
  if (a.mudar) a.mudar(v); else lembrar.por(`verbo-${id}`, v);
  await mostrarAjustes();
  linha()?.focus({ preventScroll: true });
}

// o mesmo estudo está diferente nos dois aparelhos: a pessoa escolhe. Devolve "novo", "dois" ou "" se desistiu
async function escolherVersao({ gaveta, meu, veio }, faltam) {
  const linha = (onde, s, outro) => `<li><span>${onde}</span><b>${dia(s.mudado)}</b>${s.mudado > outro.mudado ? "<em>mais novo</em>" : ""}</li>`;
  const v = await abrirJanela(`<h2>${e(backup.nomeDe(veio.mudado > meu.mudado ? veio : meu))}</h2><p>${gaveta === "anotacoes" ? "Esta anotação" : "Este estudo"} está diferente nos dois aparelhos.</p>
    <ul class="versoes">${linha("Neste aparelho", meu, veio)}${linha("No que chegou", veio, meu)}</ul>
    ${faltam ? `<label class="todos"><input type="checkbox" id="para-todos"> Fazer igual com ${faltam === 1 ? "o outro que está diferente" : `os outros ${faltam} que estão diferentes`}</label>` : ""}
    <button class="botao" value="dois">Guardar os dois</button><button class="botao simples" value="novo">Ficar com o mais novo</button><button class="botao simples" value="nao">Cancelar</button>`);
  return { v: ["dois", "novo"].includes(v) ? v : "", todos: !!$("#para-todos")?.checked };
}
async function restaurar(arquivo) {
  await salvar();
  let r;
  try { r = backup.comparar(await arquivo.text(), await tudoGuardado()); }
  catch (erro) { return avisar(erro.message); }
  const gravar = { estudos: [...r.estudos.novos, ...r.estudos.trocar], anotacoes: [...r.anotacoes.novos, ...r.anotacoes.trocar] };
  const conflitos = [...r.estudos.conflitos, ...r.anotacoes.conflitos], copias = { estudos: 0, anotacoes: 0 }, trocar = { estudos: r.estudos.trocar.length, anotacoes: r.anotacoes.trocar.length };
  if (!gravar.estudos.length && !gravar.anotacoes.length && !conflitos.length) return avisar(r.iguais ? "Tudo já está em dia com este arquivo" : "Este arquivo está vazio");
  let resposta = "";
  for (const [i, c] of conflitos.entries()) {
    if (!resposta) {
      const { v, todos } = await escolherVersao(c, conflitos.length - i - 1);
      if (!v) return avisar("Nada foi mudado");
      if (todos) resposta = v;
      c.v = v;
    } else c.v = resposta;
    if (c.velho === c.meu) { gravar[c.gaveta].push(c.veio); trocar[c.gaveta]++; }
    if (c.v === "dois") { gravar[c.gaveta].push(backup.copiaDe(c.velho)); copias[c.gaveta]++; }
  }
  const lista = o => contar(o.estudos, o.anotacoes), total = contar(gravar.estudos.length, gravar.anotacoes.length);
  if (!total) return avisar("Ficou o que já estava aqui, que é o mais novo");
  const novos = contar(r.estudos.novos.length, r.anotacoes.novos.length);
  const partes = [novos && `Vai entrar: ${novos}.`, lista(trocar) && `Vai ficar com a versão mais nova: ${lista(trocar)}.`, lista(copias) && `Versão mais antiga guardada como cópia: ${lista(copias)}.`,
    r.ruins && `Com defeito e fora: ${r.ruins}.`, "O que só existe neste aparelho continua aqui."].filter(Boolean);
  if (!await perguntar("Trazer para este aparelho?", partes.join(" "), "Trazer", "")) return;
  try { await gravarVarios(gravar); } catch { return avisar("Não consegui trazer. Nada foi mudado."); }
  atual = null;
  await abrirRota();
  avisar("Pronto, está tudo junto neste aparelho");
}
$("#arquivo").addEventListener("change", ev => {
  const [arquivo] = ev.target.files;
  ev.target.value = "";
  if (arquivo) restaurar(arquivo);
});

// ---- abrir sem internet e avisar de versão nova: sininho na engrenagem e botão no alto dos Ajustes
let trocando = false, registro;
function mostrarNovidade() {
  const nova = trocando ? "trocando" : registro?.waiting && navigator.serviceWorker.controller ? "sim" : "";
  document.body.dataset.nova = nova;
  const botao = $(".sobre button");
  if (botao) { botao.textContent = trocando ? "Atualizando…" : "Nova atualização"; botao.disabled = trocando; }
}
menu.addEventListener("animationend", ev => { if (ev.animationName === "tocar") document.body.classList.add("tocou"); }); // balança uma vez só, não a cada tela
async function prepararSemInternet() {
  if (!("serviceWorker" in navigator)) return;
  const reg = registro = await navigator.serviceWorker.register("sw.js");
  mostrarNovidade();
  const seguir = () => reg.installing?.addEventListener("statechange", mostrarNovidade);
  seguir();
  reg.addEventListener("updatefound", seguir);
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (trocando) location.reload(); });
  // o app do celular fica dias aberto por trás: ao voltar para ele, procura de novo
  document.addEventListener("visibilitychange", () => { if (!document.hidden) reg.update().catch(() => { /* sem internet */ }); });
  ACOES.atualizar = async () => {
    if (trocando) return;
    await salvar();
    trocando = true; mostrarNovidade();
    reg.waiting?.postMessage("atualizar");
    setTimeout(() => { trocando = false; mostrarNovidade(); }, 10000); // se não trocou, dá para tentar de novo
  };
}
// puxar a tela procura uma versão nova e, se houver, já troca; os estudos estão no aparelho, então a lista só é lida de novo
async function procurarNovidade() {
  if (document.body.dataset.pagina === "estudos") await mostrarLista();
  const giro = new Promise(ok => setTimeout(ok, 800)); // tempo de a roda ser vista
  try {
    await Promise.race([registro?.update(), new Promise((_, nao) => setTimeout(nao, 8000))]); // com sinal ruim, desiste
    const nova = registro?.installing;
    if (nova) await new Promise(ok => { nova.addEventListener("statechange", ok, { once: true }); setTimeout(ok, 15000); });
    if (registro?.waiting && navigator.serviceWorker.controller) return void await ACOES.atualizar();
  } catch { /* sem internet: a roda só some */ }
  await giro;
  efeitos.entrar(); efeitos.entrou();
}

async function excluirItem(alvo, gaveta) {
  const nota = gaveta === "anotacoes";
  if (!await perguntar(nota ? "Excluir esta anotação?" : "Excluir este estudo?", `${nota ? "Ela será apagada" : "Ele será apagado"} deste aparelho. Dá para desfazer só nos 10 segundos seguintes.`, "Excluir")) return;
  const aberto = atual?.id === alvo.id;
  if (aberto) { clearTimeout(pendente); pendente = 0; atual = null; }
  await fila;
  await apagar(alvo.id, gaveta);
  if (aberto) location.hash = `#/${gaveta}`; else await mostrarLista();
  avisar(nota ? "Anotação excluída" : "Estudo excluído", alvo.guardado && (async () => {
    try { await gravar(structuredClone(alvo), gaveta); } catch { return avisar("Não consegui trazer de volta."); }
    await mostrarLista();
    avisar(nota ? "Anotação de volta" : "Estudo de volta");
  }));
}

const ACOES = {
  lupa() {
    const abrir = !(lupa[secao] || filtro[secao]);
    lupa[secao] = abrir; filtro[secao] = "";
    montarLista(); mostrarLista();
    (abrir ? $("#busca") : $('[data-acao="lupa"]')).focus({ preventScroll: true });
  },
  lupaBiblia() {
    const abrir = !(lupa.biblia || escrituras.filtro.texto);
    lupa.biblia = abrir;
    Object.assign(escrituras.filtro, { texto: "", quantos: 50 });
    pintarBiblia();
    (abrir ? $("#busca-escritura") : $('[data-acao="lupaBiblia"]')).focus({ preventScroll: true });
  },
  async filtrar() {
    const tudo = await todos(), prontos = tudo.filter(s => s.pronto).length, q = { todos: tudo.length, andamento: tudo.length - prontos, prontos };
    const v = await escolherFiltro("Mostrar", SITUACOES.map(([v, n]) => [v, n, q[v]]), filtro.situacao);
    if (!SITUACOES.some(([s]) => s === v)) return;
    filtro.situacao = v; montarLista(); mostrarLista();
  },
  limparFiltro() { filtro.situacao = "todos"; montarLista(); mostrarLista(); },
  ouvir,
  enviarAparelho() { return ACOES.fazerBackup("Arquivo pronto. No outro aparelho, toque em Receber"); },
  async fazerBackup(recado = "Backup feito. Guarde o arquivo em lugar seguro") {
    await salvar();
    const g = await tudoGuardado();
    if (!g.estudos.length && !g.anotacoes.length) { janela.close(); return avisar("Ainda não há nada para guardar"); }
    if (!await backup.entregar(backup.montar(g))) return;
    lembrar.por("verbo-backup", new Date().toISOString());
    janela.close();
    avisar(recado);
    mostrarLista();
    if (location.hash === "#/ajustes") mostrarAjustes();
  },
  adiarBackup() { lembrar.por("verbo-lembrete", Date.now() + 7 * DIA); mostrarLista(); },
  criar() { abrirLeque(!$(".leque").classList.contains("aberto")); },
  async compartilharGuia() {
    const texto = guia.emTexto(atual, guiaDe(atual, minutos));
    if (matchMedia("(pointer:coarse)").matches && navigator.share) {
      try { return await navigator.share({ text: texto }); } catch (erro) { if (erro.name === "AbortError") return; }
    }
    try { await navigator.clipboard.writeText(texto); avisar("Guia copiado. Cole onde quiser"); } catch { avisar("Não consegui copiar o guia."); }
  },
  escolherBackup() { janela.close(); $("#arquivo").click(); },
  ladoEstudo() { if (!$("#titulo")) location.replace(`#/estudo/${atual.id}`); },
  ladoGuia() {
    if ($("#guia")) return;
    if (vazio(atual) && !atual.guardado) return avisar("Escreva o estudo primeiro");
    location.replace(`#/guia/${atual.id}/${tempoDe(atual)}`);
  },
  async escolherTempo() {
    const id = atual.id, livre = !guia.TEMPOS.includes(minutos);
    const v = await escolherFiltro("Tempo da palavra", [...guia.TEMPOS.map(n => [String(n), `${n} minutos`]), ["outro", livre ? `Outro: ${conta(minutos, "minuto", "minutos")}` : "Outro"]], livre ? "outro" : String(minutos), $('[data-acao="escolherTempo"]'));
    const n = v === "outro" ? await janelaTempo() : Number(v);
    if (n && atual?.id === id) usarTempo(n);
  },
  corrigirGuia() {
    if (corrigindo) { corrigindo = false; salvar(); return mostrarGuia(atual, minutos); }
    corrigindo = true;
    const caixa = $("#guia .guia-texto");
    caixa.id = "texto";
    caixa.contentEditable = "true";
    caixa.setAttribute("role", "textbox");
    caixa.setAttribute("aria-multiline", "true");
    caixa.setAttribute("aria-label", "Texto do guia");
    editor.esquecer();
    montarBlocos(caixa, guiaDe(atual, minutos));
    $("#guia .recado, #guia .dica")?.remove();
    caixa.closest(".papel").insertAdjacentHTML("beforebegin", `<p class="dica fora">Mude, apague ou acrescente. O estudo continua como está.</p>`);
    $(".flutua").outerHTML = `<div class="rodape"><span id="situacao" role="status"></span><button data-acao="destacar" aria-expanded="false">${icone("destaque")}Destacar</button>${PALETA}<button class="cheio" data-acao="corrigirGuia">Concluir</button></div>`;
    $('[data-acao="escolherTempo"]').disabled = true;
    for (const b of tela.querySelectorAll("header button.so-icone")) b.style.visibility = "hidden";
    caixa.focus({ preventScroll: true });
  },
  async refazerGuia() {
    const alvo = atual, min = minutos;
    if (!await perguntar("Refazer o guia?", "Suas correções neste guia serão perdidas. O estudo não muda.", "Refazer") || atual !== alvo) return;
    const { [min]: fora, ...outros } = atual.guias;
    atual.guias = outros;
    marcarMudanca(); salvar(); mostrarGuia(atual, min);
  },
  manterGuia() { atual.guias[minutos].origem = guia.marcaDe(atual.blocos); marcarMudanca(); salvar(); mostrarGuia(atual, minutos); },
  // a licença da Bíblia pede o crédito à vista: não tirar
  creditos: () => abrirJanela(`<h2>Créditos da Bíblia</h2><p>Biblica® Open Nova Bíblia Viva™<br>Copyright © 2007, 2010 by Biblica, Inc.<br>“Biblica” é uma marca registrada na Oficina de Patentes e Marcas dos Estados Unidos por Biblica, Inc. Usado com permissão.</p>
      <p>Licença <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.pt-br" target="_blank" rel="noopener noreferrer">Creative Commons BY-SA 4.0</a>. A obra original está disponível de graça em www.biblica.com e open.bible. Aqui o texto dos versículos não foi mudado; ficaram de fora as notas de rodapé e os títulos.</p><button class="botao simples" value="nao">Fechar</button>`),
  trocarLivro: () => trocarLeitura(""),
  trocarCapitulo: () => trocarLeitura(leitura.livro),
  maisVersos() { escrituras.filtro.quantos += 100; mostrarEscrituras(); },
  soltarVersos() { leitura.marcados.clear(); pintarMarcados(); },
  async copiarVersos() {
    const ref = refMarcada(), { texto } = await viva.buscar(lerReferencia(ref));
    try { await navigator.clipboard.writeText(`${texto}\n${ref} (NBV)`); ACOES.soltarVersos(); avisar("Versículo copiado"); } catch { avisar("Não consegui copiar."); }
  },
  async levarVersos() {
    const ref = refMarcada(), { texto } = await viva.buscar(lerReferencia(ref)), bloco = { t: "v", r: ref, x: [[texto, 0]], o: "NBV" };
    const tudo = (await todos()).sort((a, b) => !!b.fixado - !!a.fixado || b.mudado - a.mudado);
    const destino = await abrirJanela(`<h2>Levar ${e(ref)}</h2><div class="destinos"><button value="novo">${icone("mais")}<span><b>Novo estudo</b></span></button>${tudo.map(s =>
      `<button value="id:${e(s.id)}">${icone("livro", s.pronto ? "certo" : "andando")}<span><b>${e(s.titulo.trim() || "Sem título")}</b><small>${e(s.base.trim())}</small></span></button>`).join("")}</div><button class="botao simples" value="nao">Cancelar</button>`);
    if (!destino || destino === "nao") return;
    const agora = Date.now();
    try {
      if (destino === "novo") {
        const id = crypto.randomUUID();
        await gravar({ id, titulo: "", base: ref, etiquetas: [], pronto: false, blocos: [bloco], criado: agora, mudado: agora, guardado: true });
        location.hash = `#/estudo/${id}`;
        return;
      }
      const s = await ler(destino.slice(3)), antes = structuredClone(s);
      s.blocos.push(bloco); s.mudado = agora;
      await gravar(s);
      ACOES.soltarVersos();
      avisar(`Está no fim de “${(s.titulo.trim() || "Sem título").slice(0, 40)}”`, async () => {
        // só desfaz se ninguém mexeu no estudo depois
        const hoje = await ler(s.id);
        if (hoje?.mudado !== agora || atual?.id === s.id) return avisar("O estudo já foi aberto. Tire o versículo por lá.");
        await gravar(antes); avisar("Versículo retirado do estudo"); mostrarLista();
      });
      mostrarLista();
    } catch { avisar("Não consegui guardar no estudo."); }
  },
  modelo() {
    lembrar.por("verbo-modelo", modelo() === "grade" ? "lista" : "grade");
    montarLista(); mostrarLista();
    $('[data-acao="modelo"]').focus({ preventScroll: true });
  },
  relogio: () => relogio.tocar(),
  recomecar: () => relogio.recomecar(),
  letraMenor: () => mudarLetra(-LETRA.passo),
  letraMaior: () => mudarLetra(LETRA.passo),
  pronto() { atual.pronto = !atual.pronto; marcarPronto(); mudou(); },
  roteiro() {
    const campo = $("#texto");
    montarBlocos(campo, ROTEIRO.map(t => ({ t: "h", x: [[t, 0]] })));
    for (const h of campo.querySelectorAll("h2")) if (h.nextElementSibling?.nodeName !== "P") h.after(paragrafoVazio());
    editor.esquecer();
    campo.focus({ preventScroll: true });
    getSelection().collapse(campo.querySelector("p"), 0);
    marcarVazio(); mudou();
  },
  topico() { editor.topico(); marcarVazio(); mudou(); },
  lista() { editor.lista(); marcarVazio(); mudou(); },
  destacar() { abrirPaleta($(".paleta").hidden); },
  async versiculo() {
    const alvo = atual, v = await janelaVersiculo();
    if (v.escolha !== "sim" || atual !== alvo) return;
    editor.porVersiculo(v.ref, v.texto, v.traducao);
    marcarVazio(); mudou();
  },
  async etiquetas() {
    const alvo = atual, novas = await janelaEtiquetas();
    if (!novas || atual !== alvo) return;
    atual.etiquetas = novas;
    marcarEtiquetas(); mudou();
  },
  // a anotação continua guardada; o estudo nasce com uma cópia do texto
  async virarEstudo() {
    voz.largar();
    const n = atual;
    if (vazio(n)) return avisar("Escreva algo antes de virar estudo");
    await salvar();
    const agora = Date.now(), id = crypto.randomUUID();
    const blocos = n.texto.split("\n").filter(x => x.trim()).map(x => ({ t: "p", x: [[x.trim(), 0]] }));
    await gravar({ id, titulo: n.titulo, base: "", etiquetas: [], pronto: false, blocos, criado: agora, mudado: agora, guardado: true });
    volta = "#/estudos";
    location.hash = `#/estudo/${id}`;
    avisar("Estudo criado. A anotação continua guardada");
  },
  async excluir() { voz.largar(); await excluirItem(atual, secao); },
};

document.addEventListener("click", ev => {
  const acao = ev.target.closest("[data-acao]"), v = ev.target.closest("#texto [data-versiculo]");
  if (ev.target.classList.contains("leque") || ev.target.closest(".opcoes a")) abrirLeque(false);
  if (v) mudarVersiculo(v);
  const ajuste = ev.target.closest("[data-ajuste]");
  if (ajuste) escolherAjuste(ajuste.dataset.ajuste);
  const msg = ev.target.closest("[data-mensagem]");
  if (msg) { ev.preventDefault(); abrirMensagem(msg.href, msg.dataset.mensagem); }
  const verso = ev.target.closest("[data-verso]");
  if (verso && getSelection().isCollapsed) marcarVerso(verso);
  const tinta = ev.target.closest(".paleta button");
  if (tinta) usarPaleta(tinta);
  if (acao) ACOES[acao.dataset.acao]();
  const pontos = ev.target.closest("[data-opcoes]");
  if (pontos) opcoesDoEstudo(pontos);
});
document.addEventListener("input", ev => {
  if (ev.target.id === "busca") { filtro[secao] = ev.target.value; mostrarLista(); }
  else if (ev.target.id === "busca-escritura") { escrituras.filtro.texto = ev.target.value; escrituras.filtro.quantos = 50; clearTimeout(esperaBusca); esperaBusca = setTimeout(mostrarEscrituras, 200); }
  else if (corrigindo && ev.target.closest("#texto")) guardarCorrecao();
  else if (ev.target.closest("article")) { if (ehNota()) crescer(); else marcarVazio(); mudou(); }
});
// colar ou arrastar traz só o texto, sem o visual de outros lugares
document.addEventListener("paste", ev => {
  if (!ev.target.closest?.("#texto")) return;
  ev.preventDefault();
  document.execCommand("insertText", false, ev.clipboardData.getData("text/plain"));
});
document.addEventListener("drop", ev => { if (ev.target.closest?.("#texto")) ev.preventDefault(); });

// uma aba antiga aberta segura os dados; ao fechar, esta continua sozinha
document.addEventListener("outra-aba", () => { tela.innerHTML = `<p class="vazio">Feche as outras abas do Verbo para continuar aqui.</p>`; document.body.dataset.pagina = "escrituras"; });
montarLista();
efeitos.arrastarMais(menu, () => abrirLeque(false));
efeitos.puxarParaAtualizar(() => ["estudos", "escrituras"].includes(document.body.dataset.pagina) && !document.querySelector("dialog[open], .leque.aberto"), procurarNovidade);
addEventListener("hashchange", abrirRota);
prepararSemInternet().catch(() => { /* sem isso o app funciona, só não abre offline */ });
abrirRota().catch(() => avisar("Não consegui abrir os estudos guardados neste navegador.")).finally(() => $("#abertura").remove());

// Roda antes de a tela aparecer, para não piscar no modo errado nem no tamanho errado.
(() => {
  const ler = c => { try { return localStorage.getItem(c); } catch { return null; } };
  const guardar = (c, v) => { try { localStorage.setItem(c, v); } catch { /* vale só até fechar */ } };
  const aparelho = matchMedia("(prefers-color-scheme:dark)"), raiz = document.documentElement;
  let escolha = ["escuro", "auto"].includes(ler("verbo-tema")) ? ler("verbo-tema") : "claro";
  const aplicar = () => {
    const t = escolha === "auto" ? (aparelho.matches ? "escuro" : "claro") : escolha;
    raiz.dataset.tema = t;
    document.querySelector('meta[name="theme-color"]').content = t === "claro" ? "#FFFFFF" : "#0E131B";
  };
  aplicar();
  aparelho.addEventListener("change", aplicar);
  window.temaEscolhido = () => escolha;
  window.usarTema = t => { escolha = t; guardar("verbo-tema", t); aplicar(); };

  const TAMANHOS = [90, 100, 120, 140];
  const tamanho = () => TAMANHOS.includes(Number(ler("verbo-escrita"))) ? Number(ler("verbo-escrita")) : 100;
  const medir = n => raiz.style.setProperty("--escrita", n / 100);
  medir(tamanho());
  window.tamanhoEscrita = tamanho;
  window.usarEscrita = n => { guardar("verbo-escrita", n); medir(n); };
})();

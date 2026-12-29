const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];

// Sistema de quem visita: destaca o botão certo. No celular, oferece mandar o link para o computador.
const ua = navigator.userAgent;
const celular = /Android|iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
const meu = celular ? null : /Mac/i.test(ua) ? 'mac' : /Windows/i.test(ua) ? 'win' : null;
if (celular) $('.celular').hidden = false;
if (meu) {
  $(`.passos [data-passos="${meu}"]`).dataset.meu = '';
  $(`.baixar [data-so="${meu}"]`).dataset.meu = '';
}
$$('.baixar .botao').forEach(b => b.classList.toggle('outro', celular || (!!meu && b.dataset.so !== meu)));

$('#enviar').onclick = async () => {
  const url = location.href.split('#')[0];
  try {
    if (navigator.share) await navigator.share({ title: 'Kinoglaz', url });
    else { await navigator.clipboard.writeText(url); $('#enviar').textContent = 'Link copiado'; }
  } catch (e) {
    if (e.name !== 'AbortError') $('#enviar').textContent = 'Copie o endereço no navegador';
  }
};

// Instalador mais novo de cada sistema. Sem resposta, valem os links escritos na página.
fetch('https://api.github.com/repos/pedroadr99/central-de-cinema/releases?per_page=10')
  .then(r => r.ok ? r.json() : Promise.reject(r.status))
  .then(lista => {
    lista = lista.filter(v => !v.draft && !v.prerelease);
    for (const [so, fim] of [['win', '.exe'], ['mac', '.dmg']]) {
      const arq = lista.flatMap(v => v.assets).find(a => a.name.endsWith(fim));
      if (!arq) continue;
      $$(`a[data-so="${so}"]`).forEach(a => {
        a.href = arq.browser_download_url;
        const p = a.querySelector('[data-peso]');
        if (p) p.textContent = Math.round(arq.size / 1e6) + ' MB';
      });
    }
    if (lista[0]) $('#versao').textContent = 'Versão ' + lista[0].tag_name.replace(/^v/, '');
  }).catch(() => {});

$$('a[data-so]').forEach(a => a.addEventListener('click', () => {
  $('#aviso').innerHTML = 'O download vai começar. Enquanto isso, veja <a href="#instalar">como abrir o instalador</a>.';
}));

// Demonstração da sincronia
const falas = [[3, 26], [34, 58], [64, 86]], N = 120;
$('#onda').innerHTML = Array.from({ length: N }, (_, i) => {
  const x = i / N * 100, f = falas.find(([a, b]) => x >= a && x <= b);
  const v = Math.abs(Math.sin(i * 1.7) * Math.cos(i * .63));
  return `<i style="height:${f ? 24 + v * 72 : 4 + v * 5}%;opacity:${f ? 1 : .45}"></i>`;
}).join('');
const atraso = $('#atraso');
function mostrar(anda) {
  const s = +atraso.value;
  $('#falas').classList.toggle('anda', !!anda);
  $('#falas').style.transform = `translateX(${s * 5}%)`;
  $('#estado').textContent = Math.abs(s) < .05 ? 'No tempo certo' :
    Math.abs(s).toFixed(1).replace('.', ',') + (s > 0 ? ' s atrasada' : ' s adiantada');
}
atraso.oninput = () => mostrar();
$('#sincronizar').onclick = () => { atraso.value = 0; mostrar(true); };
mostrar();

// Temas
$$('[data-ver]').forEach(b => b.onclick = () => {
  const t = b.dataset.ver;
  $$('[data-ver]').forEach(o => o.setAttribute('aria-pressed', o === b));
  $('#temas').dataset.cor = t;
  $('#tema-img').src = `img/tema-${t}.webp`;
  $('#tema-img').alt = `Kinoglaz no tema ${b.textContent.toLowerCase()}, na tela ${t === 'noir' ? 'Organizar' : t === 'rosa' ? 'Minhas Listas' : 'Biblioteca'}`;
});

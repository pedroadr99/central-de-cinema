// Textos da interface no idioma do app (web/i18n/<idioma>.json). O servidor embute os textos na página em window.I18N;
// t('chave', {var: valor}) devolve o texto com {var} preenchido. Faltou no idioma escolhido: usa o português.
(() => {
const I = window.I18N || {idioma: 'pt', textos: {}, base: {}};
const preencher = (s, v) => v ? String(s).replace(/\{(\w+)\}/g, (m, k) => k in v ? v[k] : m) : s;
window.t = (k, v) => preencher(I.textos[k] ?? I.base[k] ?? k, v);
window.IDIOMA = I.idioma;
window.LOC = I.idioma === 'en' ? 'en-US' : 'pt-BR';  // datas, números e ordem alfabética
})();

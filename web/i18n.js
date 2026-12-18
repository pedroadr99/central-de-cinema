// Textos da interface no idioma do app (web/i18n/<idioma>.json). O servidor embute os textos na página em window.I18N;
// t('chave', {var: valor}) devolve o texto com {var} preenchido. Faltou no idioma escolhido: usa o português.
(() => {
const I = window.I18N || {idioma: 'pt', textos: {}, base: {}};
const preencher = (s, v) => v ? String(s).replace(/\{(\w+)\}/g, (m, k) => k in v ? v[k] : m) : s;
// no Mac vale primeiro a variante "<chave>@mac", quando existe (Finder no lugar do Explorer etc.)
const achar = k => I.textos[k] ?? I.base[k];
window.t = (k, v) => preencher((I.mac ? achar(k + '@mac') : undefined) ?? achar(k) ?? k, v);
window.MAC = !!I.mac;
window.IDIOMA = I.idioma;
window.LOC = I.idioma === 'en' ? 'en-US' : 'pt-BR';  // datas, números e ordem alfabética
})();

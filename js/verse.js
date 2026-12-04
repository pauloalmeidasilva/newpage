const VERSES = Object.freeze([
  { text: 'O Senhor é o meu pastor; nada me faltará.', reference: 'Salmos 23:1' },
  { text: 'Confia no Senhor de todo o teu coração e não te estribes no teu próprio entendimento.', reference: 'Provérbios 3:5' },
  { text: 'Tudo posso naquele que me fortalece.', reference: 'Filipenses 4:13' },
  { text: 'Não temas, porque eu sou contigo; não te assombres, porque eu sou teu Deus.', reference: 'Isaías 41:10' },
  { text: 'Entrega o teu caminho ao Senhor; confia nele, e ele tudo fará.', reference: 'Salmos 37:5' },
  { text: 'Ainda que eu ande pelo vale da sombra da morte, não temerei mal algum, porque tu estás comigo.', reference: 'Salmos 23:4' },
  { text: 'Melhor é o pouco com o temor do Senhor do que um grande tesouro onde há inquietação.', reference: 'Provérbios 15:16' },
  { text: 'E tudo quanto fizerdes, fazei-o de todo o coração, como ao Senhor.', reference: 'Colossenses 3:23' },
  { text: 'O amor é sofredor, é benigno; tudo sofre, tudo crê, tudo espera, tudo suporta.', reference: '1 Coríntios 13:4, 7' },
  { text: 'Lançando sobre ele toda a vossa ansiedade, porque ele tem cuidado de vós.', reference: '1 Pedro 5:7' },
  { text: 'O Senhor te abençoe e te guarde; o Senhor faça resplandecer o seu rosto sobre ti.', reference: 'Números 6:24–25' },
  { text: 'Buscai primeiro o Reino de Deus, e a sua justiça, e todas estas coisas vos serão acrescentadas.', reference: 'Mateus 6:33' }
]);

function dayOfYear(date) {
  const start = Date.UTC(date.getFullYear(), 0, 0);
  const current = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.floor((current - start) / 86400000);
}

export function initVerse() {
  const verse = VERSES[dayOfYear(new Date()) % VERSES.length];
  document.querySelector('#verse-text').textContent = `“${verse.text}”`;
  document.querySelector('#verse-reference').textContent = verse.reference;
}

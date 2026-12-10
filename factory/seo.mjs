// Digital Factory — référencement : balises de tête, données structurées, robots.txt, llms.txt, sitemap.
//
// Sources :
//  - projects/<slug>/project.json : name, lang, url (adresse de production, ex. https://www.client.fr),
//    indexable (true à la mise en production), description, organization (données schema.org de
//    l'Organization ou du LocalBusiness : { "@type": "LocalBusiness", "telephone": …, "address": … }) ;
//  - projects/<slug>/seo.json, rédigé par Claude à partir des contenus :
//    { "pages": { "<nom de page>": { "title": "…", "description": "…" } },
//      "images": { "<imageHash>": "texte alternatif" } }
//  - projects/<slug>/favicon.svg|png et share.jpg|png (image de partage par défaut), facultatifs.
// Sans seo.json : title = « Page — Client », description = premier paragraphe de la page (155 caractères).
import fs from 'node:fs';
import path from 'node:path';

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const strip = h => String(h).replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const clip = (s, n) => (s.length <= n ? s : s.slice(0, s.lastIndexOf(' ', n - 1) > 60 ? s.lastIndexOf(' ', n - 1) : n - 1).replace(/[,;:.\s]+$/, '') + '…');

export function loadSeo(PROJ, OUT, project) {
  const f = path.join(PROJ, 'seo.json');
  const seo = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : { pages: {}, images: {} };
  seo.pages = seo.pages || {}; seo.images = seo.images || {};
  const base = project.url ? project.url.replace(/\/+$/, '') + '/' : null;
  // Favicon et image de partage fournis
  const favicon = ['favicon.svg', 'favicon.png', 'favicon.ico'].find(n => fs.existsSync(path.join(PROJ, n)));
  if (favicon) fs.copyFileSync(path.join(PROJ, favicon), path.join(OUT, favicon));
  const share = ['share.jpg', 'share.png', 'share.webp'].find(n => fs.existsSync(path.join(PROJ, n)));
  if (share) fs.copyFileSync(path.join(PROJ, share), path.join(OUT, 'assets', share));
  return { seo, base, favicon, share, indexable: !!project.indexable };
}

// Textes de page : title, description
export function pageMeta(ctx, project, page, bodyParts) {
  const own = ctx.seo.pages[`${page.page}@${page.lang}`] || ctx.seo.pages[page.page] || {};
  const isHome = /(^|\/)index\.html$/.test(page.file);
  const title = own.title || (isHome ? project.name : `${page.page} — ${project.name}`);
  let description = own.description;
  if (!description) {
    for (const p of bodyParts) {
      if (p.key === 'header' || p.key === 'footer') continue;
      const m = [...p.html.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/g)].map(x => strip(x[1])).find(t => t.length > 60);
      if (m) { description = clip(m, 155); break; }
    }
  }
  return { title, description: description || project.description || '', generated: !own.title || !own.description };
}

// Données structurées JSON-LD
export function jsonLd(ctx, project, page, sitePages, bodyHtml, meta) {
  const url = f => (ctx.base ? ctx.base + f.replace(/(^|\/)index\.html$/, '$1') : f);
  const graph = [];
  const orgId = (ctx.base || '') + '#organization';
  graph.push({ '@type': 'WebSite', '@id': (ctx.base || '') + '#website', name: project.name, url: ctx.base || undefined, inLanguage: page.lang || project.lang || 'fr', publisher: { '@id': orgId } });
  graph.push({ '@type': 'Organization', ...(project.organization || {}), '@id': orgId, name: (project.organization && project.organization.name) || project.name, url: ctx.base || undefined,
    logo: ctx.favicon && ctx.base ? ctx.base + ctx.favicon : undefined });
  graph.push({ '@type': 'WebPage', '@id': url(page.file) + '#webpage', url: ctx.base ? url(page.file) : undefined, name: meta.title, description: meta.description || undefined, isPartOf: { '@id': (ctx.base || '') + '#website' } });
  if (!/(^|\/)index\.html$/.test(page.file)) {
    graph.push({ '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: sitePages[0].page, item: ctx.base ? url(sitePages[0].file) : undefined },
      { '@type': 'ListItem', position: 2, name: page.page, item: ctx.base ? url(page.file) : undefined },
    ] });
  }
  // FAQ : chaque <details data-element="question"> → Question / réponse
  const qa = [...bodyHtml.matchAll(/<details[^>]*data-element="question"[^>]*>\s*<summary[^>]*>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/g)]
    .map(m => ({ q: strip(m[1]), a: strip(m[2]) })).filter(x => x.q && x.a);
  if (qa.length) graph.push({ '@type': 'FAQPage', mainEntity: qa.map(x => ({ '@type': 'Question', name: x.q, acceptedAnswer: { '@type': 'Answer', text: x.a } })) });
  const clean = JSON.parse(JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }));
  return `<script type="application/ld+json">${JSON.stringify(clean).replace(/</g, '\\u003c')}</script>`;
}

// Balises de tête
export function headTags(ctx, project, page, meta, firstImage) {
  const url = f => (ctx.base ? ctx.base + f.replace(/(^|\/)index\.html$/, '$1') : null);
  const img = ctx.share ? `assets/${ctx.share}` : firstImage;
  const abs = p => (p && ctx.base ? ctx.base + p : p);
  const t = [];
  t.push(`<title>${esc(meta.title)}</title>`);
  if (meta.description) t.push(`<meta name="description" content="${esc(meta.description)}">`);
  t.push(`<meta name="robots" content="${ctx.indexable && !page.is404 ? 'index, follow' : 'noindex, nofollow'}">`);
  if (url(page.file) && !page.is404) t.push(`<link rel="canonical" href="${url(page.file)}">`);
  t.push(`<meta property="og:type" content="website">`, `<meta property="og:site_name" content="${esc(project.name)}">`,
    `<meta property="og:title" content="${esc(meta.title)}">`, `<meta property="og:locale" content="${({ fr: 'fr_FR', en: 'en_GB', de: 'de_DE', it: 'it_IT', es: 'es_ES' })[page.lang || project.lang || 'fr'] || page.lang}">`);
  if (meta.description) t.push(`<meta property="og:description" content="${esc(meta.description)}">`);
  if (url(page.file)) t.push(`<meta property="og:url" content="${url(page.file)}">`);
  if (img) t.push(`<meta property="og:image" content="${abs(img)}">`, `<meta name="twitter:card" content="summary_large_image">`);
  if (ctx.favicon) t.push(`<link rel="icon" href="${ctx.favicon}"${ctx.favicon.endsWith('.svg') ? ' type="image/svg+xml"' : ''}>`);
  return t.map(x => '  ' + x).join('\n');
}

// Fichiers du site : robots.txt, sitemap.xml, llms.txt
export function siteFiles(ctx, project, OUT, entries) {
  const pages = entries.filter(e => !e.page.is404);
  const url = f => (ctx.base ? ctx.base + f.replace(/(^|\/)index\.html$/, '$1') : f);
  const robots = ctx.indexable
    ? `User-agent: *\nAllow: /\n${ctx.base ? `\nSitemap: ${ctx.base}sitemap.xml\n` : ''}`
    : `# Préproduction : indexation interdite (passer "indexable": true dans project.json à la mise en production)\nUser-agent: *\nDisallow: /\n`;
  fs.writeFileSync(path.join(OUT, 'robots.txt'), robots);
  if (ctx.base) {
    const today = new Date().toISOString().slice(0, 10);
    fs.writeFileSync(path.join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map(e => `  <url><loc>${url(e.page.file)}</loc><lastmod>${today}</lastmod></url>`).join('\n')}\n</urlset>\n`);
  }
  const llms = [`# ${project.name}`, '', `> ${project.description || (pages[0] && pages[0].meta.description) || ''}`, '', '## Pages', '',
    ...pages.map(e => `- [${e.page.page}](${url(e.page.file)})${e.meta.description ? ' : ' + e.meta.description : ''}`), ''];
  fs.writeFileSync(path.join(OUT, 'llms.txt'), llms.join('\n'));
}

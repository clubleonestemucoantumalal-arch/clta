/* Genera una página real (HTML estático) para cada proyecto de «Lo que hacemos en terreno».
 *
 * ¿Para qué? Google lee mucho mejor una página con su propio título, descripción, texto y fotos
 * que una página armada con JavaScript. Cada historia queda así como una página propia:
 *    https://clta.cl/terreno/<nombre-de-la-historia>.html
 * con datos estructurados (schema.org), foto para compartir y enlaces a las demás historias.
 *
 * También actualiza sitemap.xml y escribe terreno/index.html (el archivo completo, por mes).
 * Se ejecuta solo en GitHub (.github/workflows/terrenos.yml) cada vez que el panel publica.
 * A mano:  node scripts/generar-terrenos.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITIO = 'https://clta.cl';
const CLUB = 'Club de Leones Temuco Antumalal';
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

const leer = (r) => fs.readFileSync(path.join(RAIZ, r), 'utf8');
const D = JSON.parse(leer('data/contenido.json'));
const IMGS = JSON.parse(leer('data/imagenes.json'));

/* ───────── utilidades ───────── */
const plano = (s) => String(s == null ? '' : s)
  .replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
  .replace(/\s+/g, ' ').trim();
const esc = (s) => plano(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const slug = (s) => plano(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const idDe = (p) => p.id || slug(p.titulo);
const fechaLarga = (f) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(f || ''); return m ? `${+m[3]} de ${MESES[+m[2] - 1]} de ${m[1]}` : ''; };
const mesAnio = (f) => { const m = /^(\d{4})-(\d{2})/.exec(f || ''); return m ? `${MESES[+m[2] - 1]} ${m[1]}` : ''; };
const corta = (t, n) => { t = plano(t); if (t.length <= n) return t; const c = t.slice(0, n - 1); return c.slice(0, c.lastIndexOf(' ') > 60 ? c.lastIndexOf(' ') : n - 1).replace(/[,.;:\s]+$/, '') + '…'; };

/* Las fotos subidas desde el panel viven dentro de imagenes.json (en base64): se guardan como archivos para poder usarlas en HTML y en Google. */
function archivoDeFoto(ref) {
  ref = String(ref || '').trim();
  if (!ref) return '';
  if (ref.startsWith('img:')) {
    const clave = ref.slice(4), dato = IMGS[clave];
    const m = typeof dato === 'string' && /^data:image\/(\w+);base64,(.+)$/s.exec(dato);
    if (!m) return '';
    const ext = m[1] === 'jpeg' ? 'jpg' : m[1];
    const rel = `assets/img/proyectos/gen/${slug(clave)}.${ext}`;
    const destino = path.join(RAIZ, rel);
    const buf = Buffer.from(m[2], 'base64');
    fs.mkdirSync(path.dirname(destino), { recursive: true });
    if (!fs.existsSync(destino) || fs.statSync(destino).size !== buf.length) fs.writeFileSync(destino, buf);
    return rel;
  }
  if (/assets\/img\/fotos\/.*\.svg$/i.test(ref)) return '';   /* marcador de «sin foto» */
  if (/^https?:/i.test(ref)) return ref;
  return ref.replace(/^\//, '').replace(/\?.*$/, '');
}
const urlFoto = (rel) => (/^https?:/i.test(rel) ? rel : `${SITIO}/${rel}`);

/* Estilos: se toman de trabajo.html para que las páginas nuevas se vean igual */
const html0 = leer('trabajo.html');
const ESTILO = (/<style>([\s\S]*?)<\/style>/.exec(html0) || [, ''])[1];
const FUENTES = (/<link href="(https:\/\/fonts\.googleapis\.com[^"]+)"/.exec(html0) || [, ''])[1];

const proyectos = (D.proyectos || []).filter((p) => p && p.titulo).slice()
  .sort((a, b) => String(b.fecha || '').localeCompare(String(a.fecha || '')));
const usados = new Set();
proyectos.forEach((p) => { let s = idDe(p) || 'historia', k = s, n = 2; while (usados.has(k)) k = `${s}-${n++}`; usados.add(k); p.__slug = k; });

const SOBRE = 'El Club de Leones Temuco Antumalal es una organización de servicio voluntario, fundada en 1983 en Temuco (La Araucanía) y parte de Lions Clubs International. Trabajamos en salud, niñez, adultos mayores y apoyo a familias vulnerables.';

/* ───────── cabecera y pie comunes ───────── */
function cabeza({ titulo, descripcion, canonica, imagen, tipo = 'article', json, volver = ['/terreno/', 'Todo el trabajo en terreno'] }) {
  return `<!DOCTYPE html>
<html lang="es-CL">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(titulo)}</title>
<meta name="description" content="${esc(descripcion)}">
<link rel="canonical" href="${canonica}">
<meta name="robots" content="index, follow, max-image-preview:large">
<meta property="og:type" content="${tipo}">
<meta property="og:site_name" content="${CLUB}">
<meta property="og:locale" content="es_CL">
<meta property="og:url" content="${canonica}">
<meta property="og:title" content="${esc(titulo)}">
<meta property="og:description" content="${esc(descripcion)}">
<meta property="og:image" content="${imagen}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(titulo)}">
<meta name="twitter:description" content="${esc(descripcion)}">
<meta name="twitter:image" content="${imagen}">
<meta name="theme-color" content="#030A1F">
<link rel="icon" href="/assets/img/lions-international.png" type="image/png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="${FUENTES}" rel="stylesheet">
<script type="application/ld+json">${JSON.stringify(json)}</script>
<style>${ESTILO}
  .hero--simple { min-height: 0; background: #0B2260; } .hero--simple .hero__txt { padding-top: clamp(6rem, 14vh, 8rem); }
  .meses h2 { font: 400 clamp(1.6rem, 3vw, 2.2rem)/1 var(--f-tit); color: #fff; margin: 2rem 0 1rem; }
  .meses small { font: 600 .8rem/1 var(--f-txt); letter-spacing: .1em; text-transform: uppercase; color: rgba(255,255,255,.6); margin-left: .6rem; }
  .sobre { padding: 1.4rem 0 2.4rem; font-size: 1rem; color: rgba(255,255,255,.75); }
</style>
</head>
<body>
<header class="barra">
  <a class="barra__marca" href="/" aria-label="${CLUB}, inicio">
    <img src="/assets/img/lions-international.png" alt="" width="48" height="48"><span>Leones Temuco Antumalal</span>
  </a>
  <a class="pill" href="${volver[0]}">&larr; ${volver[1]}</a>
</header>
`;
}
const pie = `<footer><div class="wrap"><span>${CLUB} · Distrito T-4 · Nosotros Servimos</span><span>${JSON.parse(leer('data/guias.json')).map((g) => `<a href="/guias/${g.id}.html">${g.enlace}</a> · `).join('')}<a href="/voluntariado-temuco.html">Voluntariado en Temuco</a> · <a href="/">Ir al sitio principal</a></span></div></footer>
<script src="/assets/js/visitas.js?v=2" defer></script>
</body>
</html>
`;

/* ───────── una página por proyecto ───────── */
function paginaProyecto(p, i) {
  const titulo = plano(p.titulo);
  const url = `${SITIO}/terreno/${p.__slug}.html`;
  const fotos = [p.imagen, p.foto2, p.foto3, p.foto4, p.foto5, p.foto6].map(archivoDeFoto).filter(Boolean);
  const resumen = plano(p.texto) || corta(p.cuerpo, 150);
  const descripcion = corta(`${resumen} ${CLUB}, Temuco.`, 158);
  const tituloPag = `${titulo} | ${titulo.length > 38 ? 'Leones Temuco Antumalal' : CLUB}`;
  const parrafos = String(p.cuerpo || p.texto || '').split(/\n\s*\n/).map(plano).filter(Boolean);
  const cifras = [];
  if (p.personas) cifras.push([plano(p.personas), 'Personas beneficiadas']);
  if (p.fecha) cifras.push([fechaLarga(p.fecha), 'Fecha']);
  if (p.lugar) cifras.push([plano(p.lugar), 'Lugar']);
  const otros = proyectos.filter((x) => x !== p).slice(0, 3);
  const imagenOg = fotos[0] ? urlFoto(fotos[0]) : `${SITIO}/assets/img/compartir.jpg`;

  const json = [
    {
      '@context': 'https://schema.org', '@type': 'Article',
      headline: corta(titulo, 110), description: resumen, inLanguage: 'es-CL',
      ...(p.fecha ? { datePublished: p.fecha, dateModified: p.fecha } : {}),
      image: fotos.length ? fotos.map(urlFoto) : [imagenOg],
      mainEntityOfPage: url,
      author: { '@type': 'Organization', name: CLUB, url: `${SITIO}/` },
      publisher: { '@type': 'Organization', name: CLUB, logo: { '@type': 'ImageObject', url: `${SITIO}/assets/img/lions-international.png` } },
      ...(p.tag ? { about: plano(p.tag) } : {}),
      ...(p.lugar ? { contentLocation: { '@type': 'Place', name: plano(p.lugar), address: { '@type': 'PostalAddress', addressRegion: 'La Araucanía', addressCountry: 'CL' } } } : {})
    },
    {
      '@context': 'https://schema.org', '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Inicio', item: `${SITIO}/` },
        { '@type': 'ListItem', position: 2, name: 'Trabajo en terreno', item: `${SITIO}/terreno/` },
        { '@type': 'ListItem', position: 3, name: titulo, item: url }
      ]
    }
  ];

  let h = cabeza({ titulo: tituloPag, descripcion, canonica: url, imagen: imagenOg, json });
  h += `<main>
<section class="hero${fotos[0] ? '' : ' hero--simple'}">
${fotos[0] ? `  <div class="hero__img"><img src="/${fotos[0].replace(/^\//, '')}" alt="${esc(titulo)}" fetchpriority="high"></div>\n` : ''}  <div class="hero__txt wrap">
    <div class="chips">${p.fecha ? `<span class="chip">${esc(mesAnio(p.fecha))}</span>` : ''}${p.tag ? `<span class="chip chip--l">${esc(plano(p.tag).replace(/^[^·]*·\s*/, '') || p.tag)}</span>` : ''}</div>
    <h1>${esc(titulo)}</h1>
    <p class="hero__bajada">${esc(resumen)}</p>
  </div>
</section>
`;
  if (cifras.length) h += `<div class="wrap"><div class="cifras">${cifras.map(([a, b]) => `<div class="cifra"><b>${esc(a)}</b><span>${b}</span></div>`).join('')}</div></div>\n`;
  const mitad = Math.ceil(parrafos.length / 2);
  h += `<article class="relato estrecho">\n${parrafos.map((t, k) => `<p>${esc(t)}</p>${k === mitad - 1 && p.cita && parrafos.length > 2 ? `\n<blockquote class="cita">${esc(p.cita)}</blockquote>` : ''}`).join('\n')}\n</article>\n`;
  if (fotos.length > 1) {
    h += `<section class="galeria wrap"><h2>Así se vivió</h2><div class="galeria__rej">\n${fotos.slice(1).map((f) => `<a class="foto" href="/${f.replace(/^\//, '')}" target="_blank" rel="noopener"><img src="/${f.replace(/^\//, '')}" alt="Foto de ${esc(titulo)}" loading="lazy"></a>`).join('\n')}\n</div></section>\n`;
  }
  h += `<div class="estrecho sobre"><p>${SOBRE}</p></div>
<section class="unete estrecho"><div><h2>¿Quieres ser parte de esto?</h2><p>Hacemos este trabajo con voluntarios como tú.</p></div><a class="btn" href="/#unete">Súmate al club</a></section>
`;
  if (otros.length) {
    h += `<section class="mas"><div class="wrap"><h2>Más trabajo en terreno</h2><div class="mas__rej">\n${otros.map((o) => {
      const fo = archivoDeFoto(o.imagen);
      return `<a class="mini" href="/terreno/${o.__slug}.html">${fo ? `<div class="mini__img"><img src="/${fo.replace(/^\//, '')}" alt="" loading="lazy"></div>` : ''}<div class="mini__c">${o.fecha ? `<small>${esc(mesAnio(o.fecha))}</small>` : ''}<h3>${esc(o.titulo)}</h3></div></a>`;
    }).join('\n')}\n</div><div class="mas__todo"><a class="btn" href="/terreno/">Ver todo el archivo</a><a class="btn btn--l" href="/#proyectos">Volver al sitio</a></div></div></section>\n`;
  }
  h += `</main>\n` + pie;
  return h;
}

/* ───────── archivo completo: /terreno/ ───────── */
function paginaIndice() {
  const url = `${SITIO}/terreno/`;
  const grupos = new Map();
  proyectos.forEach((p) => { const k = /^\d{4}-\d{2}/.exec(p.fecha || '')?.[0] || 'sin-fecha'; (grupos.get(k) || grupos.set(k, []).get(k)).push(p); });
  const claves = [...grupos.keys()].filter((k) => k !== 'sin-fecha').sort().reverse();
  if (grupos.has('sin-fecha')) claves.push('sin-fecha');
  const descripcion = `Todo lo que hacemos en terreno: operativos de salud, ayuda a familias, adultos mayores, niñez y comunidad. ${CLUB}, Temuco.`;
  const json = [
    { '@context': 'https://schema.org', '@type': 'CollectionPage', name: `Trabajo en terreno · ${CLUB}`, url, description: descripcion, inLanguage: 'es-CL',
      isPartOf: { '@type': 'WebSite', name: CLUB, url: `${SITIO}/` } },
    { '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: proyectos.map((p, k) => ({ '@type': 'ListItem', position: k + 1, url: `${SITIO}/terreno/${p.__slug}.html`, name: plano(p.titulo) })) },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Inicio', item: `${SITIO}/` }, { '@type': 'ListItem', position: 2, name: 'Trabajo en terreno', item: url }] }
  ];
  let h = cabeza({ titulo: `Trabajo en terreno | ${CLUB}`, descripcion, canonica: url, imagen: `${SITIO}/assets/img/compartir.jpg`, tipo: 'website', json });
  h += `<main>
<section class="hero hero--simple"><div class="hero__txt wrap"><div class="chips"><span class="chip">${proyectos.length} historias</span></div>
<h1>Lo que hacemos en terreno</h1>
<p class="hero__bajada">Operativos de salud, ayuda a familias, adultos mayores, niñez y comunidad. El trabajo del ${CLUB}, contado por quienes lo hacemos.</p></div></section>
<section class="mas meses"><div class="wrap">\n`;
  claves.forEach((k) => {
    const lista = grupos.get(k);
    const nombre = k === 'sin-fecha' ? 'Otras actividades' : mesAnio(k + '-01');
    h += `<h2 style="color:#08163F">${esc(nombre)}<small style="color:#8a6d00">${lista.length} ${lista.length === 1 ? 'actividad' : 'actividades'}</small></h2><div class="mas__rej">\n`;
    lista.forEach((o) => {
      const fo = archivoDeFoto(o.imagen);
      h += `<a class="mini" href="/terreno/${o.__slug}.html">${fo ? `<div class="mini__img"><img src="/${fo.replace(/^\//, '')}" alt="" loading="lazy"></div>` : ''}<div class="mini__c">${o.tag ? `<small>${esc(o.tag)}</small>` : ''}<h3>${esc(o.titulo)}</h3><p style="font-size:.95rem;color:#3B4A76">${esc(corta(o.texto, 130))}</p></div></a>\n`;
    });
    h += `</div>\n`;
  });
  h += `</div></section>\n</main>\n` + pie;
  return h;
}

/* ───────── escribir todo ───────── */
const dirT = path.join(RAIZ, 'terreno');
fs.mkdirSync(dirT, { recursive: true });
const esperados = new Set(['index.html']);
proyectos.forEach((p, i) => { fs.writeFileSync(path.join(dirT, `${p.__slug}.html`), paginaProyecto(p, i)); esperados.add(`${p.__slug}.html`); });
fs.writeFileSync(path.join(dirT, 'index.html'), paginaIndice());
/* si un proyecto se elimina en el panel, su página también se retira */
fs.readdirSync(dirT).filter((f) => f.endsWith('.html') && !esperados.has(f)).forEach((f) => fs.unlinkSync(path.join(dirT, f)));

/* sitemap: se reemplazan solo las páginas de terreno; lo demás queda igual */
let mapa = leer('sitemap.xml');
mapa = mapa.replace(/\s*<url>\s*<loc>https:\/\/clta\.cl\/trabajo\.html\?id=[^<]*<\/loc>[\s\S]*?<\/url>/g, '');
mapa = mapa.replace(/\s*<!-- terrenos:inicio -->[\s\S]*?<!-- terrenos:fin -->/, '');
const bloque = ['  <!-- terrenos:inicio -->',
  `  <url>\n    <loc>${SITIO}/terreno/</loc>\n    <changefreq>weekly</changefreq>\n    <priority>0.8</priority>\n  </url>`,
  ...proyectos.map((p) => `  <url>\n    <loc>${SITIO}/terreno/${p.__slug}.html</loc>${/^\d{4}-\d{2}-\d{2}/.test(p.fecha || '') ? `\n    <lastmod>${p.fecha.slice(0, 10)}</lastmod>` : ''}\n    <priority>0.6</priority>\n  </url>`),
  '  <!-- terrenos:fin -->'].join('\n');
mapa = mapa.replace('</urlset>', bloque + '\n</urlset>');
fs.writeFileSync(path.join(RAIZ, 'sitemap.xml'), mapa);

console.log(`Páginas de terreno: ${proyectos.length} + índice. Sitemap actualizado.`);

/* ───────── fotos del panel como archivos sueltos ─────────
   imagenes.json pesa varios MB (fotos en base64). La portada y el blog leen este índice
   pequeño (clave → archivo) y solo bajan imagenes.json si falta alguna foto nueva. */
const mapaFotos = {};
Object.keys(IMGS).filter((k) => !k.startsWith('_')).forEach((k) => { const rel = archivoDeFoto(`img:${k}`); if (rel) mapaFotos[k] = rel; });
fs.writeFileSync(path.join(RAIZ, 'data/imagenes-archivos.json'), JSON.stringify(mapaFotos, null, 1) + '\n');

/* ───────── artículos del blog en el sitemap ───────── */
const articulos = (D.articulos || []).filter((a) => a && a.titulo && plano(a.cuerpo || a.texto));
let mapa2 = leer('sitemap.xml');
mapa2 = mapa2.replace(/\s*<url>\s*<loc>https:\/\/clta\.cl\/articulo\.html\?id=[^<]*<\/loc>[\s\S]*?<\/url>/g, '');
mapa2 = mapa2.replace(/\s*<!-- articulos:inicio -->[\s\S]*?<!-- articulos:fin -->/, '');
const bloqueA = ['  <!-- articulos:inicio -->',
  ...articulos.map((a) => `  <url>\n    <loc>${SITIO}/articulo.html?id=${encodeURIComponent(a.id || slug(a.titulo))}</loc>${/^\d{4}-\d{2}-\d{2}/.test(a.fecha || '') ? `\n    <lastmod>${a.fecha.slice(0, 10)}</lastmod>` : ''}\n    <priority>0.6</priority>\n  </url>`),
  '  <!-- articulos:fin -->'].join('\n');
mapa2 = mapa2.replace('  <!-- terrenos:inicio -->', bloqueA + '\n  <!-- terrenos:inicio -->');
fs.writeFileSync(path.join(RAIZ, 'sitemap.xml'), mapa2);

/* ───────── texto de la portada que Google puede leer sin JavaScript ─────────
   Va dentro de <div id="app"> en index.html; al cargar, el diseño animado lo reemplaza. */
{
  const I = D.identidad || {}, C = D.contacto || {}, R = D.redes || {};
  const anio = String(I.fundacion || '1983').slice(0, 4);
  const ultimos = proyectos.slice(0, 8);
  const art = articulos.slice().sort((a, b) => String(b.fecha || '').localeCompare(String(a.fecha || ''))).slice(0, 5);
  const causas = (D.causas || []).map((c) => plano(c.titulo || c.nombre)).filter(Boolean);
  let s = `<!-- portada-estatica:inicio -->
<div class="estatica" style="max-width:860px;margin:0 auto;padding:7rem 1.25rem 3rem;color:#fff">
<h1>Club de Leones Temuco Antumalal</h1>
<p>${esc(I.lema || 'Nosotros Servimos')} · Club de Leones de Temuco, La Araucanía, fundado en ${anio}. ${esc(I.distrito || 'Distrito T-4')}.</p>
<p>${esc(SOBRE)}</p>
<h2>¿Qué es el Club de Leones?</h2>
<p>Los clubes de Leones forman parte de Lions Clubs International, una red mundial de clubes de servicio fundada en 1917 por Melvin Jones. Cada club reúne a vecinas y vecinos que, como voluntarios, trabajan por su comunidad bajo el lema «Nosotros Servimos». En Temuco, nuestro club sirve desde ${anio}.</p>
<h2>Voluntariado en Temuco</h2>
<p>Si buscas hacer voluntariado en Temuco, puedes sumarte a nuestras campañas de salud, visión, diabetes, cáncer infantil y ayuda a familias, o colaborar con donaciones. <a href="/voluntariado-temuco.html">Así puedes sumarte como voluntario</a>.</p>
${causas.length ? `<h2>Nuestras causas</h2>\n<ul>${causas.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>\n` : ''}<h2>Lo que hacemos en terreno</h2>
<ul>
${ultimos.map((p) => `<li><a href="/terreno/${p.__slug}.html">${esc(p.titulo)}</a>${p.fecha ? ` (${esc(fechaLarga(p.fecha))})` : ''}</li>`).join('\n')}
</ul>
<p><a href="/terreno/">Ver todo el trabajo en terreno</a></p>
${art.length ? `<h2>Blog</h2>\n<ul>\n${art.map((a) => `<li><a href="/articulo.html?id=${encodeURIComponent(a.id || slug(a.titulo))}">${esc(a.titulo)}</a></li>`).join('\n')}\n</ul>\n` : ''}<h2>Contacto</h2>
<p>Reuniones: ${esc(C.horario || '')}${C.direccion ? ` · ${esc(C.direccion)}` : ''}. Correo: <a href="mailto:${esc(C.email || 'info@clta.cl')}">${esc(C.email || 'info@clta.cl')}</a>${R.instagram ? ` · <a href="${esc(R.instagram)}">Instagram</a>` : ''}.</p>
</div>
<!-- portada-estatica:fin -->`;
  let idx = leer('index.html');
  idx = idx.replace(/<div id="app">[\s\S]*?<\/div><\/main>/, `<div id="app">\n${s}\n</div></main>`);
  fs.writeFileSync(path.join(RAIZ, 'index.html'), idx);
}
console.log('Fotos sueltas, artículos en el sitemap y texto de portada listos.');

/* ───────── una página real por artículo del blog: /blog/<id>.html ───────── */
{
  const dirB = path.join(RAIZ, 'blog');
  fs.mkdirSync(dirB, { recursive: true });
  const hechos = new Set();
  const lista = articulos.slice().sort((a, b) => String(b.fecha || '').localeCompare(String(a.fecha || '')));
  lista.forEach((a) => {
    const id = a.id || slug(a.titulo);
    const titulo = plano(a.titulo);
    const url = `${SITIO}/blog/${id}.html`;
    const foto = archivoDeFoto(a.imagen);
    const imagenOg = foto ? urlFoto(foto) : `${SITIO}/assets/img/compartir.jpg`;
    const resumen = plano(a.texto) || corta(a.cuerpo, 150);
    const bloques = String(a.cuerpo || a.texto || '').split(/\n\s*\n/).map((t) => t.trim()).filter(Boolean);
    const fuentes = Array.isArray(a.fuentes) ? a.fuentes.filter((x) => x && (x.texto || x.url)) : [];
    const json = [
      { '@context': 'https://schema.org', '@type': 'BlogPosting', headline: corta(titulo, 110), description: resumen, inLanguage: 'es-CL',
        ...(a.fecha ? { datePublished: a.fecha, dateModified: a.fecha } : {}), image: [imagenOg], mainEntityOfPage: url,
        author: plano(a.autor) ? { '@type': 'Person', name: plano(a.autor) } : { '@type': 'Organization', name: CLUB, url: `${SITIO}/` },
        publisher: { '@type': 'Organization', name: CLUB, logo: { '@type': 'ImageObject', url: `${SITIO}/assets/img/lions-international.png` } } },
      { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Inicio', item: `${SITIO}/` },
        { '@type': 'ListItem', position: 2, name: 'Blog', item: `${SITIO}/articulos.html` },
        { '@type': 'ListItem', position: 3, name: titulo, item: url }] }
    ];
    let h = cabeza({ titulo: `${titulo} | ${titulo.length > 38 ? 'Leones Temuco Antumalal' : CLUB}`, descripcion: corta(`${resumen} ${CLUB}, Temuco.`, 158), canonica: url, imagen: imagenOg, json, volver: ['/articulos.html', 'Blog Leones Antumalal'] });
    h += `<main>
<section class="hero${foto ? '' : ' hero--simple'}">
${foto ? `  <div class="hero__img"><img src="/${foto.replace(/^\//, '')}" alt="${esc(titulo)}" fetchpriority="high"></div>\n` : ''}  <div class="hero__txt wrap">
    <div class="chips">${a.fecha ? `<span class="chip">${esc(fechaLarga(a.fecha))}</span>` : ''}${a.tag ? `<span class="chip chip--l">${esc(a.tag)}</span>` : ''}</div>
    <h1>${esc(titulo)}</h1>
    <p class="hero__bajada">${esc(resumen)}</p>${plano(a.autor) ? `\n    <p class="hero__bajada">Por ${esc(a.autor)}</p>` : ''}
  </div>
</section>
<article class="relato estrecho">
${bloques.map((t, k) => (/^##\s/.test(t) ? `<h2 style="font:400 clamp(1.5rem,3vw,2rem)/1.15 var(--f-tit);margin:2.2rem 0 .8rem">${esc(t.replace(/^##\s+/, ''))}</h2>` : `<p>${esc(t)}</p>`) + (k === Math.ceil(bloques.length / 2) - 1 && a.cita ? `\n<blockquote class="cita">${esc(a.cita)}</blockquote>` : '')).join('\n')}
${a.enlace ? `<p><a href="${esc(a.enlace)}" rel="noopener" target="_blank">${esc(a.enlaceTexto || 'Ver más')}</a>${a.videoCredito ? ` · <small>${esc(a.videoCredito)}</small>` : ''}</p>` : ''}
${fuentes.length ? `<h2 style="font:400 1.4rem/1.2 var(--f-tit);margin:2.2rem 0 .8rem">Fuentes</h2>\n<ol style="font-size:.95rem">${fuentes.map((x) => `<li>${esc(x.texto || x.url)}${x.url ? ` <a href="${esc(x.url)}" rel="noopener nofollow" target="_blank">Ver fuente</a>` : ''}</li>`).join('')}</ol>` : ''}
</article>
<div class="estrecho sobre"><p>${SOBRE}</p></div>
<section class="unete estrecho"><div><h2>¿Quieres ser parte de esto?</h2><p>Hacemos este trabajo con voluntarios como tú.</p></div><a class="btn" href="/#unete">Súmate al club</a></section>
<section class="mas"><div class="wrap"><h2>Más del blog</h2><div class="mas__rej">
${lista.filter((x) => x !== a).slice(0, 3).map((o) => { const fo = archivoDeFoto(o.imagen); return `<a class="mini" href="/blog/${o.id || slug(o.titulo)}.html">${fo ? `<div class="mini__img"><img src="/${fo.replace(/^\//, '')}" alt="" loading="lazy"></div>` : ''}<div class="mini__c">${o.fecha ? `<small>${esc(fechaLarga(o.fecha))}</small>` : ''}<h3>${esc(o.titulo)}</h3></div></a>`; }).join('\n')}
</div><div class="mas__todo"><a class="btn" href="/articulos.html">Ver todo el blog</a><a class="btn btn--l" href="/terreno/">Trabajo en terreno</a></div></div></section>
</main>
` + pie;
    fs.writeFileSync(path.join(dirB, `${id}.html`), h);
    hechos.add(`${id}.html`);
  });
  fs.readdirSync(dirB).filter((f) => f.endsWith('.html') && !hechos.has(f)).forEach((f) => fs.unlinkSync(path.join(dirB, f)));
  /* en el sitemap y en la portada, la dirección real del artículo es /blog/<id>.html */
  let m = leer('sitemap.xml').replace(/https:\/\/clta\.cl\/articulo\.html\?id=([^<]+)/g, (_, id) => `${SITIO}/blog/${decodeURIComponent(id)}.html`);
  fs.writeFileSync(path.join(RAIZ, 'sitemap.xml'), m);
  let ix = leer('index.html').replace(/href="\/articulo\.html\?id=([^"]+)"/g, (_, id) => `href="/blog/${decodeURIComponent(id)}.html"`);
  fs.writeFileSync(path.join(RAIZ, 'index.html'), ix);
  console.log(`Páginas del blog: ${hechos.size}.`);
}

/* ───────── preguntas frecuentes en formato de Google (FAQPage) dentro de index.html ───────── */
{
  const faq = (D.faq || []).filter((q) => q && plano(q.pregunta) && plano(q.respuesta));
  let ix = leer('index.html').replace(/\s*<script type="application\/ld\+json" id="faq-ld">[\s\S]*?<\/script>/, '');
  if (faq.length) {
    const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map((q) => ({ '@type': 'Question', name: plano(q.pregunta), acceptedAnswer: { '@type': 'Answer', text: plano(q.respuesta) } })) };
    ix = ix.replace('<meta property="og:type"', `<script type="application/ld+json" id="faq-ld">${JSON.stringify(ld)}</script>\n<meta property="og:type"`);
    const bloque = `<h2>Preguntas frecuentes</h2>\n${faq.map((q) => `<h3>${esc(q.pregunta)}</h3>\n<p>${esc(q.respuesta)}</p>`).join('\n')}\n<h2>Contacto</h2>`;
    ix = ix.replace(/(<!-- portada-estatica:inicio -->[\s\S]*?)<h2>Contacto<\/h2>/, (_, antes) => antes + bloque);
  }
  fs.writeFileSync(path.join(RAIZ, 'index.html'), ix);
  console.log(`Preguntas frecuentes: ${faq.length}.`);
}

/* ───────── página «Voluntariado en Temuco» (/voluntariado-temuco.html) ─────────
   Responde a quien busca voluntariado en Temuco. Todo sale de contenido.json, así se mantiene al día. */
{
  const I = D.identidad || {}, C = D.contacto || {}, T = D.textos || {};
  const anio = String(I.fundacion || '1983').slice(0, 4);
  const url = `${SITIO}/voluntariado-temuco.html`;
  const faq = (D.faq || []).filter((q) => q && plano(q.pregunta) && plano(q.respuesta));
  const resp = (re) => { const q = faq.find((x) => re.test(plano(x.pregunta))); return q ? plano(q.respuesta) : ''; };
  const causas = (D.causas || []).filter((c) => plano(c.titulo));
  const club = ((T.club && T.club.parrafos) || []).map((p) => plano(String(p).replace(/<[^>]+>/g, ''))).filter(Boolean);
  const recientes = proyectos.slice(0, 6);
  const correo = C.email || 'info@clta.cl';
  const descripcion = corta(`Voluntariado en Temuco con el ${CLUB}: salud, visión, diabetes, cáncer infantil, hambre y ayuda a familias. Reuniones ${plano(C.horario)}. Súmate.`, 158);
  const imagenOg = recientes[0] && archivoDeFoto(recientes[0].imagen) ? urlFoto(archivoDeFoto(recientes[0].imagen)) : `${SITIO}/assets/img/compartir.jpg`;
  const json = [
    { '@context': 'https://schema.org', '@type': 'WebPage', name: 'Voluntariado en Temuco', url, description: descripcion, inLanguage: 'es-CL',
      about: { '@type': 'NGO', name: CLUB, url: `${SITIO}/`, email: correo, address: { '@type': 'PostalAddress', addressLocality: 'Temuco', addressRegion: 'La Araucanía', addressCountry: 'CL' } } },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Inicio', item: `${SITIO}/` },
      { '@type': 'ListItem', position: 2, name: 'Voluntariado en Temuco', item: url }] }
  ];
  const h2 = (t) => `<h2 style="font:400 clamp(1.6rem,3vw,2.2rem)/1.15 var(--f-tit);margin:2.6rem 0 .9rem">${t}</h2>`;
  const pasos = [
    ['Escríbenos', `Cuéntanos quién eres y en qué te gustaría ayudar, por el <a href="/#contacto">formulario de contacto</a> o a <a href="mailto:${esc(correo)}">${esc(correo)}</a>.`],
    ['Ven a una sesión', `Te invitamos a una de nuestras reuniones: ${esc(plano(C.horario))}${C.direccion ? `, en ${esc(plano(C.direccion))}` : ''}.`],
    ['Súmate a una actividad', 'Participa en un operativo, una campaña o una entrega. Cada persona aporta según su tiempo y su realidad.'],
    ['Hazte socio, si quieres', esc(resp(/socio/i)) || 'Si quieres comprometerte más, puedes ingresar como socio del club.']
  ];
  let h = cabeza({ titulo: `Voluntariado en Temuco | ${CLUB}`, descripcion, canonica: url, imagen: imagenOg, tipo: 'website', json, volver: ['/', 'Ir al sitio principal'] });
  h += `<main>
<section class="hero hero--simple"><div class="hero__txt wrap"><div class="chips"><span class="chip">Desde ${anio}</span><span class="chip chip--l">Temuco · La Araucanía</span></div>
<h1>Voluntariado en Temuco</h1>
<p class="hero__bajada">¿Quieres ayudar en tu ciudad? En el ${CLUB} vecinas y vecinos de Temuco donamos nuestro tiempo para ir en ayuda de quien más lo necesita. No hace falta experiencia: solo ganas de servir.</p>
<p style="margin-top:1.4rem;display:flex;gap:.8rem;flex-wrap:wrap"><a class="btn" href="/#unete">Quiero sumarme</a><a class="btn btn--l" href="mailto:${esc(correo)}?subject=${encodeURIComponent('Quiero ser voluntario')}">Escribir un correo</a></p>
</div></section>
<article class="relato estrecho">
${h2('Por qué sumarte al Club de Leones')}
${club.map((p) => `<p>${esc(p)}</p>`).join('\n')}
${h2('Dónde puedes ayudar')}
<ul style="padding-left:1.2rem">
${causas.map((c) => `<li style="margin:.5rem 0"><b>${esc(c.titulo)}.</b> ${esc(c.texto)}</li>`).join('\n')}
</ul>
${h2('Cómo sumarte, paso a paso')}
<ol style="padding-left:1.2rem">
${pasos.map(([t, d]) => `<li style="margin:.7rem 0"><b>${t}.</b> ${d}</li>`).join('\n')}
</ol>
${h2('Lo que necesitas saber')}
${[[/cu[aá]ndo y d[oó]nde/i, '¿Cuándo y dónde nos reunimos?'], [/profesi[oó]n|edad/i, '¿Hay requisitos de edad o profesión?'], [/tiempo/i, '¿Cuánto tiempo requiere?'], [/dinero/i, '¿A dónde va lo que se recauda?']].map(([re, t]) => resp(re) ? `<h3 style="font:600 1.05rem/1.3 var(--f-txt);margin:1.4rem 0 .4rem">${t}</h3>\n<p>${esc(resp(re))}</p>` : '').join('\n')}
${h2('Otras formas de ayudar')}
<p>Si no puedes comprometer tiempo, también puedes <a href="/#dona">colaborar con una donación</a>. ${resp(/empresa/i) ? `Las empresas también pueden auspiciar una campaña: ${esc(resp(/empresa/i).replace(/^Por supuesto\.\s*/, '').replace(/^./, (x) => x.toLowerCase()))} ` : ''}Y si conoces a alguien que necesita ayuda, ${esc((resp(/solicitar ayuda/i) || '').replace(/^Sí\.\s*/, '').replace(/^./, (x) => x.toLowerCase()))}</p>
${h2('Lo que hicimos hace poco')}
<p>Así se ve el voluntariado en la práctica. Estas son algunas de nuestras últimas actividades en terreno:</p>
<ul style="padding-left:1.2rem">
${recientes.map((p) => `<li style="margin:.5rem 0"><a href="/terreno/${p.__slug}.html">${esc(p.titulo)}</a>${p.fecha ? ` · ${esc(fechaLarga(p.fecha))}` : ''}${p.personas ? ` · ${esc(p.personas)} personas beneficiadas` : ''}</li>`).join('\n')}
</ul>
<p><a href="/terreno/">Ver todo el trabajo en terreno</a></p>
</article>
<section class="unete estrecho"><div><h2>¿Te sumas?</h2><p>Escríbenos y te invitamos a nuestra próxima sesión.</p></div><a class="btn" href="/#unete">Quiero ser voluntario</a></section>
</main>
` + pie;
  fs.writeFileSync(path.join(RAIZ, 'voluntariado-temuco.html'), h);
  let m = leer('sitemap.xml').replace(/\s*<!-- voluntariado:inicio -->[\s\S]*?<!-- voluntariado:fin -->/, '');
  m = m.replace('  <!-- articulos:inicio -->', `  <!-- voluntariado:inicio -->\n  <url>\n    <loc>${url}</loc>\n    <changefreq>monthly</changefreq>\n    <priority>0.8</priority>\n  </url>\n  <!-- voluntariado:fin -->\n  <!-- articulos:inicio -->`);
  fs.writeFileSync(path.join(RAIZ, 'sitemap.xml'), m);
  console.log('Página de voluntariado lista.');
}

/* ───────── guías fijas: /guias/<id>.html ─────────
   Respuestas a búsquedas frecuentes. Viven en data/guias.json (aparte del panel, para que un borrador no las pise).
   También escribe assets/js/guias.js (enlaces al final de la portada) y llms.txt (resumen para asistentes de IA). */
{
  const guias = JSON.parse(leer('data/guias.json'));
  const dirG = path.join(RAIZ, 'guias');
  fs.mkdirSync(dirG, { recursive: true });
  const h2 = (t) => `<h2 style="font:400 clamp(1.5rem,3vw,2rem)/1.15 var(--f-tit);margin:2.2rem 0 .8rem">${esc(t)}</h2>`;
  const enlazar = (t) => esc(t).replace(/info@clta\.cl/g, '<a href="mailto:info@clta.cl">info@clta.cl</a>');
  const hechos = new Set();
  guias.forEach((g) => {
    const url = `${SITIO}/guias/${g.id}.html`;
    const org = { '@type': 'Organization', '@id': `${SITIO}/#club`, name: CLUB, url: `${SITIO}/` };
    const json = [
      { '@context': 'https://schema.org', '@type': 'Article', headline: corta(g.titulo, 110), description: g.resumen, inLanguage: 'es-CL',
        datePublished: g.fecha, dateModified: g.fecha, image: [`${SITIO}/assets/img/compartir.jpg`], mainEntityOfPage: url, author: org,
        publisher: { ...org, logo: { '@type': 'ImageObject', url: `${SITIO}/assets/img/lions-international.png` } },
        ...(g.fuentes.length ? { citation: g.fuentes.map((f) => f.url) } : {}) },
      { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: g.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
      { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Inicio', item: `${SITIO}/` },
        { '@type': 'ListItem', position: 2, name: g.titulo, item: url }] }
    ];
    let h = cabeza({ titulo: `${g.titulo} | Leones Temuco Antumalal`, descripcion: corta(g.resumen, 158), canonica: url, imagen: `${SITIO}/assets/img/compartir.jpg`, json, volver: ['/', 'Ir al sitio principal'] });
    h += `<main>
<section class="hero hero--simple"><div class="hero__txt wrap"><div class="chips"><span class="chip">Guía</span><span class="chip chip--l">Actualizada el ${esc(fechaLarga(g.fecha))}</span></div>
<h1>${esc(g.titulo)}</h1>
<p class="hero__bajada">${esc(g.resumen)}</p></div></section>
<article class="relato estrecho">
${g.secciones.map((s) => `${h2(s.h)}\n${s.p.map((t) => `<p>${enlazar(t)}</p>`).join('\n')}`).join('\n')}
${h2('Preguntas frecuentes')}
${g.faq.map((f) => `<h3 style="font:600 1.05rem/1.3 var(--f-txt);margin:1.4rem 0 .4rem">${esc(f.q)}</h3>\n<p>${enlazar(f.a)}</p>`).join('\n')}
${g.fuentes.length ? `${h2('Fuentes')}\n<ul>${g.fuentes.map((f) => `<li><a href="${esc(f.url)}" rel="noopener" target="_blank">${esc(f.texto)}</a></li>`).join('')}</ul>` : ''}
${h2('Otras guías')}
<ul>${guias.filter((x) => x !== g).map((x) => `<li><a href="/guias/${x.id}.html">${esc(x.enlace)}</a></li>`).join('')}<li><a href="/voluntariado-temuco.html">Voluntariado en Temuco</a></li></ul>
</article>
<section class="unete estrecho"><div><h2>¿Quieres ser parte de esto?</h2><p>Escríbenos y te invitamos a nuestra próxima sesión.</p></div><a class="btn" href="/#unete">Súmate al club</a></section>
</main>
` + pie;
    fs.writeFileSync(path.join(dirG, `${g.id}.html`), h);
    hechos.add(`${g.id}.html`);
  });
  fs.readdirSync(dirG).filter((f) => f.endsWith('.html') && !hechos.has(f)).forEach((f) => fs.unlinkSync(path.join(dirG, f)));

  let m = leer('sitemap.xml').replace(/\s*<!-- guias:inicio -->[\s\S]*?<!-- guias:fin -->/, '');
  const bloqueG = ['  <!-- guias:inicio -->', ...guias.map((g) => `  <url>\n    <loc>${SITIO}/guias/${g.id}.html</loc>\n    <lastmod>${g.fecha}</lastmod>\n    <priority>0.8</priority>\n  </url>`), '  <!-- guias:fin -->'].join('\n');
  fs.writeFileSync(path.join(RAIZ, 'sitemap.xml'), m.replace('</urlset>', `${bloqueG}\n</urlset>`));

  const enlaces = [...guias.map((g) => [`/guias/${g.id}.html`, g.enlace]), ['/voluntariado-temuco.html', 'Voluntariado en Temuco']];
  fs.writeFileSync(path.join(RAIZ, 'assets/js/guias.js'), `/* Lo genera scripts/generar-terrenos.mjs desde data/guias.json: no editar a mano. */\nwindow.GUIAS = ${JSON.stringify(enlaces)};\n`);
  const lista = `<h2>Guías</h2>\n<ul>\n${enlaces.map(([u, t]) => `<li><a href="${u}">${esc(t)}</a></li>`).join('\n')}\n</ul>\n<h2>Contacto</h2>`;
  fs.writeFileSync(path.join(RAIZ, 'index.html'), leer('index.html').replace(/(<!-- portada-estatica:inicio -->[\s\S]*?)<h2>Contacto<\/h2>/, (_, antes) => antes + lista));

  const C = D.contacto || {};
  const txt = `# ${CLUB}

> ${SOBRE}

- Ciudad: Temuco, Región de La Araucanía, Chile
- Fundación: 28 de marzo de 1983
- Causas: ${(D.causas || []).map((c) => plano(c.titulo)).filter(Boolean).join(', ')}
- Reuniones: ${plano(C.horario)}, ${plano(C.direccion)}
- Contacto: ${C.email || 'info@clta.cl'}

## Guías
${guias.map((g) => `- [${g.titulo}](${SITIO}/guias/${g.id}.html): ${g.resumen}`).join('\n')}

## Páginas principales
- [Inicio](${SITIO}/)
- [Voluntariado en Temuco](${SITIO}/voluntariado-temuco.html)
- [Trabajo en terreno](${SITIO}/terreno/)
- [Blog](${SITIO}/articulos.html)
- [Noticias](${SITIO}/noticias.html)
`;
  fs.writeFileSync(path.join(RAIZ, 'llms.txt'), txt);
  console.log(`Guías: ${guias.length}. llms.txt listo.`);
}

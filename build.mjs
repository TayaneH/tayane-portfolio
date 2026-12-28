// Construit le site dans site/ : node build.mjs   (aucune dépendance)
import fs from 'node:fs';
import { createHash } from 'node:crypto';
const read = f => JSON.parse(fs.readFileSync(new URL(f, import.meta.url), 'utf8'));
const cfg = read('content/site.json'), IMG = read('src/images.json');
const LANGS = ['fr', 'en', 'es'], T = Object.fromEntries(LANGS.map(l => [l, read(`content/${l}.json`)]));
const OUT = new URL('site/', import.meta.url);
const base = cfg.siteUrl.replace(/\/$/, '');
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;').replace(/'/g, '’');
const br = s => esc(s).replace(/\n/g, '<br>');
const percent = (a, b) => +(a / b * 100).toFixed(3) + '%';
const ASSETS = '../assets/';
// Numéro de version : change avec le CSS ou le JS, pour que le navigateur ne garde pas une ancienne copie.
const VER = createHash('sha1').update(fs.readFileSync(new URL('src/style.css', import.meta.url))).update(fs.readFileSync(new URL('src/app.js', import.meta.url))).digest('hex').slice(0, 8);

// Classe BEM + variantes : bem('card', { bordered: true, tall: false }) → "card card--bordered"
const bem = (block, modifiers = {}) => [block, ...Object.keys(modifiers).filter(m => modifiers[m]).map(m => `${block}--${m}`)].join(' ');

// Met le HTML en forme : refait le retrait de chaque ligne selon les balises ouvertes.
const VOID_TAGS = ['!doctype', 'meta', 'link', 'img', 'hr', 'br', 'input'];
function format(source) {
  let depth = 0;
  return source.split('\n').map(line => line.trim()).filter(Boolean).map(line => {
    const tags = [...line.matchAll(/<(\/?)([!a-z][\w-]*)[^>]*?(\/?)>/gi)].filter(([, , name, selfClosing]) => !selfClosing && !VOID_TAGS.includes(name.toLowerCase()));
    const closed = tags.filter(([, slash]) => slash).length, opened = tags.length - closed;
    if (line.startsWith('</')) depth--;
    const indented = '  '.repeat(depth) + line;
    depth += opened - closed + (line.startsWith('</') ? 1 : 0);
    return indented;
  }).join('\n') + '\n';
}


/* Images
   ========================================================================== */

// Image WebP 1x / 2x. width = largeur affichée sur ordinateur, mobile = largeur affichée sur mobile.
function img(name, alt, width, { eager, style, className, mobile = '92vw' } = {}) {
  const sizes = IMG[name], [w, h, file] = sizes[0];
  const attributes = [
    `src="${ASSETS}img/${file}"`,
    `srcset="${sizes.map(([sw, , sf]) => `${ASSETS}img/${sf} ${sw}w`).join(', ')}"`,
    `sizes="(max-width:767px) ${mobile}, ${width}px"`,
    `width="${w}" height="${h}" alt="${esc(alt)}"`,
    eager ? 'fetchpriority="high"' : 'loading="lazy" decoding="async"',
    className && `class="${className}"`,
    style && `style="${style}"`,
  ];
  return `<img ${attributes.filter(Boolean).join(' ')}>`;
}

const svg = (name, w, h, className = '') =>
  `<img src="${ASSETS}svg/${name}.svg" width="${w}" height="${h}" alt="" loading="lazy"${className ? ` class="${className}"` : ''}>`;

// Position en % dans une carte, pour rester fidèle à la maquette à toute taille.
const place = ([x, y, w, h], [cardW, cardH]) =>
  `left:${percent(x, cardW)};top:${percent(y, cardH)};width:${percent(w, cardW)};height:${percent(h, cardH)}`;

// Carte aux dimensions de la maquette.
const card = ([w, h], background, inner, { bordered } = {}) =>
  `<div class="${bem('card', { bordered })}" style="aspect-ratio:${w}/${h};background:${background};">${inner}</div>`;

// Image placée à un endroit précis de la carte : box = [x, y, largeur, hauteur] dans la maquette.
const placedImage = (name, alt, box, size, { stretched } = {}) =>
  img(name, alt, box[2], { className: bem('card__image', { placed: true, stretched }), style: place(box, size) });

// Image qui remplit la carte.
const coverImage = (name, alt, width, { mobile, top, faded } = {}) =>
  img(name, alt, width, { mobile, className: bem('card__image', { cover: true, top, faded }) });

const albaLogo = (x, y, w, size, alt) => `
  <div class="alba-logo" role="img" aria-label="${esc(alt)}" style="${place([x, y, w, w * 161.763 / 368.918], size)}">
    ${svg('alba-a', 145, 153, 'alba-logo__a')}
    ${svg('alba-lba', 216, 113, 'alba-logo__lba')}
  </div>`;


/* Une page
   ========================================================================== */

function page(lang, id) {
  const t = T[lang], ui = t.ui, alt = t.alt;
  const href = (target, l = lang) => `${l === lang ? '' : `../${l}/`}${T[l].slugs[target]}.html`;
  const hidden = text => `<span class="visually-hidden"> ${text}</span>`;
  const NEW_TAB = 'target="_blank" rel="noopener"';


  /* Petits blocs */

  const link = (text, url, className = 'link') =>
    `<a class="${className}" href="${url}">${esc(text)} <span aria-hidden="true">›</span></a>`;

  const externalLink = (text, url, className) =>
    `<a class="${className}" href="${url}" ${NEW_TAB}>${text} <span aria-hidden="true">↗</span>${hidden(ui.newTab)}</a>`;

  const seeProject = (target, name, className) =>
    `<a class="button button--small${className ? ' ' + className : ''}" href="${href(target)}" aria-label="${esc(ui.seeProject + ' : ' + name)}">${ui.seeProject}</a>`;

  const sectionHead = (eyebrow, [line1, line2], className = '') => `
    <header class="section-head${className ? ' ' + className : ''}">
      <p class="eyebrow">${eyebrow}</p>
      <h2 class="section-head__title">${esc(line1)}<br><span class="section-head__title-soft">${esc(line2)}</span></h2>
    </header>`;

  const caption = text => `<p class="caption">${esc(text)}</p>`;

  const legend = (name, text, { button = '', narrow, close } = {}) => `
    <div class="${bem('legend', { narrow, close })}">
      <p><b class="legend__name">${esc(name)}</b> ${esc(text)}</p>
      ${button}
    </div>`;

  const noteRow = (note, text, modifiers) => `
    <div class="${bem('note-row', modifiers)}">
      <p class="handwritten">${esc(note)}</p>
      ${text ? `<p>${esc(text)}</p>` : ''}
    </div>`;

  const reveal = inner => `<div class="reveal">${inner}</div>`;

  const languages = place => `
    <span class="languages languages--${place}" role="group" aria-label="${ui.language}">
      ${LANGS.map(l => {
        const current = l === lang;
        return `<a class="${bem('languages__link', { current })}" href="${href(id, l)}" hreflang="${l}" lang="${l}"${current ? ' aria-current="true"' : ''}>${l.toUpperCase()}</a>`;
      }).join('<i class="languages__separator" aria-hidden="true">·</i>')}
    </span>`;


  /* En-tête et pied de page */

  const siteHeader = () => {
    const section = ['home', 'contact', 'privacy'].includes(id) ? id : 'projets';
    const item = (target, text) => {
      const current = section === target;
      return `<a class="${bem('site-header__link', { current })}" href="${href(target)}"${id === target ? ' aria-current="page"' : ''}>${text}</a>`;
    };
    return `
    <header class="site-header">
      <button class="site-header__burger" type="button" aria-expanded="false" aria-controls="menu"><span class="site-header__burger-icon" aria-hidden="true"></span>${ui.menu}</button>
      <nav class="site-header__menu" id="menu" aria-label="${ui.mainNav}">
        ${item('home', ui.home)}
        ${item('projets', ui.projects)}
        ${item('contact', ui.contact)}
        ${languages('header')}
      </nav>
    </header>`;
  };

  const siteFooter = () => {
    const afterGrey = ['canalis', 'alba', 'quai', 'logos', 'graphisme'].includes(id);
    const external = (url, name) => `<a class="site-footer__link" href="${url}" ${NEW_TAB}>${name}${hidden(ui.newTab)}</a>`;
    return `
    <footer class="${bem('site-footer', { 'after-grey': afterGrey })}">
      <div class="container">
        <div class="site-footer__top">
          <div>
            <b class="site-footer__name">Tayane Higuet</b>
            <p class="site-footer__job">${ui.job}</p>
          </div>
        </div>
        <div class="site-footer__bottom">
          <p>© 2026 Tayane Higuet · ${esc(ui.copy)}</p>
          <p class="site-footer__links">
            <a class="site-footer__link" href="mailto:${cfg.email}">${cfg.email}</a>
            ${external(cfg.linkedin, 'LinkedIn')}
            ${cfg.behance ? external(cfg.behance, 'Behance') : ''}
            <a class="site-footer__link" href="${href('privacy')}"${id === 'privacy' ? ' aria-current="page"' : ''}>${ui.privacy}</a>
            ${languages('footer')}
          </p>
        </div>
      </div>
    </footer>`;
  };


  /* Dossiers */

  const folder = (key, description) => {
    const url = {
      graphisme: href('graphisme'),
      logo: href('logos'),
      web: href('projets') + '#sites-web',
      apps: href('projets') + '#apps',
    }[key];
    const [name, defaultDescription] = t.folders[key];
    const sheets = [
      ['sketch', 'sheet-croquis', 'JPG'],
      ['wireframe', 'sheet-wire', 'FIG'],
      ['final', 'sheet-final', 'PNG'],
    ].map(([modifier, file, type], i) => `
      <span class="folder__sheet folder__sheet--${modifier}">
        <b class="folder__sheet-name">${t.folders.sheets[i]}</b>
        <i class="folder__sheet-type">${type}</i>
        ${svg(file, 208, 90, 'folder__sheet-image')}
      </span>`).join('');
    return `
    <a class="folder reveal" href="${url}">
      <span class="folder__inner">
        <span class="folder__back">${svg('folder-' + key, 432, 360, 'folder__back-image')}</span>
        <span aria-hidden="true">${sheets}</span>
        <span class="folder__shadow"></span>
        <span class="folder__front"></span>
        <svg class="folder__edge" viewBox="0 0 432 360" aria-hidden="true"><use href="#folder-shape"/></svg>
        <span class="folder__name">${esc(name)}</span>
        <span class="folder__description">${esc(description || defaultDescription)}</span>
        <span class="folder__plus">${svg('plus', 16, 16, 'folder__plus-icon')}</span>
      </span>
    </a>`;
  };

  const moreProjects = keys => `
    <section class="more-projects section section--grey">
      <div class="container">
        <div class="more-projects__head">
          <h2 class="handwritten">${esc(t.folders.more)}</h2>
          ${link(ui.allProjects, href('projets'))}
        </div>
        <div class="folders folders--three">${keys.map(key => folder(key, key === 'apps' ? 'Alba · AWE' : '')).join('')}</div>
      </div>
    </section>`;


  /* Ordinateur et curseur */

  const mac = screen => `
    <div class="mac">
      <div class="mac__image">${img('macbook', '', 1265, { eager: true })}</div>
      <span class="mac__bar"></span>
      ${screen}
    </div>`;

  const macStage = screen => `<div class="mac-stage reveal reveal--zoom">${mac(screen)}</div>`;

  const macNote = (text, desktop) => `<p class="handwritten ${bem('mac-stage__note', { desktop })}">${esc(text)}</p>`;

  const openFull = (name, description, label = ui.seeFull) => `
    <p class="open-full">
      <button class="button button--outline" type="button" data-full="${ASSETS}img/${IMG[name].at(-1)[2]}" data-alt="${esc(description)}">${esc(label)}</button>
    </p>`;

  const macScroll = (name, description) => `
    ${macStage(`
      <div class="mac__screen scroll-area" tabindex="0" role="region" aria-label="${esc(description)}">
        ${img(name, description, 1008, { eager: true, className: 'mac__page' })}
      </div>`)}
    ${openFull(name, description)}`;

  // final et sketch = [image, texte alternatif]
  const compare = (final, sketch, [w, h], { className = '', modifiers, ratio = true, eager }) => `
    <div class="${className ? className + ' ' : ''}${bem('compare', modifiers)}"${ratio ? ` style="aspect-ratio:${w}/${h}"` : ''}>
      ${img(...final, w, { eager, className: 'compare__image' })}
      <div class="compare__sketch">${img(...sketch, w, { eager, className: 'compare__image' })}</div>
      <span class="compare__line"><span class="compare__handle" aria-hidden="true">‹ ›</span></span>
      <input class="compare__range" type="range" min="0" max="100" step="2" value="50" aria-label="${esc(ui.compareAria)}" aria-valuetext="50 % ${ui.sketch}" data-unit="${ui.sketch}">
    </div>`;


  /* Pages projets */

  const pageHeadRow = (title, intro) => `
    <div class="page-head__row">
      <h1 class="page-head__title">${esc(title)}</h1>
      <p class="page-head__intro">${esc(intro)}</p>
    </div>`;

  const pageHead = (title, intro) => `
    <div class="page-head container">
      <a class="page-head__back" href="${href('projets')}"><span aria-hidden="true">‹</span> ${esc(ui.allProjects)}</a>
      ${pageHeadRow(title, intro)}
    </div>`;

  const projectContext = project => {
    const fact = (label, value) => `
      <div class="project-context__fact">
        <dt class="project-context__label">${label}</dt>
        <dd class="project-context__value">${esc(value)}</dd>
      </div>`;
    return `
    <section class="project-context container container--content reveal">
      <p class="project-context__text">${esc(project.context)}</p>
      <dl class="project-context__facts">
        ${fact(ui.client, project.client)}
        ${fact(ui.role, project.role)}
      </dl>
    </section>`;
  };

  const projectSection = inner => `
    <section class="project-section container container--content">
      ${inner}
    </section>`;


  /* Contenu de chaque page */

  const pages = {
    home() {
      const home = t.home;

      const FEATURES = {
        canalis: { name: 'Canalís', color: '#f2d98b' },
        alba: { name: 'Alba', color: '#c9e9ec' },
        quai: { name: "Quai-Bailen's", color: '#e9c7a4' },
      };
      const feature = (key, { flip, halo = '' } = {}) => {
        const [label, title, description, tags] = home.sel[key], { name, color } = FEATURES[key], size = [620, 460];
        return `
        <article class="${bem('feature', { flip })} halo halo--${key}${halo} reveal">
          <div class="feature__text">
            <p class="feature__label">${esc(label)}</p>
            <h3 class="feature__title">${br(title)}</h3>
            <p class="feature__description">${esc(description)}</p>
            <ul role="list" class="feature__tags tags">${tags.map(tag => `<li class="tags__item">${esc(tag)}</li>`).join('')}</ul>
            ${seeProject(key, name)}
          </div>
          <a class="card-link" href="${href(key)}" tabindex="-1" aria-hidden="true">
            ${card(size, color, placedImage('card-' + key, alt[key + 'Card'], [25, 36.17, 570, 387.66], size))}
          </a>
        </article>`;
      };

      const pinkDot = text => esc(text).replace(/\.$/, '<em class="hero__title-dot">.</em>');

      const hero = `
      <section class="hero">
        <div class="hero__glow hero__glow--left">${svg('glow1', 1020, 740, 'hero__glow-image')}</div>
        <div class="hero__glow hero__glow--right">${svg('glow2', 1020, 740, 'hero__glow-image')}</div>
        <div class="hero__text container">
          <p class="eyebrow">Tayane Higuet · UX/UI Designer</p>
          <h1 class="hero__title">${pinkDot(home.h1[0])}<br><span class="hero__title-soft">${pinkDot(home.h1[1])}</span></h1>
          <p class="hero__intro">${br(home.intro)}</p>
          <p class="actions hero__actions">
            <a class="button" href="${href('projets')}">${home.cta}</a>
            ${link(home.cta2, href('contact'))}
          </p>
        </div>
        <div class="hero__mac">
          <div class="hero__note">
            <p class="handwritten hero__note-text">${esc(home.note)}</p>
            ${svg('arrow', 120, 50, 'hero__note-arrow')}
          </div>
          <div class="reveal reveal--zoom">
            ${mac(compare(['hero-site', alt.quaiSite], ['hero-sketch', alt.quaiSketch], [867, 544], { className: 'mac__screen', modifiers: { screen: true }, ratio: false, eager: true }))}
          </div>
        </div>
      </section>`;

      const highlights = `
      <section class="highlights section section--grey">
        <div class="highlights__list container container--content">
          ${home.highlights.map(([title, text]) => `
          <div class="reveal">
            <h2 class="highlights__title">${esc(title)}</h2>
            <p class="highlights__text">${br(text)}</p>
          </div>`).join('')}
        </div>
      </section>`;

      const featured = `
      <section class="featured container">
        ${sectionHead(home.selEyebrow, home.selTitle, 'featured__head')}
        ${feature('canalis')}
        ${feature('alba', { flip: true, halo: ' halo--right' })}
        ${feature('quai', { halo: ' halo--low' })}
      </section>`;

      const otherProjects = `
      <section class="other-projects container">
        <h2 class="other-projects__title">${home.others}</h2>
        <p class="other-projects__intro">${home.othersSub}</p>
        <div class="folders folders--two">${['graphisme', 'logo', 'web', 'apps'].map(key => folder(key)).join('')}</div>
        <a class="button button--outline" href="${href('projets')}">${home.seeAll}</a>
      </section>`;

      const method = `
      <section class="section section--spaced section--grey">
        <div class="container">
          ${sectionHead(home.methodEyebrow, home.methodTitle)}
          <ol role="list" class="steps">
            ${home.steps.map(([title, text, result], i) => `
            <li class="steps__item reveal">
              <div class="steps__top">${svg('step' + (i + 1), 44, 44)}<span>0${i + 1}</span></div>
              <h3 class="steps__title">${esc(title)}</h3>
              <p class="steps__text">${esc(text)}</p>
              <hr class="steps__line">
              <p class="steps__result-label">${home.youGet}</p>
              <p class="steps__result">${esc(result)}</p>
            </li>`).join('')}
          </ol>
        </div>
      </section>`;

      const reasons = `
      <section class="section section--spaced">
        <div class="container">
          ${sectionHead(home.whyEyebrow, home.whyTitle)}
          <div class="reasons">
            ${home.why.map(([title, subtitle, text], i) => `
            <div class="reasons__item reveal">
              ${svg('why' + (i + 1), 44, 44, 'reasons__icon')}
              <div class="reasons__content">
                <h3 class="reasons__title">${esc(title)}</h3>
                <p class="reasons__subtitle">${esc(subtitle)}</p>
                <p class="reasons__text">${esc(text)}</p>
              </div>
            </div>`).join('')}
          </div>
        </div>
      </section>`;

      const trust = `
      <section class="trust section section--grey">
        <div class="container reveal">
          <h2 class="trust__title">${esc(home.trust)}</h2>
          <ul role="list" class="trust__list">${cfg.trust.map(name => `<li>${name}</li>`).join('')}</ul>
        </div>
      </section>`;

      const contact = `
      <section class="section section--spaced">
        <div class="container">
          ${sectionHead(ui.contact, home.contactTitle)}
          <p class="actions">
            <a class="button" href="mailto:${cfg.email}">${home.write}</a>
            ${externalLink('LinkedIn', cfg.linkedin, 'link')}
          </p>
        </div>
      </section>`;

      return hero + highlights + featured + otherProjects + method + reasons + trust + contact;
    },


    projets() {
      const texts = t.projets;
      const LARGE = [1280, 660], MEDIUM = [628, 480], LOGO = [410.66, 280], PHOTO = [410.66, 440];
      const MAC_BOX = [24, 42.77, 580, 394.5];

      const cardLink = (url, name, inner, external) =>
        `<a class="card-link" href="${url}"${external ? ' ' + NEW_TAB : ''} aria-label="${esc(name)}">${inner}</a>`;
      const see = (target, name) => seeProject(target, name, 'legend__button');
      const logo = (name, background, inner, bordered) =>
        reveal(cardLink(href('logos'), name, card(LOGO, background, inner, { bordered })));
      const photo = (file, [name, client], description) =>
        reveal(cardLink(href('graphisme'), name + ' ' + client, card(PHOTO, '#f5f5f7', coverImage(file, description, 980, { mobile: '220vw' }))) + legend(name, client));

      const head = `
      <div class="page-head container">
        ${pageHeadRow(texts.h1, texts.intro)}
        <nav class="filters" aria-label="${esc(texts.filters)}">
          <a class="filters__link filters__link--current" href="#tous" aria-current="true">${texts.all}</a>
          <a class="filters__link" href="#sites-web">${texts.web}</a>
          <a class="filters__link" href="#apps">${texts.apps}</a>
          <a class="filters__link" href="#logos">${texts.logo}</a>
          <a class="filters__link" href="#graphisme">${texts.graphisme}</a>
        </nav>
      </div>`;

      const websites = `
      <section class="category" id="sites-web">
        <h2 class="category__title">${texts.web}</h2>
        <div class="stack">
          ${reveal(
            cardLink(href('quai'), "Quai-Bailen's", card(LARGE, '#e9c7a4', placedImage('card-quai', alt.quaiCard, [200, 30.75, 880, 598.5], LARGE)))
            + legend("Quai-Bailen's", texts.quai, { button: see('quai', "Quai-Bailen's") }))}
          <div class="grid grid--two grid--captioned">
            ${reveal(
              cardLink(href('canalis'), 'Canalís', card(MEDIUM, '#f2d98b', placedImage('card-canalis', alt.canalisCard, MAC_BOX, MEDIUM)))
              + legend('Canalís', texts.canalis, { narrow: true, button: see('canalis', 'Canalís') }))}
            ${reveal(
              cardLink(cfg.mwin, 'MWIN ' + ui.newTab, card(MEDIUM, '#fff', coverImage('mwin', alt.mwin, 628, { top: true }), { bordered: true }), true)
              + legend('MWIN', texts.mwin, { narrow: true, button: externalLink(ui.seeSite, cfg.mwin, 'button button--small legend__button') }))}
          </div>
        </div>
      </section>`;

      const apps = `
      <section class="category" id="apps">
        <h2 class="category__title">${texts.apps}</h2>
        <div class="grid grid--two grid--captioned">
          ${reveal(
            cardLink(href('alba'), 'Alba', card(MEDIUM, '#c9e9ec', placedImage('card-alba', alt.albaCard, MAC_BOX, MEDIUM)))
            + legend('Alba', texts.alba, { narrow: true, button: see('alba', 'Alba') }))}
          ${reveal(
            card(MEDIUM, '#fff', coverImage('awe', alt.awe, 628, { top: true, faded: true }) + `<span class="card__badge">${ui.soon}</span>`, { bordered: true })
            + legend('AWE', texts.awe, { narrow: true }))}
        </div>
      </section>`;

      const logos = `
      <section class="category" id="logos">
        <div class="category__head">
          <h2 class="category__title">${texts.logos}</h2>
          ${link(texts.seeLogos, href('logos'), 'link category__more')}
        </div>
        <div class="grid grid--three">
          ${logo('Canalís', '#fff', placedImage('logo-canalis', alt.logo + ' Canalís', [105, 33, 200, 213], LOGO), true)}
          ${logo("Quai-Bailen's", '#1a1a1a', placedImage('logo-quai', alt.logo + " Quai-Bailen's", [0, 85.55, 410.66, 108.9], LOGO))}
          ${logo('KLTP', '#000', placedImage('logo-kltp', alt.logo + ' KLTP', [42.33, 0, 326, 280], LOGO))}
          ${logo('Marcela Flower', '#e9dfde', coverImage('logo-marcela', alt.logo + ' Marcela Flower', 411, { top: true }))}
          ${logo('Alba', '#053540', albaLogo(82, 86, 246, LOGO, alt.logo + ' Alba'))}
          ${logo('Tu Licitación Fácil', '#fff', placedImage('logo-tlf', alt.logo + ' Tu Licitación Fácil', [47, 115, 316, 49], LOGO), true)}
        </div>
      </section>`;

      const graphics = `
      <section class="category" id="graphisme">
        <div class="category__head">
          <h2 class="category__title">${texts.graphisme}</h2>
          ${link(texts.seeGraph, href('graphisme'), 'link category__more')}
        </div>
        <div class="grid grid--three grid--captioned">
          ${photo('casiers', texts.casiers, alt.casiers)}
          ${photo('scooters', texts.vinyles, alt.scooters)}
          ${photo('flyer-in', texts.flyers, alt.flyerIn)}
        </div>
      </section>`;

      return `${head}<div class="categories container container--content" id="tous">${websites + apps + logos + graphics}</div>`;
    },


    canalis() {
      const texts = t.canalis, TALL = [628, 760], SHORT = [628, 372];
      const bottle = (x, y, w, h) => [x + w * -.0027, y + h * -.1574, w * 1.0054, h * 1.2008];
      return `
      <article>
        ${pageHead('Canalís', texts.intro)}
        ${macScroll('canalis-site', alt.canalisSite)}
        ${macNote(texts.note, true)}
        ${projectContext(texts)}
        ${projectSection(`
          ${compare(['canalis-motif', alt.motif], ['canalis-sketch', alt.carnet], [1200, 762], { modifiers: { framed: true, wide: true } })}
          ${noteRow(texts.cmp, ui.compare, { wide: true })}`)}
        ${projectSection(`
          <div class="grid grid--two">
            ${reveal(card(TALL, '#f2d98b', placedImage('bottle', alt.bottle, bottle(105, 8, 408, 1021), TALL, { stretched: true })))}
            <div class="grid__column">
              ${reveal(card(SHORT, '#f5f5f7', placedImage('logo-canalis-h', alt.logo + ' Canalís', [90, 116, 447, 140.3], SHORT)))}
              ${reveal(card(SHORT, '#0f3b32', placedImage('bottle', alt.label, bottle(21, -405, 574, 1437), SHORT, { stretched: true })))}
            </div>
          </div>
          ${caption(texts.identity)}`)}
        ${projectSection(`
          ${reveal(card([1280, 778], '#fbf6e7', coverImage('viaje', alt.viaje, 1280)))}
          ${caption(texts.site)}`)}
      </article>
      ${moreProjects(['logo', 'web', 'apps'])}`;
    },


    alba() {
      const texts = t.alba, LOGO = [1280, 560];
      const screen = `
        <div class="mac__screen call-demo">
          ${img('alba-list', alt.albaList, 1008, { eager: true, className: 'mac__page' })}
          <button class="call-demo__open" type="button" aria-expanded="false" aria-controls="call-panel" aria-label="${esc(texts.open)}"></button>
          <div class="call-demo__veil"></div>
          <div class="call-demo__panel" id="call-panel" role="dialog" aria-label="${esc(texts.panel)}" inert>
            ${img('alba-panel', texts.panel, 462, { eager: true, mobile: '40vw', className: 'call-demo__panel-image' })}
            <button class="call-demo__close" type="button" aria-label="${ui.close}"></button>
          </div>
        </div>`;
      return `
      <article>
        ${pageHead('Alba', texts.intro)}
        ${macStage(screen)}
        ${openFull('alba-panel', texts.panel, ui.readCall)}
        ${macNote(texts.note)}
        ${projectContext(texts)}
        ${projectSection(`
          ${reveal(img('alba-cards', alt.albaCards, 1280, { className: 'full-image' }))}
          ${noteRow(texts.call, texts.callSub)}`)}
        ${projectSection(`
          ${reveal(card([1280, 778], '#f3f6f5', coverImage('alba-tools', alt.albaTools, 1280)))}
          ${caption(texts.tools)}`)}
        ${projectSection(`
          ${reveal(card(LOGO, '#053540', albaLogo(332.5, 145.1, 614.8, LOGO, alt.logo + ' Alba')))}
          ${caption(texts.logo)}`)}
      </article>
      ${moreProjects(['logo', 'web', 'apps'])}`;
    },


    quai() {
      const texts = t.quai;
      const scrollCard = (file, description, bordered) => reveal(`
        <div class="${bem('card', { page: true, 'page-bordered': bordered })} scroll-area" tabindex="0" role="region" aria-label="${esc(description)}">
          ${img(file, description, 628, { className: 'card__image card__image--full' })}
        </div>
        ${openFull(file, description)}`);
      return `
      <article>
        ${pageHead("Quai-Bailen's", texts.intro)}
        ${macScroll('quai-site', alt.quaiSite)}
        ${macNote(t.canalis.note, true)}
        ${projectContext(texts)}
        ${projectSection(`
          ${compare(['quai-cmp-site', alt.quaiSite], ['quai-cmp-sketch', alt.quaiSketch], [900, 1580], { modifiers: { framed: true, tall: true, copper: true } })}
          ${noteRow(texts.cmp, ui.compare, { tall: true })}`)}
        ${projectSection(`
          <div class="grid grid--two">
            ${scrollCard('gite-sketch', alt.giteSketch, true)}
            ${scrollCard('gite', alt.gite)}
          </div>
          ${caption(texts.gite)}`)}
        ${projectSection(`
          <div class="stack stack--tight">
            ${reveal(card([1280, 720], '#f7ede4', coverImage('galerie', alt.galerie, 1280)))}
            ${reveal(card([1280, 339], '#1a1a1a', coverImage('logo-quai', alt.logo + " Quai-Bailen's", 1280)))}
          </div>
          ${caption(texts.gallery)}`)}
      </article>
      ${moreProjects(['logo', 'web', 'apps'])}`;
    },


    logos() {
      const texts = t.logos, SQUARE = [628, 628], WIDE = [1280, 420], MEDIUM = [628, 540], BOARD = [628, 760];
      const logo = (name, text, inner, narrow) => reveal(inner + legend(name, text, { narrow }));
      return `
      <article>
        ${pageHead(texts.h1, texts.intro)}
        <div class="logo-wall container container--content">
          <div class="grid grid--two grid--captioned">
            ${logo('Canalís', texts.canalis, card(SQUARE, '#fff', placedImage('logo-canalis', alt.logo + ' Canalís', [120, 100, 388, 413], SQUARE), { bordered: true }), true)}
            ${logo('Marcela Flower', texts.marcela, card(SQUARE, '#e9dfde', coverImage('logo-marcela', alt.logo + ' Marcela Flower', 628)), true)}
          </div>
          ${logo("Quai-Bailen's", texts.quai, card([1280, 339], '#1a1a1a', coverImage('logo-quai', alt.logo + " Quai-Bailen's", 1280)))}
          <div class="grid grid--two grid--captioned">
            ${logo('KLTP', texts.kltp, card(MEDIUM, '#000', coverImage('logo-kltp', alt.logo + ' KLTP', 628)), true)}
            ${logo('Alba', texts.alba, card(MEDIUM, '#053540', albaLogo(129.5, 189, 369, MEDIUM, alt.logo + ' Alba')), true)}
          </div>
          ${logo('Tu Licitación Fácil', texts.tlf, card(WIDE, '#fff', placedImage('logo-tlf', alt.logo + ' Tu Licitación Fácil', [238, 148, 804, 124.8], WIDE), { bordered: true }))}
          <div class="logo-wall__boards">
            <div class="grid grid--two">
              ${reveal(card(BOARD, '#f0f0f0', placedImage('board-canalis', alt.boardC, [54.5, 20, 519, 720], BOARD)))}
              ${reveal(card(BOARD, '#f0f0f0', placedImage('board-tlf', alt.boardT, [28, 80.5, 572, 599], BOARD)))}
            </div>
            ${noteRow(texts.boards, texts.boardsSub)}
          </div>
        </div>
      </article>
      ${moreProjects(['graphisme', 'web', 'apps'])}`;
    },


    graphisme() {
      const texts = t.graphisme;
      const WIDE = [1280, 575], HALF_A = [628, 360], HALF_B = [628, 460], HALF_C = [628, 471];
      const FLYER = [844, 633], POSTER = [412, 633], VIEW_3D = [844, 422], ROLLUP = [412, 860];

      const columns = (sizes, inner) => `<div class="grid grid--custom" style="--columns:${sizes}">${inner}</div>`;
      const HALVES = '628fr 628fr', BIG_SMALL = '844fr 412fr', SMALL_BIG = '412fr 844fr';
      const photo = (size, background, inner, options) => reveal(card(size, background, inner, options));
      const group = ([name, text, note], ...rows) => `
        <section class="work-group">
          ${rows.join('')}
          ${legend(name, text, { close: true, button: note ? `<p class="handwritten">${esc(note)}</p>` : '' })}
        </section>`;

      const montilla = group(texts.g1,
        photo(WIDE, '#eee', coverImage('casiers', alt.casiers, 1280)),
        columns(HALVES, `
          ${photo(HALF_A, '#fff', placedImage('facade', alt.facade, [0, -16, 628, 444], HALF_A, { stretched: true }), { bordered: true })}
          ${photo(HALF_A, '#fff', placedImage('cote', alt.cote, [20, 15.15, 588, 329.7], HALF_A), { bordered: true })}`));

      const adaptaBiki = group(texts.g2,
        columns(HALVES, `
          ${photo(HALF_B, '#fff', placedImage('plan-vinyle', alt.plan, [0, 8, 628, 444], HALF_B), { bordered: true })}
          ${photo(HALF_B, '#eee', coverImage('scooters', alt.scooters, 1024, { mobile: '150vw' }))}`));

      const enkbike = group(texts.g3,
        columns(BIG_SMALL, `
          ${photo(FLYER, '#eee', coverImage('flyer-in', alt.flyerIn, 844))}
          ${photo(POSTER, '#e9f6e1', placedImage('affiche', alt.affiche, [28, 64.5, 356, 504], POSTER))}`),
        columns(HALVES, `
          ${photo(HALF_C, '#eee', coverImage('tshirt', alt.tshirt, 706, { mobile: '104vw' }))}
          ${photo(HALF_C, '#eee', coverImage('flyer-out', alt.flyerOut, 628))}`),
        columns(SMALL_BIG, `
          ${reveal(`
          <div class="card card--newsletter scroll-area" tabindex="0" role="region" aria-label="${esc(alt.news)}">
            ${img('news', alt.news, 412, { className: 'card__image card__image--full' })}
          </div>`)}
          <div class="posts">
            ${[1, 2, 3, 4, 5, 6].map(i => reveal(img('post' + i, alt.post + ' ' + i, 265, { className: 'full-image', mobile: '46vw' }))).join('')}
          </div>`));

      const bikeIn = group(texts.g4,
        columns(BIG_SMALL, `
          <div class="grid__column">
            ${photo(VIEW_3D, '#eee', coverImage('v3d1', alt.v3d1, 844))}
            ${photo(VIEW_3D, '#eee', coverImage('v3d2', alt.v3d2, 844))}
          </div>
          ${photo(ROLLUP, '#c3e0e1', placedImage('rollup', alt.rollup, [36, 138, 340, 583], ROLLUP))}`));

      return `
      <article>
        ${pageHead(texts.h1, texts.intro)}
        <div class="work-list container container--content">${montilla + adaptaBiki + enkbike + bikeIn}</div>
      </article>
      ${moreProjects(['logo', 'web', 'apps'])}`;
    },


    contact() {
      const texts = t.contact;
      const item = (url, [label, action], value, arrow, external) => `
        <a class="contact-list__item" href="${url}"${external ? ' ' + NEW_TAB : ''}>
          <span class="contact-list__label">${label}</span>
          <span class="contact-list__value">${value}</span>
          <span class="contact-list__action">${action} <span aria-hidden="true">${arrow}</span>${external ? hidden(ui.newTab) : ''}</span>
        </a>`;
      return `
      <div class="page-head page-head--contact container">
        ${pageHeadRow(texts.h1, texts.intro)}
        <div class="contact-list">
          ${item('mailto:' + cfg.email, texts.mail, cfg.email, '›')}
          ${item(cfg.linkedin, texts.li, 'Tayane Higuet', '↗', true)}
          ${item('tel:' + cfg.phone, texts.tel, cfg.phoneLabel, '›')}
        </div>
      </div>`;
    },


    // Dans les textes : {email}, {github} et {apd} deviennent des liens.
    privacy() {
      const texts = t.privacy;
      const external = (url, name) => `<a class="legal__link" href="${url}" ${NEW_TAB}>${name}${hidden(ui.newTab)}</a>`;
      const links = {
        email: `<a class="legal__link" href="mailto:${cfg.email}">${cfg.email}</a>`,
        github: external('https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement', 'GitHub'),
        apd: external('https://www.autoriteprotectiondonnees.be', 'autoriteprotectiondonnees.be'),
      };
      const paragraph = text => `<p>${esc(text).replace(/\{(\w+)\}/g, (_, name) => links[name])}</p>`;
      return `
      <article class="page-head page-head--contact container">
        ${pageHeadRow(texts.h1, texts.intro)}
        <div class="legal">
          ${texts.sections.map(([title, paragraphs]) => `
          <section class="legal__section">
            <h2 class="legal__title">${esc(title)}</h2>
            <div class="legal__text">${paragraphs.map(paragraph).join('')}</div>
          </section>`).join('')}
          <p class="legal__updated">${esc(texts.updated)}</p>
        </div>
      </article>`;
    },
  };


  /* Document complet */

  const [title, description] = t.meta[id];
  const pageUrl = l => base ? `${base}/${l}/${T[l].slugs[id]}.html` : `../${l}/${T[l].slugs[id]}.html`;
  const shareImage = `${base ? base + '/' : '../'}assets/og/${lang}-${id === 'privacy' ? 'home' : id}.jpg`;
  const locale = { fr: 'fr_BE', en: 'en_GB', es: 'es_ES' }[lang];
  const mainClass = 'page__main' + (['canalis', 'alba', 'quai'].includes(id) ? ` halo halo--page halo--${id}` : '');

  return `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  ${LANGS.map(l => `<link rel="alternate" hreflang="${l}" href="${pageUrl(l)}">`).join('')}
  <link rel="alternate" hreflang="x-default" href="${pageUrl('fr')}">
  ${base ? `<link rel="canonical" href="${pageUrl(lang)}"><meta property="og:url" content="${pageUrl(lang)}">` : ''}
  <meta property="og:type" content="website">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:image" content="${shareImage}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:locale" content="${locale}">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="${ASSETS}svg/favicon.svg" type="image/svg+xml">
  <link rel="preload" href="${ASSETS}fonts/inter.woff2" as="font" type="font/woff2" crossorigin>
  ${cfg.adobeFonts ? `<link rel="stylesheet" href="https://use.typekit.net/${esc(cfg.adobeFonts)}.css">` : ''}
  <link rel="stylesheet" href="${ASSETS}style.css?v=${VER}">
  <script>document.documentElement.classList.add('js')</script>
  <script src="${ASSETS}app.js?v=${VER}" defer></script>
</head>
<body class="page">
  <a class="skip-link" href="#main">${ui.skip}</a>
  <svg width="0" height="0" style="position:absolute" aria-hidden="true">
    <defs>
      <path id="folder-shape" d="M0 151.2C0 138.4 6.4 132 19.2 132H144C152 132 158.4 135.2 163.2 141.6L180 163.2C184.8 169.6 191.2 172.8 199.2 172.8H412.8C425.6 172.8 432 179.2 432 192V340.8C432 353.6 425.6 360 412.8 360H19.2C6.4 360 0 353.6 0 340.8V151.2Z"/>
      <clipPath id="folder-clip" clipPathUnits="objectBoundingBox"><use href="#folder-shape" transform="scale(.00231481 .00277778)"/></clipPath>
    </defs>
  </svg>
  ${siteHeader()}
  <main class="${mainClass}" id="main">
    ${pages[id]()}
  </main>
  ${siteFooter()}
  <dialog class="lightbox" aria-label="${ui.seeFull}">
    <button type="button" class="lightbox__close button button--small">${ui.close}</button>
    <div class="lightbox__content"></div>
  </dialog>
</body>
</html>`;
}

// Écriture des fichiers dans site/
for (const lang of LANGS) {
  fs.mkdirSync(new URL(lang + '/', OUT), { recursive: true });
  for (const id of Object.keys(T[lang].slugs)) {
    fs.writeFileSync(new URL(`${lang}/${T[lang].slugs[id]}.html`, OUT), format(page(lang, id)));
  }
}
fs.copyFileSync(new URL('src/style.css', import.meta.url), new URL('assets/style.css', OUT));
fs.copyFileSync(new URL('src/app.js', import.meta.url), new URL('assets/app.js', OUT));
fs.writeFileSync(new URL('assets/svg/favicon.svg', OUT), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="#1d1d1f"/><path d="M8 9h16M16 9v15" stroke="#fff" stroke-width="3.4" stroke-linecap="round"/><circle cx="23.5" cy="23" r="2.2" fill="#e8369c"/></svg>`);
fs.writeFileSync(new URL('index.html', OUT), `<!doctype html><html lang="fr"><meta charset="utf-8"><title>Tayane Higuet · UX/UI Designer</title><meta name="viewport" content="width=device-width,initial-scale=1"><script>var l=(navigator.language||'fr').slice(0,2);location.replace((/^(en|es)$/.test(l)?l:'fr')+'/index.html')</script><noscript><meta http-equiv="refresh" content="0;url=fr/index.html"></noscript><p><a href="fr/index.html">Français</a> · <a href="en/index.html" lang="en">English</a> · <a href="es/index.html" lang="es">Español</a></p></html>`);
console.log('OK : 27 pages');

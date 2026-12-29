(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mobile = matchMedia('(max-width:767px)');

  // Appelle fn une seule fois, quand l'élément devient visible.
  const onceVisible = (elements, threshold, fn) => {
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      observer.unobserve(entry.target);
      fn(entry.target);
    }), { threshold });
    elements.forEach(element => observer.observe(element));
  };


  // Adresse propre : /fr/index.html devient /fr/
  if (location.pathname.endsWith('/index.html')) {
    history.replaceState(null, '', location.pathname.slice(0, -'index.html'.length) + location.search + location.hash);
  }


  // Menu mobile
  const burger = $('.site-header__burger');
  const menu = $('.site-header__menu');
  const menuIsOpen = () => menu.classList.contains('site-header__menu--open');
  const toggleMenu = open => {
    menu.classList.toggle('site-header__menu--open', open);
    burger.classList.toggle('site-header__burger--open', open);
    burger.setAttribute('aria-expanded', open);
  };
  burger.addEventListener('click', () => toggleMenu(!menuIsOpen()));
  menu.addEventListener('click', event => event.target.closest('a') && toggleMenu(false));
  // Au clavier, le menu se ferme quand on en sort : il ne cache pas la page
  $('.site-header').addEventListener('focusout', event => {
    const next = event.relatedTarget;
    if (next && !event.currentTarget.contains(next)) toggleMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menuIsOpen()) {
      toggleMenu(false);
      burger.focus();
    }
  });


  // Apparitions : une fois, à 20 % visible, 80 ms entre cartes voisines
  $$('.reveal').forEach(element => {
    const neighbours = [...element.parentElement.children].filter(child => child.classList.contains('reveal'));
    element.style.setProperty('--delay', Math.min(neighbours.indexOf(element), 5) * 80 + 'ms');
  });
  onceVisible($$('.reveal'), .2, element => {
    element.classList.add('reveal--visible');
    setTimeout(() => element.style.removeProperty('--delay'), 1100);
  });


  // Curseur croquis / écran : souris, doigt, flèches
  $$('.compare').forEach(compare => {
    const range = $('.compare__range', compare);
    let dragging = false, touched = false, startX = 0;

    // aria-valuetext : le lecteur d'écran annonce « 60 % croquis »
    const show = value => {
      compare.style.setProperty('--position', value + '%');
      range.setAttribute('aria-valuetext', `${Math.round(value)} % ${range.dataset.unit}`);
    };
    const setPosition = value => {
      value = Math.max(0, Math.min(100, value));
      range.value = value;
      show(value);
    };
    const follow = event => {
      const box = compare.getBoundingClientRect();
      setPosition((event.clientX - box.left) / box.width * 100);
    };

    range.addEventListener('input', () => {
      touched = true;
      show(+range.value);
    });
    compare.addEventListener('pointerdown', event => {
      if (event.button) return;
      touched = dragging = true;
      startX = event.clientX;
      compare.setPointerCapture(event.pointerId);
      if (event.pointerType === 'mouse') {
        follow(event);
        event.preventDefault();
        range.focus({ preventScroll: true });
      }
    });
    compare.addEventListener('pointermove', event => {
      if (dragging && (event.pointerType === 'mouse' || Math.abs(event.clientX - startX) > 3)) follow(event);
    });
    compare.addEventListener('pointerup', event => {
      if (dragging && event.pointerType !== 'mouse') follow(event);
      dragging = false;
    });
    compare.addEventListener('pointercancel', () => dragging = false);

    // Petit mouvement d'invitation : 50 → 56 → 50
    if (reducedMotion) return;
    const threshold = Math.min(.5, innerHeight * .5 / compare.offsetHeight || .5);
    onceVisible([compare], threshold, () => {
      const start = performance.now();
      const step = now => {
        if (touched) return;
        const progress = Math.min(1, Math.max(0, (now - start) / 900));
        setPosition(50 + 6 * Math.sin(Math.PI * progress) ** 2);
        if (progress < 1) requestAnimationFrame(step);
      };
      step(start);
    });
  });


  // Alba : ouvrir / fermer la conversation
  const callDemo = $('.call-demo');
  if (callDemo) {
    const openButton = $('.call-demo__open', callDemo);
    const closeButton = $('.call-demo__close', callDemo);
    const veil = $('.call-demo__veil', callDemo);
    const panel = $('.call-demo__panel', callDemo);
    const toggleCall = open => {
      callDemo.classList.toggle('call-demo--open', open);
      openButton.setAttribute('aria-expanded', open);
      openButton.inert = open;
      panel.inert = !open;
      (open ? closeButton : openButton).focus({ preventScroll: true });
    };
    openButton.addEventListener('click', () => toggleCall(true));
    closeButton.addEventListener('click', () => toggleCall(false));
    veil.addEventListener('click', () => toggleCall(false));
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && callDemo.classList.contains('call-demo--open')) toggleCall(false);
    });
  }


  // Sur mobile, l'image ne défile pas dans l'écran : on l'ouvre en grand
  const updateScrollAreas = () => $$('.scroll-area').forEach(area => {
    area.tabIndex = mobile.matches ? -1 : 0;
    if (mobile.matches) area.scrollTop = 0;
  });
  updateScrollAreas();
  mobile.addEventListener('change', updateScrollAreas);

  const lightbox = $('.lightbox');
  const lightboxContent = $('.lightbox__content');
  $$('[data-full]').forEach(button => button.addEventListener('click', () => {
    const image = new Image();
    image.className = 'lightbox__image';
    image.src = button.dataset.full;
    image.alt = button.dataset.alt;
    lightboxContent.replaceChildren(image);
    lightbox.showModal();
    lightboxContent.scrollTop = 0;
  }));
  $('.lightbox__close').addEventListener('click', () => lightbox.close());


  // Dossiers : état survol par défaut sans souris, puis ouverture avant de changer de page
  const folders = $$('.folder');
  if (!matchMedia('(hover:hover)').matches || mobile.matches) {
    onceVisible(folders, .5, folder => folder.classList.add('folder--hover'));
  }
  folders.forEach(folder => folder.addEventListener('click', event => {
    if (reducedMotion || event.metaKey || event.ctrlKey || event.shiftKey || event.button) return;
    event.preventDefault();
    folder.classList.add('folder--open');
    setTimeout(() => location.href = folder.href, 380);
  }));
  addEventListener('pageshow', () => folders.forEach(folder => folder.classList.remove('folder--open')));


  // Design system : rejouer l'apparition
  $$('[data-replay]').forEach(button => button.addEventListener('click', () => {
    const element = document.getElementById(button.dataset.replay);
    element.style.transition = 'none';
    element.classList.remove('reveal--visible');
    element.offsetWidth;   // applique l'état de départ avant de relancer
    element.style.transition = '';
    element.classList.add('reveal--visible');
  }));


  // Filtres : la catégorie choisie est marquée
  const filters = $$('a.filters__link');
  const markFilter = hash => filters.forEach(link => {
    const current = link.hash === hash;
    link.classList.toggle('filters__link--current', current);
    if (current) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  });
  filters.forEach(link => link.addEventListener('click', event => {
    if (link.hash === '#tous') {
      event.preventDefault();
      scrollTo({ top: 0 });
      history.replaceState(null, '', location.pathname);
    }
    markFilter(link.hash);
  }));
  if (filters.length && location.hash) markFilter(location.hash);
})();

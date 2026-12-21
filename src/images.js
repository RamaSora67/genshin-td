// Sprites that fail to load are tried again. Without this, one dropped
// connection leaves a character drawn as a plain circle until the page reloads.
(function () {
  window.GTD = window.GTD || {};
  const TRIES = 6;

  function retry(img, src, tries) {
    if (tries >= TRIES) return;
    setTimeout(() => {
      img.src = `${src}${src.includes('?') ? '&' : '?'}retry=${tries}`;
    }, 250 * 2 ** (tries - 1) * (0.75 + Math.random() * 0.5));
  }

  window.GTD.loadImage = src => {
    const img = new Image();
    let tries = 0;
    img.addEventListener('error', () => retry(img, src, ++tries));
    img.src = src;
    return img;
  };

  // Portraits and icons in the page itself. Image errors do not bubble, so catch them on the way down.
  const pageTries = new WeakMap();
  document.addEventListener('error', event => {
    const img = event.target;
    if (img.tagName !== 'IMG') return;
    const last = pageTries.get(img);
    const same = last && img.src.startsWith(last.src);
    const entry = same ? last : { src: img.src, tries: 0 };
    pageTries.set(img, entry);
    retry(img, entry.src, ++entry.tries);
  }, true);
})();

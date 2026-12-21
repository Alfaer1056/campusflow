const TITLE_BASE = 'SpaceBook';

/**
 * Match pathname to a route descriptor.
 * @returns {{name:string, params:Record<string,string|number>}|null}
 */
export function matchRoute(pathname) {
  const path = pathname.replace(/\/+$/, '') || '/';

  if (path === '/') return {name: 'home', params: {}};
  if (path === '/spaces') return {name: 'catalog', params: {}};
  if (path === '/my-bookings') return {name: 'history', params: {}};

  let m = path.match(/^\/spaces\/(\d+)$/);
  if (m) return {name: 'detail', params: {id: Number(m[1])}};

  m = path.match(/^\/booking\/(\d+)\/([1-4])$/);
  if (m) return {name: 'booking', params: {id: Number(m[1]), step: Number(m[2])}};

  m = path.match(/^\/confirmation\/(\d+)$/);
  if (m) return {name: 'confirmation', params: {id: Number(m[1])}};

  return {name: 'notFound', params: {}};
}

export function navigate(to, {replace = false} = {}) {
  const url = new URL(to, window.location.origin);
  const method = replace ? 'replaceState' : 'pushState';
  history[method]({}, '', url.pathname + url.search + url.hash);
  window.dispatchEvent(new PopStateEvent('popstate'));
}

export function setDocumentTitle(part) {
  document.title = part ? `${part} | ${TITLE_BASE}` : `${TITLE_BASE} | Учебный проект`;
}

export function focusApp() {
  const app = document.querySelector('#app');
  if (!app) return;
  app.focus({preventScroll: true});
}

/**
 * @param {(route:{name:string,params:object}) => void|Promise<void>} render
 */
export function startRouter(render) {
  const run = () => {
    const route = matchRoute(window.location.pathname);
    return render(route);
  };

  window.addEventListener('popstate', () => {
    void run();
  });

  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[data-route]');
    if (!link || link.target === '_blank' || link.hasAttribute('download')) return;
    if (event.defaultPrevented) return;
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

    const href = link.getAttribute('href');
    if (!href || href.startsWith('http') || href.startsWith('mailto:') || href.startsWith('tel:')) return;

    const url = new URL(href, window.location.origin);
    if (url.origin !== window.location.origin) return;

    event.preventDefault();
    navigate(url.pathname + url.search + url.hash);
  });

  void run();
}

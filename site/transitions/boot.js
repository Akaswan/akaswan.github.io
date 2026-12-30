// Runs a project page opened on its own
const page = document.querySelector('script[data-page]').dataset.page, here = location.pathname
import(`/${page}/setup.js?v=4`).then(m => m.setup(document)).catch(e => { console.warn('3D unavailable:', e); document.querySelectorAll('canvas,.views,.model').forEach(x => { x.hidden = true }) })
// after a refresh here, Back only changes the address, so load the page it points to
addEventListener('popstate', () => { if (location.pathname !== here) location.reload() })

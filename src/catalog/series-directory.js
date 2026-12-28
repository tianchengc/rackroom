import { officialSeriesIndex } from './data.js';
import { directory, support } from './series-materials.js';

const liveIndex = {id:'az',label:'Cisco A–Z product index',url:officialSeriesIndex};
const allSupport = {id:'support',label:'All Cisco Support catalogs',url:'https://www.cisco.com/c/en/us/support/all-products.html'};

export function buildSeriesDirectory() {
  const section = document.createElement('section');
  section.className = 'network-maps series-directory';
  section.id = 'series-directory';
  section.setAttribute('aria-labelledby','series-directory-title');
  section.innerHTML = `
    <h2 id="series-directory-title">Cisco series directory</h2>
    <p>Search the Cisco A–Z index or switch to a Cisco Support catalog to find deployed equipment and its published lifecycle markers.</p>
    <div class="series-filters">
      <label>Directory <select class="directory-source"></select></label>
      <label>Find a series <input type="search" placeholder="Search by series name or number"></label>
      <label class="directory-categories">Product category <select></select></label>
      <label class="directory-status" hidden>Lifecycle marker <select></select></label>
    </div>
    <p class="series-count" role="status"></p>
    <ul class="series-results"></ul>
    <button type="button" class="trace series-more" hidden>Show more series</button>
    <p class="series-official"><a target="_blank" rel="noopener"></a></p>
  `;
  const input = section.querySelector('input');
  const source = section.querySelector('.directory-source');
  const categories = section.querySelector('.directory-categories');
  const incidents = section.querySelector('.directory-status');
  const category = categories.querySelector('select');
  const status = incidents.querySelector('select');
  const results = section.querySelector('ul');
  const count = section.querySelector('.series-count');
  const more = section.querySelector('.series-more');
  const live = section.querySelector('.series-official a');
  const catalogs = [liveIndex,allSupport,...support.sources];
  let visible = 12;

  const sourceLabel = ({id,label}) => id === 'az' || id === 'support' ? label : 'Cisco Support · ' + label;
  for (const catalog of catalogs) source.add(new Option(sourceLabel(catalog),catalog.id));

  function sourceItem({name,category:categoryName,url,guide,status:marker}) {
    const item = document.createElement('li');
    const title = document.createElement('strong');
    const label = document.createElement('p');
    const note = document.createElement('p');
    const official = document.createElement('a');
    const links = document.createElement('div');
    title.textContent = name;
    label.textContent = categoryName;
    if (marker) {
      const tag = document.createElement('span');
      tag.className = 'lifecycle-marker';
      tag.textContent = marker;
      label.append(' ',tag);
    }
    note.textContent = guide?.product.purpose ?? 'See Cisco’s product page for series details.';
    official.href = url;
    official.target = '_blank';
    official.rel = 'noopener';
    official.textContent = 'Cisco product page ↗';
    links.className = 'article-links';
    links.append(official);
    if (guide) {
      const profile = document.createElement('a');
      profile.href = '#' + guide.product.id;
      profile.dataset.mapProduct = '';
      profile.textContent = 'Open interactive profile ↑';
      profile.setAttribute('aria-label','Open interactive profile for ' + name);
      links.append(profile);
    }
    item.append(title,label,note,links);
    return item;
  }

  function selectedRows() {
    if (source.value === 'az') return directory;
    if (source.value === 'support') return support.directory;
    return support.directory.filter(entry => entry.source === source.value);
  }

  function refresh() {
    const terms = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const matches = selectedRows().filter(entry => {
      const text = [entry.name,entry.slug,entry.category,entry.status,entry.guide?.product.name].join(' ').toLowerCase();
      return (!category.value || entry.type === category.value) &&
        (!status.value || status.value === (entry.status || 'unmarked')) &&
        terms.every(term => text.includes(term));
    });
    results.replaceChildren(...matches.slice(0,visible).map(sourceItem));
    count.textContent = matches.length
      ? 'Showing ' + Math.min(visible,matches.length) + ' of ' + matches.length + ' matching series'
      : 'No matching series. Try a different search or directory.';
    more.hidden = matches.length <= visible;
  }

  function updateFilters() {
    visible = 12;
    refresh();
  }

  function selectSource() {
    const active = catalogs.find(entry => entry.id === source.value);
    const isIndex = source.value === 'az';
    const types = new Map(selectedRows().map(entry => [entry.type,entry.category]));
    live.href = active.url;
    live.textContent = 'Open ' + sourceLabel(active) + ' ↗';
    categories.hidden = types.size < 2;
    incidents.hidden = isIndex;
    category.replaceChildren(new Option('All product categories',''));
    for (const [id,label] of [...types].sort((a,b)=>a[1].localeCompare(b[1]))) {
      category.add(new Option(label,id));
    }
    status.replaceChildren(new Option('Any marker',''));
    for (const marker of [...new Set(selectedRows().map(entry => entry.status).filter(Boolean))].sort()) {
      status.add(new Option(marker,marker));
    }
    if (!isIndex && selectedRows().some(entry => !entry.status)) {
      status.add(new Option('No marker in source','unmarked'));
    }
    updateFilters();
  }

  input.addEventListener('input',updateFilters);
  category.addEventListener('change',updateFilters);
  status.addEventListener('change',updateFilters);
  source.addEventListener('change',selectSource);
  more.addEventListener('click',() => {
    const firstNewIndex = visible;
    visible += 12;
    refresh();
    results.children[firstNewIndex]?.querySelector('a').focus();
  });
  selectSource();
  return section;
}

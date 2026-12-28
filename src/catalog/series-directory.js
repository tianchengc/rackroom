import { officialSeriesIndex } from './data.js';
import { directory } from './series-materials.js';

export function buildSeriesDirectory() {
  const section = document.createElement('section');
  section.className = 'network-maps series-directory';
  section.id = 'series-directory';
  section.setAttribute('aria-labelledby','series-directory-title');
  section.innerHTML = `
    <h2 id="series-directory-title">Cisco series directory</h2>
    <p>Search Rackroom’s snapshot of Cisco’s official A–Z index. Open an interactive profile for connections and network roles, or use Cisco’s product page to check model details.</p>
    <div class="series-filters">
      <label>Find a series <input type="search" placeholder="Search by series name or number"></label>
      <label>Product category <select></select></label>
    </div>
    <p class="series-count" role="status"></p>
    <ul class="series-results"></ul>
    <button type="button" class="trace series-more" hidden>Show more series</button>
    <p class="series-official"><a href="${officialSeriesIndex}" target="_blank" rel="noopener">Open Cisco’s live A–Z index ↗</a></p>
  `;
  const input = section.querySelector('input');
  const select = section.querySelector('select');
  const results = section.querySelector('ul');
  const count = section.querySelector('.series-count');
  const more = section.querySelector('.series-more');
  let visible = 12;
  const types = new Map(directory.map(entry => [entry.type,entry.category]));
  select.add(new Option('All product categories',''));
  for (const [id,label] of [...types].sort((a,b) => a[1].localeCompare(b[1]))) {
    select.add(new Option(label,id));
  }

  function sourceItem({name,category,url,guide}) {
    const item = document.createElement('li');
    const title = document.createElement('strong');
    const label = document.createElement('p');
    const note = document.createElement('p');
    const official = document.createElement('a');
    const links = document.createElement('div');
    title.textContent = name;
    label.textContent = category;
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

  function refresh() {
    const terms = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const matches = directory.filter(entry => {
      const text = [entry.name,entry.slug,entry.category,entry.guide?.product.name].join(' ').toLowerCase();
      return (!select.value || entry.type === select.value) && terms.every(term => text.includes(term));
    });
    results.replaceChildren(...matches.slice(0,visible).map(sourceItem));
    count.textContent = matches.length
      ? 'Showing ' + Math.min(visible,matches.length) + ' of ' + matches.length + ' matching series'
      : 'No matching series in this snapshot. Try a different category or open Cisco’s live index.';
    more.hidden = matches.length <= visible;
  }
  function updateFilters() {
    visible = 12;
    refresh();
  }
  input.addEventListener('input',updateFilters);
  select.addEventListener('change',updateFilters);
  more.addEventListener('click',() => {
    const firstNewIndex = visible;
    visible += 12;
    refresh();
    results.children[firstNewIndex]?.querySelector('a').focus();
  });
  refresh();
  return section;
}

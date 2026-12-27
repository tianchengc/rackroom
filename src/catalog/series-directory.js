import seriesIndex from './cisco-series.json';

const categories = {
  'collaboration-endpoints': ['Collaboration endpoints','Desk phones, cameras, and meeting room systems connect people to calling or conferencing services.','phone9800'],
  conferencing: ['Conferencing','Conferencing services coordinate signaling, media, and participant access.','webex-calling'],
  'contact-center': ['Contact center','Contact center platforms manage interactions, queues, and agent workflows.','webex-calling'],
  'cloud-systems-management': ['Cloud and network management','Management services provision devices or collect operational information over supported management paths.','catalyst-center'],
  'interfaces-modules': ['Interfaces and modules','Modules expand a platform’s ports, physical media, or processing capacity. Check the exact host platform and module compatibility.','sfp'],
  'ios-nx-os-software': ['Network operating systems','A network operating system provides a device’s control, management, and forwarding behavior. Capabilities depend on the platform and release.','iosxe'],
  'optical-networking': ['Optical networking','Optical transport systems carry traffic across fiber spans. Separate client interfaces, transport wavelengths, and management.','ncs1000'],
  routers: ['Routers','Routers forward between IP networks. Their role may include branch, aggregation, provider edge, or backbone.','c8300'],
  security: ['Security','Security products enforce access or inspect activity at a network, identity, or endpoint boundary.','sf1200'],
  'servers-unified-computing': ['Servers and unified computing','Compute equipment hosts workloads and connects them to Ethernet, storage, and management infrastructure.','ucs-c220'],
  software: ['Software','Software products provide specialized operational, infrastructure, or application functions. The product reference identifies their interfaces.','catalyst-center'],
  'storage-networking': ['Storage networking','Storage networks connect hosts to storage with independent fabric and access controls.','mds9100'],
  switches: ['Switches','Switches connect devices within a LAN, campus, or fabric. Their role determines which ports face endpoints or uplinks.','c9300'],
  'unified-communications': ['Unified communications','Calling platforms connect endpoints, call control, and voice networks.','cucm'],
  video: ['Video and broadband','Video and broadband products support service delivery, subscriber access, or distribution.','cbr8'],
  wireless: ['Wireless','Access points, controllers, and management platforms provide wireless connectivity and policy.','c9800'],
};

const familyLinks = {
  'anyconnect-secure-mobility-client': 'secure-client',
  'asr-9000-series-aggregation-services-routers': 'asr9000',
  'business-200-series-access-points': 'business-ap200',
  'business-350-series-managed-switches': 'business350',
  'catalyst-8000v-edge-software': 'c8000v',
  'catalyst-8200-series-edge-platforms': 'c8200',
  'catalyst-8300-series-edge-platforms': 'c8300',
  'catalyst-8500-series-edge-platforms': 'c8500',
  'catalyst-8500l-series-edge-platforms': 'c8500',
  'catalyst-9800-series-wireless-controllers': 'c9800',
  'catalyst-ie3100-heavy-duty-series': 'ie3100',
  'catalyst-ie3100-rugged-series': 'ie3100',
  'catalyst-ie3200-rugged-series': 'ie3200',
  'catalyst-ie3300-rugged-series': 'ie3300',
  'catalyst-ie3400-heavy-duty-series': 'ie3400',
  'catalyst-ie3400-rugged-series': 'ie3400',
  'catalyst-ie3500-heavy-duty-series': 'ie3500',
  'catalyst-ie3500-rugged-series': 'ie3500',
  'catalyst-ie9300-rugged-series': 'ie9300',
  'catalyst-ir8100-heavy-duty-series-routers': 'ir8100',
  'catalyst-ir8300-rugged-series-router': 'ir8300',
  'network-convergence-system-540-series-routers': 'ncs540',
  'network-convergence-system-5500-series': 'ncs5500',
  'network-convergence-system-560-series-routers': 'ncs560',
  'network-convergence-system-5700-series': 'ncs5700',
  'sd-wan': 'sdwan',
};

function summarize(value) {
  return value.toLowerCase()
    .replace(/\s+(?:switch(?:es)?|routers?|access points?)$/,'')
    .replace(/\b(?:cisco|series)\b|[^a-z0-9]+/g,'');
}

export function buildSeriesDirectory(deviceEntries) {
  const section = document.createElement('section');
  section.className = 'network-maps series-directory';
  section.id = 'series-directory';
  section.setAttribute('aria-labelledby','series-directory-title');
  section.innerHTML = `
    <h2 id="series-directory-title">Cisco series directory</h2>
    <p>Find a series in Rackroom’s snapshot of Cisco’s official A–Z index. Each entry links to Cisco’s product page and a relevant interactive model.</p>
    <div class="series-filters">
      <label>Find a series <input type="search" placeholder="Search by series name or number"></label>
      <label>Product category <select></select></label>
    </div>
    <p class="series-count" role="status"></p>
    <ul class="series-results"></ul>
    <button type="button" class="trace series-more" hidden>Show more series</button>
    <p class="series-official"><a href="https://www.cisco.com/c/en/us/products/a-to-z-series-index.html" target="_blank" rel="noopener">Open Cisco’s live A–Z index ↗</a></p>
  `;
  const input = section.querySelector('input');
  const select = section.querySelector('select');
  const results = section.querySelector('ul');
  const count = section.querySelector('.series-count');
  const more = section.querySelector('.series-more');
  let visible = 12;
  const typeList = Object.entries(categories).sort((a,b) => a[1][0].localeCompare(b[1][0]));
  select.add(new Option('All product categories',''));
  for (const [id,[label]] of typeList) select.add(new Option(label,id));
  const exactNames = new Map();
  for (const {product} of deviceEntries) {
    const normalized = summarize(product.name);
    exactNames.set(normalized,exactNames.has(normalized) ? null : product);
  }
  const byId = new Map(deviceEntries.map(entry => [entry.product.id,entry.product]));

  function sourceItem([slug,name,type,url]) {
    const item = document.createElement('li');
    const title = document.createElement('strong');
    const label = document.createElement('p');
    const note = document.createElement('p');
    const official = document.createElement('a');
    const guide = document.createElement('a');
    const [category,overview,example] = categories[type];
    const exact = exactNames.get(summarize(name));
    const family = byId.get(familyLinks[slug]);
    const product = exact ?? family ?? byId.get(example);
    title.textContent = name;
    label.textContent = category;
    note.textContent = overview;
    official.href = url;
    official.target = '_blank';
    official.rel = 'noopener';
    official.textContent = 'Cisco product page ↗';
    guide.href = '#' + product.id;
    guide.dataset.mapProduct = '';
    const action = exact ? 'Open guide for ' : family ? 'Open family guide for ' : 'Inspect category example ';
    guide.textContent = action + product.name + ' ↑';
    const links = document.createElement('div');
    links.className = 'article-links';
    links.append(official,guide);
    item.append(title,label,note,links);
    return item;
  }

  function refresh() {
    const query = input.value.trim().toLowerCase();
    const matches = seriesIndex.filter(([slug,name,type]) =>
      (!select.value || type === select.value) &&
      (!query || (name + ' ' + slug + ' ' + categories[type][0]).toLowerCase().includes(query))
    );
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

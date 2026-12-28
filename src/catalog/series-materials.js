import seriesIndex from './cisco-series.json' with { type: 'json' };
import { catalog as coreCatalog, domains as coreDomains } from './data.js';
import { hardwareModels } from './hardware-models.js';
import { dataCenterProfiles } from './series-datacenter-profiles.js';
import { infrastructureProfiles } from './series-infrastructure-profiles.js';
import { networkProfiles } from './series-network-profiles.js';
import { servicesProfiles } from './series-services-profiles.js';
import { collectSupportProfiles } from './support-materials.js';

const categories = {
  'cloud-control': ['Cloud control','Network operations','safe-config-rollout'],
  'cloud-systems-management': ['Cloud and network management','Infrastructure operations','switch-discovery-inventory'],
  'collaboration-endpoints': ['Collaboration endpoints','Voice and video endpoints','phone-registration'],
  conferencing: ['Conferencing','Meetings and media services','wan-qos'],
  'contact-center': ['Contact center','Customer interaction and call routing','phone-registration'],
  'data-center-analytics': ['Data center analytics','Fabric observation and operations','vxlan-vni'],
  'data-center-networking': ['Data center networking','Workload connectivity','leaf-spine-capacity'],
  'hyperconverged-infrastructure': ['Hyperconverged infrastructure','Compute and software-defined storage','server-redundancy'],
  'interfaces-modules': ['Interfaces and modules','Hardware expansion and connectivity','fiber-link-budget'],
  'ios-nx-os-software': ['Network operating systems','Device and protocol operations','ospf-neighbor'],
  'optical-networking': ['Optical networking','Fiber and wavelength transport','fiber-link-budget'],
  routers: ['Routers','IP forwarding and WAN','static-branch-route'],
  security: ['Security','Access controls and detection','acl-segmentation'],
  'servers-unified-computing': ['Servers and unified computing','Workload hosting','server-redundancy'],
  software: ['Software','Subscriptions and infrastructure services',null],
  'storage-networking': ['Storage networking','Host-to-storage connectivity','san-fabric-failover'],
  switches: ['Switches','Wired connectivity','trunk-allow-list'],
  'unified-communications': ['Unified communications','Calling and collaboration','phone-registration'],
  video: ['Video and broadband','Media and subscriber access',null],
  wireless: ['Wireless','Radio, access, and mobility','ap-join'],
};

function normalized(name) {
  return name.toLowerCase()
    .replace(/\s+(?:switch(?:es)?|routers?|access points?)$/,'')
    .replace(/\b(?:cisco|series)\b|[^a-z0-9]+/g,'');
}

const profiles = {...dataCenterProfiles,...infrastructureProfiles,...networkProfiles,...servicesProfiles};
const coreById = new Map(coreCatalog.map(entry => [entry.product.id,entry]));
const coreByName = new Map();
for (const entry of coreCatalog) {
  const name = normalized(entry.product.name);
  coreByName.set(name,coreByName.has(name) ? null : entry);
}

const indexDomain = {
  id:'official-series',
  name:'Cisco A–Z series profiles',
  problem:'Explore additional concrete series grouped by Cisco product category.',
  families:[],
};
const families = new Map();
const extraCatalog = new Map();

function familyFor(type) {
  if (families.has(type)) return families.get(type);
  const [name,role,lab] = categories[type];
  const family = {id:'official-' + type,name,role,lab,products:[]};
  families.set(type,family);
  indexDomain.families.push(family);
  return family;
}

function seriesGuide(slug,name,type,url) {
  const profile = profiles[type + '/' + slug] ?? profiles[slug];
  if (!profile) return coreByName.get(normalized(name));
  if (profile.existingId) return coreById.get(profile.existingId);

  const id = 'series-' + type + '-' + slug;
  if (extraCatalog.has(id)) return extraCatalog.get(id);

  const family = familyFor(type);
  const product = {id,name,purpose:profile.purpose,source:profile.reference ?? url};
  const entry = {
    domain:indexDomain, family, product,
    layout:profile.layout, interfaces:profile.interfaces, path:profile.path,
    lab:profile.lab ?? family.lab,
  };
  family.products.push(product);
  extraCatalog.set(id,entry);
  return entry;
}

export const directory = seriesIndex.map(([slug,name,type,url]) => ({
  slug,name,type,url,category:categories[type][0],guide:seriesGuide(slug,name,type,url),
}));
indexDomain.families.sort((a,b) => a.name.localeCompare(b.name));

const existingCatalog = [...coreCatalog,...extraCatalog.values()];
export const support = collectSupportProfiles(existingCatalog);
const parents = new Map([...existingCatalog,...support.catalog].map(entry => [entry.product.id,entry]));
const hardwareCatalog = hardwareModels.map(model => {
  const parent = parents.get(model.parentId);
  if (!parent) throw new Error('Missing hardware family for ' + model.product.id);
  return {...parent,...model};
});
export const domains = [...coreDomains,indexDomain,support.domain];
export const catalog = [...existingCatalog,...support.catalog,...hardwareCatalog];

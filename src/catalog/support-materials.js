import { switchSupport } from './support-switches.js';
import { routerSupport } from './support-routers.js';
import { wirelessSupport } from './support-wireless.js';
import { securitySupport } from './support-security.js';
import { endpointsSupport, communicationsSupport } from './support-collaboration.js';
import { computeSupport, observabilitySupport } from './support-compute.js';
import { opticalSupport, storageSupport } from './support-optical-storage.js';
import { videoSupport, conferencingSupport, contactCenterSupport } from './support-media.js';
import { accessoriesSupport, networkSoftwareSupport } from './support-accessories-software.js';
import { managementSupport, smallBusinessSupport } from './support-management-small-business.js';

const sources = [
  switchSupport, routerSupport, wirelessSupport, securitySupport,
  opticalSupport, storageSupport, computeSupport, observabilitySupport,
  endpointsSupport, communicationsSupport,
  videoSupport, conferencingSupport, contactCenterSupport,
  accessoriesSupport, networkSoftwareSupport, managementSupport, smallBusinessSupport,
];
const relatedLabs = {
  switches:'trunk-allow-list',
  routers:'static-branch-route',
  wireless:'ap-join',
  security:'acl-segmentation',
  optical:'fiber-link-budget',
  storage:'san-fabric-failover',
  compute:'server-redundancy',
  observability:'ntp-syslog',
  endpoints:'phone-registration',
  communications:'phone-registration',
  video:'fiber-link-budget',
  conferencing:'phone-registration',
  'contact-center':'phone-registration',
  accessories:'fiber-link-budget',
  'network-software':'safe-config-rollout',
  management:'switch-discovery-inventory',
  'small-business':'nat-pat',
};
const migrationLabs = {
  'support-switches-catalyst-2960-s-series-switches':'campus-switch-replacement',
  'support-switches-catalyst-2960-x-series-switches':'campus-switch-replacement',
  'support-switches-catalyst-2960-xr-series-switches':'campus-switch-replacement',
  'support-wireless-5500-series-wireless-controllers':'wireless-controller-migration',
};

export function collectSupportProfiles(existing) {
  const known = new Map(existing.map(entry => [entry.product.id,entry]));
  const catalog = [];
  const directory = [];
  const evidence = new Map();
  const domain = {
    id:'cisco-support',name:'Cisco support catalogs',
    problem:'Explore installed product families and inspect Cisco’s published lifecycle markers.',
    families:[],
  };

  for (const source of sources) {
    const family = {
      id:'support-' + source.id,name:source.label,
      role:'Series listed in Cisco Support',products:[],
    };
    for (const row of source.rows) {
      let guide = known.get(row.existingId ?? row.id);
      if (!guide && row.id) {
        const product = {id:row.id,name:row.name,purpose:row.purpose,source:row.reference ?? row.url};
        guide = {
          domain,family,product,
          layout:row.layout,interfaces:row.interfaces,path:row.path,
          lab:row.lab ?? migrationLabs[row.id] ?? relatedLabs[source.id],
        };
        family.products.push(product);
        catalog.push(guide);
        known.set(row.id,guide);
      }
      if (!guide) throw new Error('Missing Cisco support guide for ' + row.name);
      const entry = {
        name:row.name,url:row.url,status:row.status,category:source.label,
        source:source.id,type:source.id,slug:guide.product.id,guide,
      };
      directory.push(entry);
      const records = evidence.get(guide.product.id) ?? [];
      records.push({...entry,categoryUrl:source.source});
      evidence.set(guide.product.id,records);
    }
    if (family.products.length) domain.families.push(family);
  }

  return {
    catalog,directory,domain,evidence,
    sources:sources.map(({id,label,source})=>({id,label,url:source})),
  };
}

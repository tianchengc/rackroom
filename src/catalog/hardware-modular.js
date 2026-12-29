const installation9400 = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9400/hardware/install/b_c9400_hig/b_c9400_hig_chapter_00.html';
const installation9600 = 'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9600/hardware/install/b_9600_hig/b_9600_hig_chapter_01.html';

const campusAccess = {
  parentId:'c9400',
  powerPosition:'top',
  lineCards:'Connect desks, phones and APs to a compatible copper PoE card such as the C9400-LC-48P. Use a card such as the C9400-LC-24XS for SFP or SFP+ links.',
  supervisors:'Use matching supervisor engines for active and standby operation. Inspect management and console connections separately from the data uplinks. Check which uplink groups remain available with two supervisors.',
  power:'Choose supported AC- or DC-input modules. Size the feeds for the chassis, installed cards and PoE load after a feed fails.',
};

const campusCore = {
  parentId:'c9600',
  powerPosition:'bottom',
  lineCards:'Connect distribution switches or core peers to the installed line cards. With Supervisor 2, the C9600X-LC-32CD offers 32 ports at 40/100G by default. Enabling 400G on port 27 or 31 disables three other ports in its group.',
  supervisors:'Install compatible matching supervisors for active and standby operation. Reserve console and out-of-band management ports for operating the switch and terminate production links on line cards.',
  power:'Choose supported AC- or DC-input modules. Check the actual input voltage and reserve enough remaining supply capacity for a feed or module failure.',
};

function chassisProfile(family,{name,purpose,source,rackUnits,slotCount,supervisorSlots,powerSupplyBays,powerRows,fanModel,fanCount}) {
  const slots = Array.from({length:slotCount},(_,index) =>
    supervisorSlots.includes(index+1) ? 'supervisor' : 'line-card');
  const lineSlots = slots.flatMap((slot,index)=>slot === 'line-card' ? [index+1] : []);
  return {
    parentId:family.parentId,
    product:{id:name.toLowerCase(),name,purpose,source},
    interfaces:[
      ['Line-card slots',lineSlots.length + ' slots · ' + lineSlots.join(', '),family.lineCards],
      ['Supervisor slots','Slots ' + supervisorSlots.join(' and '),family.supervisors],
      ['Power supply bays',powerSupplyBays + ' front-access bays',family.power],
      ['Fan tray and airflow',fanModel + ' · ' + fanCount + ' fans',
        'Service the single fan tray from the front or rear. Air normally crosses the chassis from right to left when viewed from the front. A compatible NEBS rack kit can direct airflow front to rear. Power supplies exhaust to the rear.'],
    ],
    panel:{chassis:{rackUnits,slots,powerSupplyBays,powerRows,powerPosition:family.powerPosition,fanSide:'left'}},
  };
}

export const modularHardwareModels = [
  chassisProfile(campusAccess,{
    name:'C9404R',
    purpose:'Use this 6 RU chassis to consolidate a smaller campus access block. Two line-card slots let you combine powered endpoint ports and fiber links in one frame.',
    source:installation9400 + '#ariaid-title3',
    rackUnits:6,slotCount:4,supervisorSlots:[2,3],powerSupplyBays:4,powerRows:1,fanModel:'C9404-FAN',fanCount:8,
  }),
  chassisProfile(campusAccess,{
    name:'C9407R',
    purpose:'Use this 10 RU chassis to aggregate building access connections. Five line-card slots let you spread endpoint and uplink connections across multiple cards.',
    source:installation9400 + '#ariaid-title4',
    rackUnits:10,slotCount:7,supervisorSlots:[3,4],powerSupplyBays:8,powerRows:2,fanModel:'C9407-FAN',fanCount:12,
  }),
  chassisProfile(campusAccess,{
    name:'C9410R',
    purpose:'Use this 13 RU chassis where the access design needs up to eight line cards. Size the rack and power feeds for the chosen mix of powered endpoints and optical uplinks.',
    source:installation9400 + '#ariaid-title5',
    rackUnits:13,slotCount:10,supervisorSlots:[5,6],powerSupplyBays:8,powerRows:2,fanModel:'C9410-FAN',fanCount:16,
  }),
  chassisProfile(campusCore,{
    name:'C9606R',
    purpose:'Use this 8 RU core chassis to aggregate routed links from campus distribution switches. Choose the supervisor and line-card mix together to match the required link speeds.',
    source:installation9600 + '#ariaid-title2',
    rackUnits:8,slotCount:6,supervisorSlots:[3,4],powerSupplyBays:4,powerRows:1,fanModel:'C9606-FAN',fanCount:9,
  }),
];

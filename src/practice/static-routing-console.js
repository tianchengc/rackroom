const mask = '255.255.255.0';
const publicGateway = '198.51.100.1';
const labRouter = {
  hq:{
    control:'forward', peerControl:'return', approved:'wan', peerApproved:'hq',
    wan:'172.16.0.1', neighbor:'172.16.0.2',
    localNetwork:'10.10.10.0', lan:'10.10.10.1', localHost:'10.10.10.10',
    remoteNetwork:'10.24.0.0', remoteHost:'10.24.0.50', remoteLan:'10.24.0.1',
    nextHops:{wan:'172.16.0.2',internet:publicGateway}, defaultGateway:publicGateway,
  },
  branch:{
    control:'return', peerControl:'forward', approved:'hq', peerApproved:'wan',
    wan:'172.16.0.2', neighbor:'172.16.0.1',
    localNetwork:'10.24.0.0', lan:'10.24.0.1', localHost:'10.24.0.50',
    remoteNetwork:'10.10.10.0', remoteHost:'10.10.10.10', remoteLan:'10.10.10.1',
    nextHops:{hq:'172.16.0.1',local:'10.24.0.254'},
  },
};

function connectedNetworks(router) {
  return [
    {prefix:'172.16.0.0/30',interface:'GigabitEthernet0/0',address:router.wan},
    {prefix:router.localNetwork+'/24',interface:'GigabitEthernet0/1',address:router.lan},
    ...(router.defaultGateway ? [{prefix:'198.51.100.0/30',interface:'GigabitEthernet0/2',address:'198.51.100.2'}] : []),
  ];
}

function numberForAddress(address) {
  return address.split('.').reduce((value,octet) => value*256+Number(octet),0);
}

function contains(prefix,address) {
  const [network,bits] = prefix.split('/');
  const blockSize = 2**(32-Number(bits));
  return Math.floor(numberForAddress(network)/blockSize)===Math.floor(numberForAddress(address)/blockSize);
}

function showRoutes(router,state,address) {
  const lines = connectedNetworks(router).map(entry => ({...entry,code:'C',description:'directly connected, ' + entry.interface}));
  const nextHop = router.nextHops[state[router.control]];
  if (nextHop) lines.push({prefix:router.remoteNetwork+'/24',code:'S',description:'[1/0] via '+nextHop});
  if (router.defaultGateway) lines.push({prefix:'0.0.0.0/0',code:'S*',description:'[1/0] via '+router.defaultGateway});
  const match = address ? lines.find(entry => contains(entry.prefix,address)) : null;
  const output = address ? (match ? [match] : []) : lines;
  return output.length
    ? output.map(({prefix,code,description}) => code.padEnd(4) + prefix.padEnd(19) + description).join('\n')
    : '% Network not in table.';
}

function configureRoute(router,api,remove,network,netmask,nextHop) {
  if (network!==router.remoteNetwork || netmask!==mask) return '% Use the assigned remote /24 prefix. The existing default route is outside this change.';
  const candidate = Object.keys(router.nextHops).find(option => router.nextHops[option]===nextHop);
  if (!candidate) return '% Next hop is outside this lab topology.';
  const current = api.state()[router.control];
  if (remove && current!==candidate) return '% No matching static route.';
  if (!remove && current!=='none' && current!==candidate) {
    return '% This ticket uses one path per prefix. Remove the existing next hop before adding another.';
  }
  api.apply(router.control,remove ? 'none' : candidate);
  return '';
}

function runPing(router,state,destination,source) {
  const connected = connectedNetworks(router);
  const addresses = connected.map(entry=>entry.address);
  if (source && !addresses.includes(source)) return '% Select a source address on this router.';
  const localTargets = [...addresses,router.localHost,router.defaultGateway];
  const remoteTargets = [router.neighbor,router.remoteHost,router.remoteLan];
  if (![...localTargets,...remoteTargets].includes(destination)) return '% Use a test address in this ticket.';
  const origin = source ?? connected.find(entry=>contains(entry.prefix,destination))?.address ?? router.wan;
  const forward = state[router.control]===router.approved;
  const canReturn = origin===router.wan || (origin===router.lan && state[router.peerControl]===router.peerApproved);
  const success = localTargets.includes(destination) || ((destination===router.neighbor || forward) && canReturn);
  return 'Sending 5 ICMP echoes to ' + destination + ', source ' + origin + '\n' +
    (success ? '!!!!!\nSuccess rate is 100 percent (5/5)' : '.....\nSuccess rate is 0 percent (0/5)');
}

const ipv4 = /^(?:\d{1,3}\.){3}\d{1,3}$/;
const validAddress = address => ipv4.test(address) && address.split('.').every(part=>Number(part)<=255);

function consoleFor(router) {
  return {
    privilegedHelp:'show running-config',
    configHelp:'ip route <prefix> <mask> <next hop>\nno ip route <prefix> <mask> <next hop>',
    help:'show ip interface brief\nshow ip route [address]\nping <address> [source <address>]',
    execute(command,mode,api) {
      const words = command.split(' ');
      if (mode==='config') {
        const remove = words[0]==='no';
        const parts = remove ? words.slice(1) : words;
        if (parts.length===5 && parts[0]==='ip' && parts[1]==='route' && parts.slice(2).every(validAddress)) {
          return configureRoute(router,api,remove,...parts.slice(2));
        }
      } else {
        const state = api.state();
        if (command==='show ip interface brief' || command==='sh ip int br') {
          return 'Interface              IP-Address       Status   Protocol\n' + connectedNetworks(router).map(entry =>
            entry.interface.padEnd(23) + entry.address.padEnd(17) + 'up       up').join('\n');
        }
        if (command==='show ip route' || (command.startsWith('show ip route ') && words.length===4 && validAddress(words[3]))) {
          return showRoutes(router,state,words[3]);
        }
        if (mode==='privileged' && (command==='show running-config' || command==='sh run')) {
          const nextHop = router.nextHops[state[router.control]];
          return [
            'Static-route configuration for this ticket',
            ...(router.defaultGateway ? ['ip route 0.0.0.0 0.0.0.0 ' + router.defaultGateway] : []),
            ...(nextHop ? ['ip route ' + router.remoteNetwork + ' ' + mask + ' ' + nextHop] : []),
          ].join('\n');
        }
        if (words[0]==='ping' && validAddress(words[1]) &&
            (words.length===2 || (words.length===4 && words[2]==='source' && validAddress(words[3])))) {
          return runPing(router,state,words[1],words[3]);
        }
      }
      return '% Command unavailable in this mode. Type ? for help.';
    },
  };
}

export const branchRoutingConsoles = Object.fromEntries(Object.entries(labRouter).map(([id,router]) => [id,consoleFor(router)]));

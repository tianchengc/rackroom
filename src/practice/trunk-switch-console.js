const allowedVlanLists = ['none','10','20','30','10,20','10,30','20,30','10,20,30','all'];
export const trunkAllowedOptions = allowedVlanLists.map(value => ({
  value,
  label: {none:'No VLANs',all:'All VLANs'}[value] ?? value.replaceAll(',',', '),
}));

const vlanIsAllowed = (list,vlan) => list==='all' || list.split(',').includes(vlan);
export const staffTrunkWorks = state => state.native==='999' && vlanIsAllowed(state.allowed,'30');

function configureAllowed(command,api) {
  const current = api.state().allowed;
  const match = /^(?:(add|remove) )?([\w,]+)$/.exec(command);
  if (!match) return '% Enter an allowed VLAN list. Type ? for help.';
  const [,operation,list] = match;
  if (!operation && ['all','none'].includes(list)) {
    api.apply('allowed',list);
    return '';
  }
  const requested = list.split(',');
  if (requested.some(vlan => !['10','20','30'].includes(vlan))) return '% This lab models VLANs 10, 20, and 30 for explicit lists.';
  if (current==='all' && operation==='add') return '';
  if (current==='all' && operation==='remove') return '% Set an explicit allowed list before removing individual VLANs in this lab.';
  const existing = current==='none' ? [] : current.split(',');
  const vlans = {
    add:[...new Set([...existing,...requested])],
    remove:existing.filter(vlan => !requested.includes(vlan)),
  }[operation] ?? [...new Set(requested)];
  api.apply('allowed',vlans.sort((a,b) => Number(a)-Number(b)).join(',') || 'none');
  return '';
}

function switchConsole({name,shortName,aliases,readOnly = false}) {
  return {
    label:'Switch',
    hint:'show interfaces trunk',
    help:'show interfaces trunk',
    privilegedHelp:'show running-config interface ' + name,
    configHelp:'interface ' + name,
    interfaceHelp:'switchport trunk allowed vlan <list | add list | remove list | all | none>\nswitchport trunk native vlan <vlan>',
    configurationInterface:aliases,
    readOnly,
    execute(command,mode,api) {
      const {allowed,native} = readOnly ? {allowed:'10,20,30',native:'999'} : api.state();
      const displayList = allowed==='all' ? '1-4094' : allowed;
      const configTarget = /^(?:show running-config|sh run) (?:interface|int) (.+)$/.exec(command)?.[1];
      if (mode==='privileged' && (['show running-config','sh run'].includes(command) ||
          (configTarget && aliases.includes(configTarget.replaceAll(' ',''))))) {
        return [
          'interface ' + name,
          ...(allowed==='all' ? [] : [' switchport trunk allowed vlan ' + allowed]),
          ' switchport trunk native vlan ' + native,
          ' switchport mode trunk',
          'end',
        ].join('\n');
      }
      if (['user','privileged'].includes(mode) && ['show interfaces trunk','show interface trunk','sh int trunk'].includes(command)) {
        return [
          'Port          Mode    Encapsulation  Status    Native vlan',
          shortName.padEnd(14) + 'on      802.1q         trunking  ' + native,
          '',
          'Port          Vlans allowed on trunk',
          shortName.padEnd(14) + displayList,
        ].join('\n');
      }
      if (mode==='interface' && !readOnly) {
        const allowedCommand = 'switchport trunk allowed vlan ';
        if (command.startsWith(allowedCommand)) return configureAllowed(command.slice(allowedCommand.length),api);
        const nativeVlan = /^switchport trunk native vlan (\d+)$/.exec(command)?.[1];
        if (nativeVlan) {
          if (!['999','30'].includes(nativeVlan)) return '% The native VLAN choices in this lab are 999 and 30.';
          api.apply('native',nativeVlan);
          return '';
        }
      }
      return '% Command unavailable in this mode. Type ? for help.';
    },
  };
}

export const trunkSwitchConsoles = {
  asw:switchConsole({
    name:'GigabitEthernet1/0/48',shortName:'Gi1/0/48',
    aliases:['gigabitethernet1/0/48','gi1/0/48','g1/0/48'],
  }),
  dsw:switchConsole({
    name:'TenGigabitEthernet1/0/1',shortName:'Te1/0/1',
    aliases:['tengigabitethernet1/0/1','te1/0/1'],readOnly:true,
  }),
};

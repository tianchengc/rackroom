import { createScene } from './scene.js';

const byId = id => document.getElementById(id);
const portLabel = number => 'Gi0/' + number;
const targetPort = 6;
const uplinkPort = 8;
const serverAddress = '192.168.20.50';
const tabs = ['patch','console','verify'];
const ports = Array.from({length:8},(_, index) => index+1);

function initialState() {
  return {
    workstation: 2, uplink: true, verified: false, mode: 'user', selectedPort: null,
    interfaces: ports.map(port => ({ mode: port === uplinkPort ? 'trunk' : 'access', vlan: port === 2 ? 10 : 1, enabled: true })),
  };
}

let state = initialState();
const intf = number => state.interfaces[number-1];
const isUp = number => intf(number).enabled && (number === state.workstation || (number === uplinkPort && state.uplink));
const targetConfigured = () => {
  const port = intf(targetPort);
  return port.mode === 'access' && port.vlan === 20 && port.enabled;
};
const uplinkIntact = () => isUp(uplinkPort) && intf(uplinkPort).mode === 'trunk';
const note = message => { byId('scene-note').textContent = message; };
const prompt = () => ({
  user:'SW1>', privileged:'SW1#', config:'SW1(config)#', interface:'SW1(config-if)#',
})[state.mode];

const buttons = ports.map(number => {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = portLabel(number);
  button.addEventListener('click', () => changePatch(number));
  byId('ports').append(button);
  return button;
});

function switchView(inspecting) {
  byId('location').textContent = inspecting ? 'Rack A01 / SW1 front ports' : 'Lab floor / Rack A01';
  byId('walk').classList.toggle('action-selected',!inspecting);
  byId('inspect').classList.toggle('action-selected',inspecting);
  byId('walk').setAttribute('aria-pressed',String(!inspecting));
  byId('inspect').setAttribute('aria-pressed',String(inspecting));
  note(inspecting
    ? 'Click Gi0/2 to unplug the amber lead, then click Gi0/6 to connect it.'
    : 'Walk toward Rack A01, or select Inspect rack to jump to the ports.');
  if (inspecting && state.workstation !== 2) note(patchDescription());
}

let scene;
try {
  scene = createScene({ host:byId('view'), onPort:changePatch, onView:switchView, onNotice:note });
} catch (error) {
  console.error('The rack scene could not start.',error);
  note('WebGL is unavailable. You can complete the ticket using the lab tools.');
  for (const button of byId('view').querySelectorAll('button')) button.disabled = true;
}
byId('walk').addEventListener('click',() => scene?.walk());
byId('inspect').addEventListener('click',() => scene?.inspect());

function patchDescription() {
  if (state.workstation === null) return 'Amber lead unplugged. Select a free switch port.';
  const link = isUp(state.workstation) ? 'link up' : 'link down';
  return 'WS-01 is patched into ' + portLabel(state.workstation) + ' · ' + link + '.';
}

function changePatch(number) {
  let message;
  if (number === uplinkPort) {
    state.uplink = !state.uplink;
    message = state.uplink ? 'Gi0/8 uplink cable reconnected.' : 'Gi0/8 uplink cable unplugged. Click Gi0/8 again to reconnect it.';
  } else if (state.workstation === number) {
    state.workstation = null;
    message = 'Amber lead unplugged. Select a free switch port.';
  } else if (state.workstation === null) {
    state.workstation = number;
    message = patchDescription();
  } else {
    note('Unplug the amber lead from ' + portLabel(state.workstation) + ' first.');
    byId('patch-status').textContent = 'Unplug the amber lead from ' + portLabel(state.workstation) + ' first.';
    return;
  }
  invalidateVerification();
  render();
  note(message);
  byId('patch-status').textContent = message;
}

function setStep(id,complete,number) {
  const step = byId(id);
  step.classList.toggle('complete',complete);
  step.querySelector('.step').textContent = complete ? '✓' : number;
  step.setAttribute('aria-label',(complete ? 'Complete. ' : 'Pending. ')+step.lastChild.textContent.trim());
}

function render() {
  scene?.updateLinks(state.workstation,state.uplink,isUp);
  for (const number of ports) {
    const button = buttons[number-1];
    button.dataset.link = isUp(number) ? 'up' : 'down';
    button.dataset.workstation = String(number === state.workstation);
    const attached = number === state.workstation ? ', WS-01 cable attached'
      : number === uplinkPort ? (state.uplink ? ', uplink cable attached' : ', uplink cable unplugged') : '';
    button.setAttribute('aria-label', portLabel(number) + attached + (isUp(number) ? ', link up' : ', link down'));
  }
  byId('patch-status').textContent = patchDescription();
  setStep('step-cable',state.workstation === targetPort,1);
  setStep('step-config',targetConfigured(),2);
  setStep('step-verify',state.verified,3);
  byId('ticket-status').textContent = state.verified ? 'Complete' : 'In progress';
  byId('ticket-status').classList.toggle('done',state.verified);
  byId('prompt').textContent = prompt();
}

function selectTab(tab, focus = false) {
  for (const key of tabs) {
    const active = key === tab;
    const button = byId('tab-'+key);
    button.setAttribute('aria-selected',String(active));
    button.tabIndex = active ? 0 : -1;
    byId(key).hidden = !active;
    if (active && focus) button.focus();
  }
}
for (const key of tabs) {
  const button = byId('tab-'+key);
  button.addEventListener('click',() => {
    selectTab(key);
    if (key === 'console') byId('command').focus();
  });
  button.addEventListener('keydown',event => {
    const index = tabs.indexOf(key);
    const target = { ArrowLeft:tabs[(index+2)%3], ArrowRight:tabs[(index+1)%3], Home:tabs[0], End:tabs[2] }[event.key];
    if (target) {
      event.preventDefault();
      selectTab(target,true);
    }
  });
}

function append(id,lines) {
  const log = byId(id);
  log.textContent += lines + '\n';
  log.scrollTop = log.scrollHeight;
}

function showStatus() {
  const header = 'Port    Status       VLAN';
  return [header,...ports.map(number => {
    const port = intf(number);
    const status = !port.enabled ? 'disabled' : isUp(number) ? 'connected' : 'notconnect';
    return portLabel(number).padEnd(8) + status.padEnd(13) + (port.mode === 'trunk' ? 'trunk' : port.vlan);
  })].join('\n');
}

function showVlan() {
  return ['VLAN  Name            Ports', ...[1,10,20].map(vlan => {
    const matching = ports.filter(number => intf(number).mode === 'access' && intf(number).vlan === vlan);
    const name = {1:'default',10:'staging',20:'lab-test'}[vlan];
    return String(vlan).padEnd(6) + name.padEnd(16) + matching.map(portLabel).join(', ');
  })].join('\n');
}

function help() {
  const show = 'show interfaces status\nshow vlan brief';
  const commands = {
    user: 'enable\n'+show,
    privileged: 'configure terminal\n'+show,
    config: 'interface Gi0/1 through Gi0/8\nend\nexit',
    interface: 'switchport mode access\nswitchport access vlan 20\nno shutdown\nend\nexit\ndo show interfaces status',
  };
  return commands[state.mode];
}

function runCommand(value) {
  const command = value.toLowerCase().trim().replace(/\s+/g,' ');
  if (command === '?' || command === 'help') return help();
  if (command === 'enable' && state.mode === 'user') {
    state.mode = 'privileged';
    return '';
  }
  if (['configure terminal','conf t','config t'].includes(command) && state.mode === 'privileged') {
    state.mode = 'config';
    return 'Enter configuration commands. End with CNTL/Z.';
  }
  const configuring = ['config','interface'].includes(state.mode);
  if (command === 'end' && configuring) {
    state.mode = 'privileged';
    state.selectedPort = null;
    return '';
  }
  if (command === 'exit') {
    state.mode = {user:'user',privileged:'user',config:'privileged',interface:'config'}[state.mode];
    state.selectedPort = null;
    return '';
  }
  if (!configuring || command.startsWith('do ')) {
    const show = configuring ? command.slice(3) : command;
    if (['show interfaces status','show interface status','sh int status'].includes(show)) return showStatus();
    if (['show vlan brief','sh vlan br'].includes(show)) return showVlan();
  }
  const interfaceMatch = /^(?:interface|int)\s*(?:gigabitethernet|gi|g)\s*0\/([1-8])$/.exec(command);
  if (interfaceMatch && configuring) {
    state.mode = 'interface';
    state.selectedPort = Number(interfaceMatch[1]);
    return '';
  }
  if (state.mode === 'interface') {
    const port = intf(state.selectedPort);
    const modeMatch = /^switchport mode (access|trunk)$/.exec(command);
    const vlanMatch = /^switchport access vlan (\d+)$/.exec(command);
    if (modeMatch) port.mode = modeMatch[1];
    else if (vlanMatch) {
      const vlan = Number(vlanMatch[1]);
      if (![1,10,20].includes(vlan)) return '% VLAN unavailable in this lab. Available VLANs: 1, 10, 20.';
      port.vlan = vlan;
    } else if (command === 'shutdown' || command === 'no shutdown') port.enabled = command === 'no shutdown';
    else return '% Command unavailable in this mode. Type ? for help.';
    invalidateVerification();
    return '';
  }
  return '% Command unavailable in this mode. Type ? for help.';
}

const history = [];
let historyIndex = 0;
const input = byId('command');
input.addEventListener('keydown', event => {
  if (['ArrowUp','ArrowDown'].includes(event.key) && history.length) {
    event.preventDefault();
    historyIndex = Math.max(0,Math.min(history.length,historyIndex+(event.key==='ArrowUp'?-1:1)));
    input.value = history[historyIndex] ?? '';
  }
  if (event.ctrlKey && event.key.toLowerCase() === 'z' && ['config','interface'].includes(state.mode)) {
    event.preventDefault();
    append('switch-log',prompt()+'^Z');
    runCommand('end');
    render();
  }
});
byId('switch-form').addEventListener('submit',event => {
  event.preventDefault();
  const value = input.value.trim();
  if (!value) return;
  history.push(value);
  historyIndex = history.length;
  append('switch-log',prompt()+value);
  const output = runCommand(value);
  if (output) append('switch-log',output);
  input.value = '';
  render();
  input.focus();
});

function invalidateVerification() {
  state.verified = false;
  if (byId('verify-result').textContent) {
    byId('verify-result').textContent = 'Lab state changed. Run a fresh ping.';
    byId('verify-result').classList.remove('pass');
  }
}

byId('ping').addEventListener('click',() => {
  const current = state.workstation;
  const localLink = current !== null && isUp(current);
  const access = localLink && intf(current).mode === 'access' && intf(current).vlan === 20;
  const reachable = access && uplinkIntact();
  append('verify-log','WS-01$ ping -c 4 '+serverAddress);
  if (reachable) {
    for (let sequence=1;sequence<=4;sequence++) {
      append('verify-log','64 bytes from '+serverAddress+': icmp_seq='+sequence+' ttl=64');
    }
    append('verify-log','4 packets transmitted, 4 received');
  } else {
    append('verify-log', localLink ? '4 packets transmitted, 0 received' : 'ping: Network is unreachable');
  }
  state.verified = reachable && current === targetPort && targetConfigured();
  const result = byId('verify-result');
  if (state.verified) result.textContent = 'Ticket complete. WS-01 reaches the server from Gi0/6 and the uplink is up.';
  else if (reachable) result.textContent = 'Ping passed. The ticket still requires the WS-01 cable on Gi0/6.';
  else if (!localLink) result.textContent = 'WS-01 has no active switch link. Check the patch lead and port.';
  else if (!access) result.textContent = 'Link is up. Check that the workstation’s port is in access VLAN 20.';
  else result.textContent = 'Check that Gi0/8 is connected, enabled, and in trunk mode.';
  result.classList.toggle('pass',state.verified);
  render();
});

function reset() {
  state = initialState();
  history.length = 0;
  historyIndex = 0;
  input.value = '';
  byId('switch-log').textContent = 'SW1 ready. Type ? for available commands.\n';
  byId('verify-log').textContent = 'Run a ping from WS-01 to the test server.\n';
  byId('verify-result').textContent = '';
  byId('verify-result').classList.remove('pass');
  selectTab('patch');
  scene?.resetPosition();
  render();
}
byId('reset').addEventListener('click',reset);
reset();

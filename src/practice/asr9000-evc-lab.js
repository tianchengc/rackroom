import { check, control, diagnostic, healthyIf, lab, link, node, option } from './define.js';

const uni = 'TenGigE0/1/0/4';
const attachment = uni+'.88';
const referenceAttachment = uni+'.410';
const marketDomain = 'market';
const referenceDomain = 'river';
const westTag = 310;
const stagedTag = 311;
const eastTag = 1310;
const referenceTag = 410;
const eastPeer = '192.0.2.18';
const marketPw = 7310;
const referencePw = 7410;
const rewriteCommand = 'rewrite ingress tag pop 1 symmetric';
const configCommand = 'show running-config interface '+attachment;
const bridgeCommand = 'show l2vpn bridge-domain group metro detail';
const operational = {
  ['show interfaces '+uni]:'link',
  [configCommand]:'attachment',
  [bridgeCommand]:'bridges',
};
const operationalCommands = Object.keys(operational);
const diagnosticsByCommand = Object.fromEntries(
  Object.entries(operational).map(([command, id])=>[command.toLowerCase(),id]),
);

const configurations = [westTag,stagedTag].flatMap(vlan=>[false,true].flatMap(pop=>
  [null,marketDomain,referenceDomain].map(domain=>option(
    Object.freeze({vlan,pop,domain}),
    'VLAN '+vlan+', '+(pop ? 'symmetric tag pop' : 'no rewrite')+', '+(domain ?? 'unattached'),
  )),
));

function configuration({vlan,pop,domain}) {
  return configurations.find(({value})=>value.vlan===vlan && value.pop===pop && value.domain===domain).value;
}

const initial = configuration({vlan:stagedTag,pop:false,domain:null});
const ready = ({market})=>market.vlan===westTag && market.pop && market.domain===marketDomain;

function attachmentOutput({market}) {
  return [
    'interface '+attachment+' l2transport',
    ' encapsulation dot1q '+market.vlan,
    ...(market.pop ? [' '+rewriteCommand] : []),
    '!',
  ].join('\n');
}

function bridgeOutput({market}) {
  return [
    'Bridge group: metro, bridge-domain: '+marketDomain+', state: up',
    '  Attachment circuits: '+(market.domain===marketDomain ? attachment+' (up)' : 'none'),
    '  Access PW: '+eastPeer+', PW ID '+marketPw+', state: up',
    '',
    'Bridge group: metro, bridge-domain: '+referenceDomain+', state: up',
    '  Attachment circuits: '+referenceAttachment+' (up)'+(market.domain===referenceDomain ? ', '+attachment+' (up)' : ''),
    '  Access PW: '+eastPeer+', PW ID '+referencePw+', state: up',
  ].join('\n');
}

function candidateDiff(current,next) {
  const lines = [];
  if (current.vlan!==next.vlan || current.pop!==next.pop) {
    lines.push(' interface '+attachment+' l2transport');
    if (current.vlan!==next.vlan) {
      lines.push('- encapsulation dot1q '+current.vlan,'+ encapsulation dot1q '+next.vlan);
    }
    if (current.pop!==next.pop) lines.push((next.pop ? '+ ' : '- ')+rewriteCommand);
  }
  if (current.domain!==next.domain) {
    lines.push(' l2vpn','  bridge group metro');
    if (current.domain) lines.push('   bridge-domain '+current.domain,'-   interface '+attachment);
    if (next.domain) lines.push('   bridge-domain '+next.domain,'+   interface '+attachment);
  }
  return lines.join('\n') || 'No uncommitted change.';
}

function openEvcConsole(hostname,api) {
  const root = 'config';
  const efp = 'config-subif-l2';
  const l2vpn = 'config-l2vpn';
  const group = 'config-l2vpn-bg';
  const domain = 'config-l2vpn-bg-bd';
  const ac = 'config-l2vpn-bg-bd-ac';
  const parent = {[efp]:root,[l2vpn]:root,[group]:l2vpn,[domain]:group,[ac]:domain};
  const scopedInterface = '(?:interface|int) (?:tengige|te) ?0/1/0/4\\.88';
  const selectEfp = new RegExp('^'+scopedInterface+' l2transport$');
  const selectAc = new RegExp('^(no )?'+scopedInterface+'$');
  const help = {
    [root]:['interface '+attachment+' l2transport','l2vpn'],
    [efp]:['encapsulation dot1q <'+westTag+' | '+stagedTag+'>',rewriteCommand,'no '+rewriteCommand],
    [l2vpn]:['bridge group metro'],
    [group]:['bridge-domain <'+marketDomain+' | '+referenceDomain+'>'],
    [domain]:['interface '+attachment,'no interface '+attachment],
    [ac]:[],
  };
  let mode = 'exec';
  let selectedDomain;
  let draft = null;
  const running = ()=>api.state().market;
  const next = ()=>draft ? configuration(draft) : running();

  function stage(fields) {
    draft = {...next(),...fields};
    return '';
  }

  function interpret(command) {
    if (command==='?' || command==='help') {
      if (mode==='exec') return ['configure',...operationalCommands].join('\n');
      return [...help[mode],'show configuration changes diff','commit','abort','exit','end',
        ...operationalCommands.map(reading=>'do '+reading)].join('\n');
    }
    const read = mode==='exec' ? command : command.startsWith('do ') ? command.slice(3) : '';
    const normalized = read.replace(/^sh /,'show ').replace(/^show run /,'show running-config ');
    if (Object.hasOwn(diagnosticsByCommand,normalized)) return api.inspect(diagnosticsByCommand[normalized]);
    if (mode==='exec') {
      if (!['configure','configure terminal','conf t'].includes(command)) {
        return '% Command unavailable in EXEC mode. Type ? for help.';
      }
      mode = root;
      return 'Configuration session open. Review and commit staged changes.';
    }
    if (command==='show configuration changes diff') return candidateDiff(running(),next());
    if (command==='commit') {
      const proposed = next();
      draft = null;
      if (proposed===running()) return '% No uncommitted change.';
      api.apply('market',proposed);
      return 'Commit complete.';
    }
    if (command==='abort') {
      draft = null;
      mode = 'exec';
      return 'Exited configuration. Uncommitted edits discarded.';
    }
    if (command==='end' || (command==='exit' && mode===root)) {
      if (next()!==running()) return '% Use commit or abort before leaving configuration mode.';
      draft = null;
      mode = 'exec';
      return '';
    }
    if (command==='exit') {
      mode = parent[mode];
      return '';
    }
    if (mode===root && selectEfp.test(command)) {
      mode = efp;
      return '';
    }
    if (mode===root && command==='l2vpn') {
      mode = l2vpn;
      return '';
    }
    if (mode===efp) {
      const vlan = Number(/^encapsulation dot1q (\d+)$/.exec(command)?.[1]);
      if (vlan===referenceTag) return '% VLAN '+referenceTag+' is already classified by '+referenceAttachment+'.';
      if ([westTag,stagedTag].includes(vlan)) return stage({vlan});
      if (command===rewriteCommand) return stage({pop:true});
      if (command==='no '+rewriteCommand) return stage({pop:false});
    }
    if (mode===l2vpn && command==='bridge group metro') {
      mode = group;
      return '';
    }
    if (mode===group) {
      const name = /^bridge-domain (\S+)$/.exec(command)?.[1];
      if ([marketDomain,referenceDomain].includes(name)) {
        selectedDomain = name;
        mode = domain;
        return '';
      }
    }
    if (mode===domain) {
      const match = selectAc.exec(command);
      if (match?.[1]) {
        if (next().domain===selectedDomain) return stage({domain:null});
        return '% This attachment is not configured in '+selectedDomain+'.';
      }
      if (match) {
        const currentDomain = next().domain;
        if (currentDomain && currentDomain!==selectedDomain) {
          return '% Remove this attachment from '+currentDomain+' before adding it to '+selectedDomain+'.';
        }
        mode = ac;
        return stage({domain:selectedDomain});
      }
    }
    return '% Command outside this configuration context or ticket scope. Type ? for help.';
  }

  return {
    prompt:()=> 'RP/0/RSP0/CPU0:'+hostname+(mode==='exec' ? '' : '('+mode+')')+'#',
    interpret,
  };
}

function westProbe({market}) {
  const source = 'CE-WEST sends 20 tagged test frames on VLAN '+westTag+'. ';
  if (market.vlan!==westTag) return source+'The UNI is up, but '+attachment+' matches VLAN '+market.vlan+'. CE-EAST receives 0/20.';
  if (!market.domain) return source+'The EFP matches, but it has no bridge-domain membership. CE-EAST receives 0/20.';
  if (market.domain===referenceDomain) return source+'The frames enter the RIVER bridge domain. CE-EAST MARKET receives 0/20.';
  if (!market.pop) return source+'The west tag remains inside the service. CE-EAST observes the unexpected inner VLAN '+westTag+' and accepts 0/20 frames.';
  return source+'PE-WEST removes the local tag. PW '+marketPw+' carries the payload and PE-EAST adds VLAN '+eastTag+'. CE-EAST accepts 20/20.';
}

function eastProbe({market}) {
  const source = 'CE-EAST sends 20 tagged test frames on VLAN '+eastTag+'. ';
  if (market.domain!==marketDomain) return source+'The MARKET pseudowire reaches PE-WEST, which has no MARKET customer attachment. CE-WEST receives 0/20.';
  if (!market.pop) return source+'PE-WEST emits untagged frames. CE-WEST accepts 0/20 on its tagged handoff.';
  if (market.vlan!==westTag) return source+'PE-WEST emits VLAN '+market.vlan+'. CE-WEST accepts 0/20 on VLAN '+westTag+'.';
  return source+'PE-EAST removes the local tag. PW '+marketPw+' carries the payload and PE-WEST adds VLAN '+westTag+'. CE-WEST accepts 20/20.';
}

function verifiedAfterChange(history,...ids) {
  const finalChange = history.findLastIndex(event=>event.controlId==='market');
  return ids.every(id=>history.slice(finalChange+1).some(event=>event.diagnosticId===id));
}

export const asr9000EvcLab = lab({
  id:'asr9000-evc-handoff',area:'Carrier Ethernet operations',level:'Professional',kind:'Change',minutes:14,
  title:'Activate a tagged customer handoff on a live shared UNI',
  summary:'Commit an IOS XR Ethernet Flow Point and bridge-domain change while an existing service uses the same fiber.',
  ticket:'PE-WEST is ready for the MARKET service handoff. The customer sends VLAN '+westTag+' over the shared 10 GbE user-network interface (UNI). Its far site uses VLAN '+eastTag+'. The transport team reports that the MARKET access pseudowire is up, but the customer’s trial frames do not reach the far site. Inspect the live transport and activate only the reserved west Ethernet Flow Point (EFP).',
  constraints:[
    'Before editing, capture the physical UNI state, the west EFP running configuration, both bridge domains, and a MARKET trial from CE-WEST.',
    'The approved attachment is '+attachment+'. Classify the customer’s assigned west tag there and normalize it with symmetric tag pop. The subinterface number is an inventory identifier.',
    'The service order assigns bridge group metro, bridge-domain '+marketDomain+', and existing PW '+marketPw+'. Keep the physical UNI, PE-EAST, the pseudowires, and the live RIVER attachment '+referenceAttachment+' in service.',
    'Review the candidate diff before committing. Repeat the running EFP and bridge checks, send fresh MARKET probes in both directions, and check the RIVER path and frame isolation.',
  ],
  nodes:[
    node('market-west','CE-WEST MARKET','New customer handoff · VLAN '+westTag),
    node('river-west','CE-WEST RIVER','Live reference handoff · VLAN '+referenceTag),
    node('demarc','WEST DEMARC','Demarcation switch multiplexes both VLANs onto the provider UNI'),
    node('west','PE-WEST','ASR 9006 IOS XR · shared '+uni,'asr-9006'),
    node('core','MPLS TRANSPORT','Carries MARKET PW '+marketPw+' and RIVER PW '+referencePw,'ncs5500'),
    node('east','PE-EAST','ASR 9000 · existing remote attachments','asr-9006'),
    node('market-east','CE-EAST MARKET','Remote customer handoff · VLAN '+eastTag),
    node('river-east','CE-EAST RIVER','Remote reference handoff · VLAN 1410'),
  ],
  links:[
    link('market-west','demarc','West customer VLAN '+westTag),
    link('river-west','demarc','Existing customer VLAN '+referenceTag),
    link('demarc','west','Shared 10 GbE fiber UNI · west tags '+westTag+' and '+referenceTag),
    link('west','core','West MPLS core link · both PWs established'),
    link('core','east','East MPLS core link · both PWs established'),
    link('east','market-east','MARKET service to VLAN '+eastTag,healthyIf(ready)),
    link('east','river-east','Existing RIVER service to VLAN 1410'),
  ],
  consoles:{west:{label:'IOS XR',hint:'show interfaces '+uni,stackPrompt:true,openSession:openEvcConsole}},
  controls:[{...control('market','west','MARKET west attachment',initial,...configurations),consoleOnly:true}],
  diagnostics:[
    diagnostic('link','west','Check the physical state of the shared 10 GbE UNI',()=>
      uni+' is up, line protocol is up\n  Speed 10000 Mb/s; full duplex.\n  The shared fiber remained in service during the trial.'),
    diagnostic('attachment','west','Read the reserved west EFP running configuration',attachmentOutput),
    diagnostic('bridges','west','Compare both bridge domains and access pseudowires',bridgeOutput),
    diagnostic('remote-attachment','east','Confirm the preconfigured MARKET far-side handoff',()=>
      'PE-EAST bridges PW '+marketPw+' to a Layer 2 attachment that matches VLAN '+eastTag+' and uses symmetric tag pop. RIVER uses PW '+referencePw+' and VLAN 1410. Both pseudowires are up.'),
    diagnostic('west-forward','market-west','Send new MARKET frames west to east and read the far capture',westProbe),
    diagnostic('east-return','market-east','Send new MARKET frames east to west and read the west capture',eastProbe),
    diagnostic('river-probe','river-west','Run a bidirectional RIVER reference trial',()=>
      'RIVER receives 20/20 frames at each end. Its west VLAN '+referenceTag+' and east VLAN 1410 still use PW '+referencePw+'.'),
    diagnostic('isolation','river-east','Check reciprocal broadcast isolation at both remote handoffs',({market})=>
      market.vlan===westTag && market.domain===referenceDomain
        ? 'The MARKET EFP is in RIVER. Each customer’s test broadcast can enter the other customer’s forwarding domain. Isolation failed.'
        : 'No MARKET test broadcast appears on the RIVER handoff. No RIVER test broadcast appears on the MARKET handoff.'),
  ],
  checks:[
    check('preflight','Record the physical, service, and customer baseline',(_state,history)=>
      ['link','attachment','bridges','west-forward'].every(id=>history.some(event=>event.diagnosticId===id && event.state.market===initial)),
      'The UNI and both pseudowires were up. The west EFP did not match the offered tag and had no bridge-domain membership.',
      'Read the shared link, reserved EFP, and bridge domains in the starting configuration. Run the MARKET trial before the committed repair.'),
    check('activation','Verify the scoped EFP and bridge-domain commit',(state,history)=>
      ready(state) && verifiedAfterChange(history,'attachment','bridges'),
      'The running EFP matches VLAN '+westTag+', strips and restores one tag symmetrically, and joins the MARKET bridge domain.',
      'Commit the EFP and bridge-domain changes and repeat both running checks.'),
    check('delivery','Verify fresh MARKET deliveries in both directions',(state,history)=>
      ready(state) && verifiedAfterChange(history,'west-forward','east-return'),
      'Both customer receivers accepted their trial frames with the local tag. MARKET crossed PW '+marketPw+'.',
      'Run new west-to-east and east-to-west MARKET trials after the final commit.'),
    check('reference','Verify the live RIVER service and customer separation',(state,history)=>
      ready(state) && verifiedAfterChange(history,'river-probe','isolation'),
      'RIVER continues to pass in both directions and the customer bridge domains are isolated.',
      'After activating MARKET, repeat the RIVER reference trial and reciprocal broadcast check.'),
  ],
  resources:[
    {label:'Cisco IOS XR L2VPN attachment circuits, tag rewrite, and access pseudowires',url:'https://www.cisco.com/c/en/us/support/docs/routers/asr-9000-series-aggregation-services-routers/116453-technote-ios-xr-l2vpn-00.html'},
    {label:'Cisco ASR 9000 IOS XR configuration diff and commit reference',url:'https://www.cisco.com/c/en/us/td/docs/iosxr/asr9000/general-administration/command/b-general-administration-command-ios-xr-asr9000/m_yr_conf.html'},
  ],
});

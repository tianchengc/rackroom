import { check, control, diagnostic, healthyIf, lab, link, node, option } from './define.js';

const guide = 'https://www.cisco.com/c/en/us/products/collateral/networking/cloud-networking/application-centric-infrastructure/contract-guide.html';
const partner = '198.51.100.70';
const approvedPrefix = partner+'/32';
const comparison = '198.51.100.85';
const application = '10.72.10.40';
const allowedClass = 'PARTNER-APP (pcTag 32775)';
const defaultClass = 'OTHER-PARTNER (pcTag 32777)';
const reads = {'show ip route bgp vrf training:web':'external-routes','show zoning-rule scope 2097164':'zoning'};

function sourceClass(state,address) {
  const included = address===partner || (state.subnet==='wide' && address===comparison);
  return state.subnet!=='none' && included ? allowedClass : defaultClass;
}

function reachesApp(state,address) {
  return sourceClass(state,address)===allowedClass && state.contract==='consume';
}

function observed(history,...ids) {
  return ids.every(id=>history.some(event=>event.diagnosticId===id));
}

function fresh(history) {
  return history.slice(history.findLastIndex(event=>event.controlId)+1);
}

export const aciL3OutExternalEpgLab = lab({
  id:'aci-l3out-external-epg',area:'Cisco ACI external routing',level:'Professional',kind:'Incident',minutes:12,
  title:'Restore the external EPG and HTTPS contract for one client',
  summary:'Trace an ACI policy drop despite complete routing. Classify one external client and attach its consumer contract without granting access to the neighboring client.',
  ticket:'A partner’s approved health probe stopped reaching the app after an external EPG cleanup. The routed uplink and both BGP prefixes are still present. Recover only this client’s classification and contract, then verify a second external client remains denied.',
  constraints:[
    'The ASR advertises 198.51.100.0/24 into the existing L3Out in Training:Web. The app bridge-domain subnet is already advertised back to the ASR. Both test clients use that same routed handoff.',
    'OTHER-PARTNER already classifies the /24 and has no app contract. Classify only '+approvedPrefix+' in PARTNER-APP using External Subnets for the External EPG. The WEB EPG provides the existing PARTNER-HTTPS contract for TCP destination 443 with the matching reply filter.',
    'Make PARTNER-APP the consumer of the existing contract. Preserve BGP, import and export policy, the provider, and the OTHER-PARTNER EPG. Compare current source classification with fresh application tests before and after the change.',
  ],
  nodes:[
    node('partner','APPROVED PARTNER','External health probe · '+partner),
    node('comparison','COMPARISON PARTNER','Different identity on the same routed prefix · '+comparison),
    node('router','PARTNER ROUTER','Cisco ASR 1001-X · existing external BGP and return route','asr1001-x'),
    node('leaf','ACI BORDER LEAF','Nexus 93180YC-FX3 · Training:Web VRF scope 2097164','n9k-c93180yc-fx3'),
    node('apic','CISCO APIC','External EPG subnets, contract relationships, and deployed policy','apic-server-m4'),
    node('app','WEB ENDPOINT GROUP','Application at '+application+' · provides PARTNER-HTTPS'),
  ],
  links:[
    link('partner','router','Approved partner test client'),
    link('comparison','router','Separate client in the same advertised subnet'),
    link('router','leaf','Established routed L3Out and existing BGP policy'),
    link('apic','leaf','APIC publishes EPG and contract policy'),
    link('leaf','app','WEB EPG · application path for the approved client',healthyIf(state=>reachesApp(state,partner))),
  ],
  consoles:{leaf:{
    label:'ACI NX-OS',readOnly:true,hint:'show ip route bgp vrf Training:Web',help:Object.keys(reads).join('\n'),
    execute:(line,_mode,api)=>Object.hasOwn(reads,line) ? api.inspect(reads[line]) : '% Type ? for the supported read-only commands.',
  }},
  controls:[
    control('subnet','apic','PARTNER-APP · External Subnets for the External EPG','none',
      option('none','No classification subnet'),option('host',approvedPrefix+' only'),option('wide','198.51.100.64/26 · includes both test clients')),
    control('contract','apic','PARTNER-APP relationship to PARTNER-HTTPS','none',
      option('none','No relationship'),option('consume','Consume PARTNER-HTTPS'),option('provide','Provide PARTNER-HTTPS')),
  ],
  diagnostics:[
    diagnostic('external-routes','leaf','Read the existing BGP route in Training:Web',()=>
      'IP Route Table for VRF "Training:Web"\n198.51.100.0/24, ubest/mbest: 1/0\n  *via 192.0.2.2, [20/0], bgp-65050, external'),
    diagnostic('return-route','router','Check the peer’s return route to the WEB subnet',()=>
      'BGP neighbor 192.0.2.1 is Established. 10.72.10.0/24 is installed via the existing ACI border leaf.'),
    diagnostic('classification','apic','Compare the effective external EPG for both client IPs',state=>[
      'Training:Web · External EPG subnet classification',
      partner+' → '+sourceClass(state,partner), comparison+' → '+sourceClass(state,comparison),
      'The /24 BGP route is unchanged. The external EPG lookup uses the most specific matching classification subnet.',
    ].join('\n')),
    diagnostic('binding','apic','Inspect both sides of PARTNER-HTTPS',state=>
      'WEB · provider · TCP destination 443\nPARTNER-APP · '+
      ({none:'no relationship',consume:'consumer',provide:'provider'})[state.contract]+
      '\nOTHER-PARTNER · no contract with WEB'),
    diagnostic('zoning','leaf','Read the programmed contract rule in scope 2097164',state=>
      'Rule ID  SrcEPG  DstEPG  FilterID  operSt   Scope    Action\n'+
      (state.contract==='consume' ? '  8121    32775   32771     41     enabled  2097164  permit\n' : '')+
      '  8101        0       0   implicit enabled  2097164  deny\nFilter 41 matches the prepared HTTPS contract.'),
    diagnostic('partner-test','partner','Make a fresh approved HTTPS request',state=>
      reachesApp(state,partner) ? 'HTTPS 200 OK from '+application+'. The client is classified in '+allowedClass+'.' :
        'The routed probe reaches the leaf. Policy denies HTTPS from '+sourceClass(state,partner)+' to WEB.'),
    diagnostic('comparison-test','comparison','Run the same HTTPS request from the unapproved client',state=>
      reachesApp(state,comparison) ? 'The comparison request unexpectedly reaches WEB. The selected subnet classifies this client in '+allowedClass+'.' :
        'HTTPS is denied for the comparison client in '+sourceClass(state,comparison)+'.'),
  ],
  checks:[
    check('baseline','Confirm working routing and locate the policy boundary',(_state,history)=>{
      const firstChange = history.findIndex(event=>event.controlId);
      return observed(history.slice(0,firstChange<0 ? history.length : firstChange),
        'external-routes','return-route','classification','binding','partner-test','comparison-test');
    },'Both directions have a route. The partner maps to OTHER-PARTNER and has no matching HTTPS contract to WEB.',
    'Before editing, inspect both routes, read classification and contract relationships, and make both external test requests.'),
    check('policy','Verify the host prefix and consumer contract on the fabric',(state,history)=>
      state.subnet==='host' && state.contract==='consume' && observed(fresh(history),'classification','binding','zoning'),
    'The /32 classifies only the approved partner in PARTNER-APP. The installed zoning rule permits that consumer to reach WEB using HTTPS.',
    'Set the precise classification and consumed contract, then reread their relationship and the leaf’s zoning rule.'),
    check('scope','Prove the approved and comparison outcomes with fresh requests',(state,history)=>
      reachesApp(state,partner) && !reachesApp(state,comparison) && observed(fresh(history),'partner-test','comparison-test','external-routes'),
    'The approved health probe succeeds, the other client is still denied, and the BGP route still covers the same external /24.',
    'After the policy change, make both requests again and verify the underlying external route.'),
  ],
  resources:[
    {label:'Cisco ACI contract guide and longest-prefix external EPG classification',url:guide},
    {label:'Cisco ACI L3Out subnet classification and border-leaf routing diagnostics',url:'https://www.cisco.com/c/en/us/support/docs/cloud-systems-management/application-centric-infrastructure-simulator/224895-troubleshoot-l3out-subnet.html'},
    {label:'Cisco ACI zoning rules and external forwarding troubleshooting',url:'https://www.cisco.com/c/en/us/support/docs/cloud-systems-management/application-policy-infrastructure-controller-apic/218046-troubleshoot-aci-external-forwarding.html'},
  ],
});

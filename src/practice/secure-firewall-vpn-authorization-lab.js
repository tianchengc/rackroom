import { check, control, diagnostic, lab, link, node, option } from './define.js';

const guide = 'https://www.cisco.com/c/en/us/td/docs/security/secure-firewall/management-center/device-config/760/management-center-device-config-76/secure-connections-remote-access.html';
const profile = 'PARTNER-ACCESS';
const policies = {quarantine:'PARTNER-QUARANTINE',pilot:'PARTNER-OPS-PILOT',employee:'EMPLOYEE-FULL'};
const sessions = {
  'show vpn-sessiondb detail anyconnect filter name lab-pilot':'pilot-session',
  'show vpn-sessiondb detail anyconnect filter name lab-reference':'reference-session',
};

function lastConnection(history) {
  return history.findLastIndex(event=>event.controlId==='connection' && event.value==='connected');
}

function effectivePolicy(history) {
  const connectedAt = lastConnection(history);
  if (connectedAt<0) return 'quarantine';
  return history.slice(0,connectedAt).findLast(event=>event.controlId==='authorization')?.value ?? 'quarantine';
}

function connected(state) {
  return state.connection==='connected';
}

function appWorks(state,history) {
  return connected(state) && effectivePolicy(history)!=='quarantine';
}

function observed(history,...ids) {
  return ids.every(id=>history.some(event=>event.diagnosticId===id));
}

function sessionText(identity,index,policy,address) {
  return 'Session Type: AnyConnect Detailed\nUsername      : '+identity+'\nIndex         : '+index+
    '\nAssigned IP   : '+address+'\nGroup Policy  : '+policy+'\nTunnel Group  : '+profile;
}

export const secureFirewallVpnAuthorizationLab = lab({
  id:'secure-firewall-vpn-authorization',area:'Secure Firewall perimeter and VPN operations',level:'Professional',kind:'Incident',minutes:12,
  title:'Repair a Secure Client session with the wrong RADIUS authorization',
  summary:'Trace the distinction between VPN login and group-policy assignment, correct one ISE authorization result, and verify a fresh Secure Client session.',
  ticket:'A managed partner laptop can sign in to the Remote Access VPN, but the operations portal denies its traffic. The correct access policy is already deployed on the firewall. Follow the authorization decision from ISE to the gateway and update only the pilot identity’s result.',
  constraints:[
    'Both lab identities connect through PARTNER-ACCESS with the existing authentication and MFA requirements. Firewall Management Center already deployed PARTNER-OPS-PILOT, PARTNER-QUARANTINE, and EMPLOYEE-FULL. The pilot is entitled to the operations portal only, and the comparison partner remains in quarantine.',
    'The ISE pilot authorization rule is matched correctly, but returns the old group name in RADIUS Class (attribute 25). Select the approved return value for that rule. Leave the connection profile default, group-policy contents, MFA, traffic rules, and comparison authorization intact.',
    'An established fixture session keeps its original authorization. After the correction, disconnect only the test laptop and make a new connection. Compare the RADIUS result, applied VPN session, approved portal access, and both negative checks.',
  ],
  nodes:[
    node('client','PILOT SECURE CLIENT','Managed partner test laptop · isolated VPN reconnect','secure-client'),
    node('headend','REMOTE-ACCESS HEADEND','Secure Firewall 3130 · Threat Defense remote access VPN','fpr3130'),
    node('fmc','FIREWALL MANAGEMENT CENTER','Existing deployed connection profile and group policies','fmc1800-k9'),
    node('ise','ISE POLICY SERVICE','Partner authorization profile and latest Access-Accept attributes','ise'),
    node('portal','OPERATIONS PORTAL','Approved HTTPS destination for the pilot group'),
    node('reference','COMPARISON PARTNER','Independent Secure Client session that must remain restricted'),
  ],
  links:[
    link('client','headend','Secure Client · selected partner connection profile',state=>connected(state) ? 'up' : 'down'),
    link('headend','ise','RADIUS identity and authorization result'),
    link('fmc','headend','Already-deployed VPN configuration and group policies'),
    link('headend','portal','Pilot operations application',(state,history)=>appWorks(state,history) ? 'up' : 'degraded'),
    link('reference','headend','Independent comparison VPN session'),
  ],
  consoles:{headend:{
    label:'Cisco Secure Firewall Threat Defense',readOnly:true,hint:Object.keys(sessions)[0],help:Object.keys(sessions).join('\n'),
    execute:(line,_mode,api)=>Object.hasOwn(sessions,line) ? api.inspect(sessions[line]) : '% Type ? for the supported session diagnostics.',
  }},
  controls:[
    control('authorization','ise','Pilot authorization result · RADIUS Class (25)','quarantine',
      ...Object.entries(policies).map(([value,name])=>option(value,'OU='+name))),
    control('connection','client','Pilot Secure Client session','connected',
      option('connected','Connect using the existing MFA flow'),option('disconnected','Disconnect the pilot test session')),
  ],
  diagnostics:[
    diagnostic('profile','fmc','Read the deployed connection profile and allowed group policies',()=>
      profile+' · default '+policies.quarantine+'\nExisting policy objects: '+Object.values(policies).join(', ')+
      '\nReviewed scope: the pilot group admits operations HTTPS. The employee group also reaches management and is outside the published partner scope.'),
    diagnostic('authorization','ise','Compare the saved pilot rule and the last RADIUS response',(state,history)=>
      'Policy Set: Partner VPN · Rule: Managed pilot\nSaved result: Class (25) = OU='+policies[state.authorization]+
      '\nLast pilot login: Access-Accept · Class (25) = OU='+policies[effectivePolicy(history)]+'. Authentication and MFA succeeded.'),
    diagnostic('pilot-session','headend','Read the applied session group policy for lab-pilot',(state,history)=>
      connected(state) ? sessionText('lab-pilot',21+history.filter(event=>event.controlId==='connection' && event.value==='connected').length,
        policies[effectivePolicy(history)],'192.0.2.24') : 'No active AnyConnect session matches lab-pilot.'),
    diagnostic('reference-session','headend','Read the comparison partner’s applied session group',()=>
      sessionText('lab-reference',18,policies.quarantine,'192.0.2.25')),
    diagnostic('portal','client','Request the operations portal on the pilot session',(state,history)=>
      appWorks(state,history) ? 'A new HTTPS request returns 200 OK from the operations portal.' :
        connected(state) ? 'VPN login is up. The operations portal request is denied under the applied quarantine group.' : 'The pilot VPN session is disconnected.'),
    diagnostic('management','client','Check that the pilot still cannot reach the management service',(state,history)=>
      connected(state) && effectivePolicy(history)==='employee' ? 'The management probe unexpectedly succeeds under EMPLOYEE-FULL.' :
        connected(state) ? 'The management probe is denied for this partner group.' : 'The pilot VPN session is disconnected.'),
    diagnostic('reference-app','reference','Repeat the comparison partner’s operations portal probe',()=>
      'The comparison session is up in PARTNER-QUARANTINE. Its new operations portal request is denied.'),
  ],
  checks:[
    check('cause','Identify an authorization mismatch after successful authentication',(_state,history)=>{
      const firstChange = history.findIndex(event=>event.controlId);
      return observed(history.slice(0,firstChange<0 ? history.length : firstChange),'profile','authorization','pilot-session','portal','reference-session');
    },'The tunnel authenticates, but ISE returns the quarantine Class value. The session displays the same restricted group.',
    'Before making changes, compare the deployed connection profile, ISE response, both VPN sessions, and the pilot portal request.'),
    check('fresh-session','Verify the approved result on a new client session',(state,history)=>{
      const authorized = history.findLastIndex(event=>event.controlId==='authorization');
      const reconnected = lastConnection(history);
      return connected(state) && state.authorization==='pilot' && effectivePolicy(history)==='pilot' && reconnected>authorized &&
        observed(history.slice(reconnected+1),'authorization','pilot-session','portal');
    },'The fresh login receives the approved Class attribute and uses PARTNER-OPS-PILOT. The operations portal returns 200 OK.',
    'Set the ISE result for this rule, reconnect the pilot test session, and repeat the RADIUS, session, and portal checks.'),
    check('scope','Verify management and comparison access stay restricted',(state,history)=>
      connected(state) && effectivePolicy(history)==='pilot' &&
      observed(history.slice(history.findLastIndex(event=>event.controlId)+1),'management','reference-session','reference-app'),
    'The pilot management probe remains denied. The comparison partner continues to use its original restricted group and cannot open the portal.',
    'After the new pilot login, test its management access and refresh the comparison session and portal observations.'),
  ],
  resources:[
    {label:'Cisco Secure Firewall Management Center remote-access authorization and RADIUS Class',url:guide},
    {label:'Cisco Secure Firewall Threat Defense VPN session verification with ISE',url:'https://www.cisco.com/c/en/us/support/docs/security/anyconnect-secure-mobility-client-v4x/221632-configure-anyconnect-vpn-to-ftd-via-ikev.html'},
  ],
});

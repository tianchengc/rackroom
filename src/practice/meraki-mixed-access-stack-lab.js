import { check, control, diagnostic, lab, link, node, option, patchCable, upIf } from './define.js';

const spareInstalled = state => state.bay === 'replacement';
const sparePowered = state => spareInstalled(state) && state.power === 'on';
const bothLeadsPatched = state => state.leadA === 'b2' && state.leadB === 'b1';
const firstStackLink = state => sparePowered(state) && state.leadA === 'b2' && state.proof !== 'first-leg-down';
const secondStackLink = state => sparePowered(state) && state.leadB === 'b1';
const memberJoined = state => state.clone === 'cloned' && (firstStackLink(state) || secondStackLink(state));
const ringHealthy = state => memberJoined(state) && firstStackLink(state) && secondStackLink(state);
const cartConnected = state => sparePowered(state) && state.cartLead === 'port7';
const serviceProbes = ['cart-probe', 'local-probe', 'uplink-probe'];
const baselineReadings = ['membership', 'spare-inventory', 'rear-trace', ...serviceProbes];
const repairControls = ['spare', 'clone', 'bay', 'leadA', 'leadB', 'cartLead', 'power'];

function hasReadings(events, ids) {
  return ids.every(id => events.some(event => event.diagnosticId === id));
}

function rearPatchRestriction(state, value) {
  if (value === 'front') return 'The MA-CBL-40G-50CM uses the dedicated rear stack socket. The front SFP+ cage is an Ethernet uplink.';
  if (!spareInstalled(state) || sparePowered(state)) {
    return 'Seat the approved replacement and leave its power disconnected while you move the rear stack leads.';
  }
}

export const merakiMixedAccessStackLab = lab({
  id: 'meraki-mixed-access-stack-repair', area: 'Installed Meraki switching', level: 'Professional', kind: 'Incident', minutes: 16,
  title: 'Replace a failed MS225 in a mixed Meraki access stack',
  summary: 'Select a compatible spare, clone the failed member in Dashboard, then install and verify its two rear stacking links without interrupting the surviving switch.',
  ticket: 'A warehouse cart lost the inventory service when member B of its two-switch stack failed. Member A still serves the label station and carries the original front SFP uplink. The failed member has been isolated and its cables labeled. Replace B and prove the cart can still get a fresh inventory reply during a simulated loss of the A Stack 1 leg.',
  constraints: [
    'Keep member A, its front SFP uplink, and the independent warehouse reference path in service. Power and replace member B only.',
    'Use the existing stack’s Clone and replace member workflow. Both candidate spares were already claimed, added to the network, checked against the stack firmware build, and powered down after staging. Management addressing uses DHCP.',
    'Use the two labeled MA-CBL-40G-50CM leads already seated on A. Keep the replacement off while patching, then use the simulator control for the single-link test.',
  ],
  nodes: [
    node('dashboard', 'MERAKI DASHBOARD', 'Existing warehouse stack and staged replacement inventory', 'dashboard'),
    node('a', 'MEMBER A · MS210-48LP', 'Surviving active member with the original front 1G SFP uplink', 'ms210-48lp'),
    node('b', 'MEMBER B BAY · MS225-48LP', 'Isolated original and powered-off replacement slot', 'ms225-48lp'),
    node('cart', 'WAREHOUSE CART', 'Cart with its original label on member B’s front copper port 7'),
    node('local', 'LABEL STATION', 'Local device on member A and its same-switch label printer'),
    node('distribution', 'DISTRIBUTION', 'Separate Ethernet path from member A to the inventory service'),
    node('reference', 'WAREHOUSE REFERENCE', 'Independent inventory client outside the mixed stack'),
  ],
  links: [
    link('dashboard', 'distribution', 'Existing path to cloud management'),
    link('a', 'distribution', 'Original member A front 1G SFP Ethernet uplink'),
    {...link('a', 'b', 'Lead A · rear Stack 1 to rear Stack 2', upIf(firstStackLink)), connected: state => state.leadA === 'b2'},
    {...link('b', 'a', 'Lead B · rear Stack 1 to rear Stack 2', upIf(secondStackLink)), connected: state => state.leadB === 'b1'},
    {...link('b', 'cart', 'Original front copper access port 7', upIf(cartConnected)), connected: state => state.cartLead === 'port7'},
    link('a', 'local', 'Existing local label-station access path'),
    link('distribution', 'reference', 'Independent reference Ethernet path'),
  ],
  controls: [
    {...control('spare', 'dashboard', 'Replacement destination', 'unselected',
      option('unselected', 'Select a staged spare'), option('ms210', 'Staged MS210-48LP'), option('ms225', 'Staged MS225-48LP')),
    blockReason: state => state.clone === 'cloned' ? 'The replacement destination has already been committed for this ticket.' : undefined},
    {...control('clone', 'dashboard', 'Clone and replace member', 'pending',
      option('pending', 'Existing stack · source is failed member B'), option('cloned', 'Clone switch')),
    blockReason: (state, value) => {
      if (value === 'pending') return 'The committed clone cannot be undone here.';
      if (state.spare === 'ms210') return 'MS210 and MS225 can share a physical stack. For this MS225 replacement, select the MS225-48LP with the matching port layout.';
      if (state.spare !== 'ms225') return 'Select a staged replacement destination before committing the clone.';
    }},
    {...control('bay', 'b', 'Member B chassis', 'isolated',
      option('isolated', 'Original MS225-48LP · isolated and off'), option('replacement', 'Fit the staged replacement MS225-48LP')),
    blockReason: (state, value) => {
      if (value === 'isolated') return 'Leave the failed chassis out of the rack after installing its replacement.';
      if (state.clone !== 'cloned') return 'Clone and replace the failed member in Dashboard before removing its isolated chassis.';
    }},
    {...patchCable('leadA', 'b', 'Lead A · dedicated stack cable from A Stack 1', 'parked', 'stack',
      option('parked', 'Parking clip A'), option('b2', 'B · rear Stack 2'), option('front', 'B · front SFP+ Ethernet uplink')),
    blockReason: rearPatchRestriction},
    {...patchCable('leadB', 'b', 'Lead B · dedicated stack cable from A Stack 2', 'parked', 'stack',
      option('parked', 'Parking clip B'), option('b1', 'B · rear Stack 1'), option('front', 'B · front SFP+ Ethernet uplink')),
    blockReason: rearPatchRestriction},
    {...patchCable('cartLead', 'b', 'Original cart copper jumper', 'parked', 'copper',
      option('parked', 'Cart parking clip'), option('port7', 'B · front copper port 7')),
    blockReason: state => !spareInstalled(state) ? 'Install the approved replacement before transferring the cart jumper.' : undefined},
    {...control('power', 'b', 'Replacement power', 'off',
      option('off', 'Replacement disconnected'), option('on', 'Connect power to replacement B')),
    blockReason: (state, value) => {
      if (state.proof === 'first-leg-down') return 'Restore the simulated rear link before changing replacement power.';
      if (value === 'on' && (!spareInstalled(state) || !bothLeadsPatched(state))) {
        return 'Fit the approved spare and reconnect both dedicated rear stack leads before powering it.';
      }
    }},
    {...control('proof', 'b', 'Simulated stack-link rehearsal', 'normal',
      option('normal', 'Both installed stack leads in service'), option('first-leg-down', 'Simulate loss of the A Stack 1 leg')),
    blockReason: (state, value) => value === 'first-leg-down' && (!ringHealthy(state) || !cartConnected(state))
      ? 'Bring the replacement and cart back into service on both rear links before the single-link rehearsal.' : undefined},
  ],
  diagnostics: [
    diagnostic('membership', 'dashboard', 'Switching > Monitor > Switch stacks · warehouse member status', state => {
      const active = 'Member A MS210-48LP is Active, with its original front SFP uplink up.';
      if (state.clone !== 'cloned') return active + ' The configured member B MS225-48LP is offline. Both rear adjacencies to B are down.';
      if (!memberJoined(state)) return active + ' The replacement MS225-48LP is configured for member B. No rear adjacency to the replacement has been observed yet.';
      const links = ringHealthy(state) ? 'Both rear stack links are up.' : 'One rear stack link is up. The stack is forwarding without its second path.';
      return active + ' The replacement MS225-48LP is online as member B. ' + links;
    }),
    diagnostic('spare-inventory', 'dashboard', 'Compare the staged spares and the failed member’s port layout', () =>
      'Both spares are claimed, assigned to this network, and matched to the stack firmware build. MS210-48LP and MS225-48LP support physical cross-model stacking. The failed MS225-48LP has four front SFP+ uplinks. The MS225-48LP spare matches that layout. The MS210-48LP spare has SFP uplinks.'),
    diagnostic('rear-trace', 'b', 'Trace both labeled rear stack leads and locate the original cart jumper', state => {
      const position = (lead, port) => state[lead] === 'parked' ? 'in its parking clip' : (state[lead] ? 'seated in B rear Stack ' + port : 'unplugged');
      return 'Lead A is a MA-CBL-40G-50CM from A rear Stack 1. Its far end is ' + position('leadA', 2) + '. Lead B is the matching cable from A rear Stack 2. Its far end is ' + position('leadB', 1) + '. The approved rear mapping is A Stack 1 to B Stack 2 and A Stack 2 to B Stack 1. The separate cart jumper is labeled B front copper port 7.';
    }),
    diagnostic('stack-ports', 'b', 'Read both rear stack links', state => {
      const first = firstStackLink(state) ? 'up' : 'down';
      const second = secondStackLink(state) ? 'up' : 'down';
      return 'A Stack 1 to B Stack 2 is ' + first + '. A Stack 2 to B Stack 1 is ' + second + '.';
    }),
    diagnostic('cart-probe', 'cart', 'Run a fresh inventory request from the cart', state => {
      if (!cartConnected(state)) return 'The cart has no access link on B front port 7. The new inventory request fails.';
      if (!memberJoined(state)) return 'The cart has an access link on B front port 7, but the request cannot reach member A’s Ethernet uplink.';
      if (!firstStackLink(state)) return 'A new inventory reply succeeds across B Stack 1 to A Stack 2 and the unchanged member A front SFP uplink. The first rear link is down.';
      return 'A new inventory reply succeeds across the mixed stack using the unchanged member A front SFP uplink.';
    }),
    diagnostic('local-probe', 'local', 'Run a fresh label-printer check on member A', () =>
      'The label station gets a new printer response within member A over its existing local access ports.'),
    diagnostic('uplink-probe', 'reference', 'Test inventory over the original SFP uplink and the independent path', () =>
      'Member A’s label station gets a new inventory reply over its original front 1G SFP uplink. The warehouse reference client also gets a new inventory reply over its separate Ethernet path.'),
  ],
  checks: [
    check('baseline', 'Isolate the failure and confirm the spare before committing', (_state, history) =>
      hasReadings(history.filter(event => event.state?.clone === 'pending'), baselineReadings),
      'Baseline readings isolate the failed member and cart, confirm the matching spare and cable map, and show that local and upstream services are healthy.',
      'Before cloning, read membership, spare inventory and the cable trace, then run the cart, label-station, and uplink/reference checks.'),
    check('replacement', 'Verify the replacement and both rear links are in service', (state, history) => {
      const lastChange = history.findLastIndex(event => event.controlId);
      return ringHealthy(state) && hasReadings(history.slice(lastChange + 1), ['membership', 'stack-ports']);
    }, 'Dashboard and rear readings show the approved replacement online with both stack links up.',
    'With the replacement powered and both rear links in service, refresh Dashboard membership and read both rear ports.'),
    check('resilience', 'Prove service during one stack-link loss and after restoration', (state, history) => {
      const lastRepair = history.findLastIndex(event => repairControls.includes(event.controlId));
      const events = history.slice(lastRepair + 1);
      const lost = events.findLastIndex(event => event.controlId === 'proof' && event.value === 'first-leg-down');
      const restored = events.findLastIndex(event => event.controlId === 'proof' && event.value === 'normal');
      return ringHealthy(state) && cartConnected(state) && lost >= 0 && restored > lost &&
        hasReadings(events.slice(0, lost), ['stack-ports', ...serviceProbes]) &&
        hasReadings(events.slice(lost + 1, restored), ['stack-ports', ...serviceProbes]) &&
        hasReadings(events.slice(restored + 1), serviceProbes);
    }, 'Fresh readings show the cart, local printer and separate inventory reference working before, during and after the single-link loss. Both rear links are restored.',
    'Read the rear ports and run all three service checks with both links up and again during the simulated loss. Restore the link and repeat the three checks.'),
  ],
  resources: [
    {label: 'Cisco Meraki switch stacking and Dashboard member replacement', url: 'https://documentation.meraki.com/Switching/MS_-_Switches/Design_and_Configure/Architecture_and_Best_Practices/Switch_Stacks'},
    {label: 'Cisco Meraki switch cloning and matching port layouts', url: 'https://documentation.meraki.com/Switching/MS_-_Switches/Operate_and_Maintain/How-Tos/Switch_Cloning'},
    {label: 'Cisco Meraki MS210 hardware and cross-model stacking', url: 'https://documentation.meraki.com/Switching/MS_-_Switches/Install_and_Get_Started/Installation_Guides/MS210_Series_Installation_Guide'},
    {label: 'Cisco Meraki MS225 hardware and rear stack ports', url: 'https://documentation.meraki.com/Switching/MS_-_Switches/Product_Information/Overviews_and_Datasheets/MS225_Datasheet'},
    {label: 'Cisco Meraki cable compatibility and MA-CBL-40G-50CM', url: 'https://documentation.meraki.com/Switching/MS_-_Switches/Product_Information/Overviews_and_Datasheets/Accessories'},
  ],
});

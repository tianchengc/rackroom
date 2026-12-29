import { check, control, diagnostic, lab, link, node, option, upIf } from './define.js';

const imcGuide = 'https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/c/sw/gui/config/guide/4_2/b_cisco_ucs_c-series_gui_configuration_guide_42/b_Cisco_UCS_C-series_GUI_Configuration_Guide_41_chapter_0111.html';
const mounted = state => state.media === 'mounted';
const kvmOpen = state => state.kvm === 'open';
const bootOverride = state => state.boot === 'selected';
const inDiagnostics = state => state.boot === 'diagnostics';
const inService = state => state.boot === 'installed';

function recorded(history, ids, condition = () => true) {
  return ids.every(id => history.some(event => event.diagnosticId === id && condition(event.state)));
}

function bootBlock(state, target) {
  if (!kvmOpen(state)) return 'Launch vKVM from Cisco IMC first.';
  if (target === 'paused') return 'Use Reset lab to return to the starting console capture.';
  if (target === 'selected' && (state.boot !== 'paused' || !mounted(state))) {
    return 'Choose the one-time device from the starting console after mapping the approved vDVD.';
  }
  if (target === 'diagnostics' && (!bootOverride(state) || !mounted(state))) {
    return 'Keep the approved image mapped and choose vKVM-Mapped vDVD for the next boot before resetting.';
  }
  if (target === 'installed' && (!inDiagnostics(state) || mounted(state))) {
    return 'Capture the diagnostic result and unmap the vDVD before resetting to the saved local boot device.';
  }
}

export const ucsCimcVirtualMediaLab = lab({
  id: 'ucs-cimc-virtual-media-recovery',
  area: 'Installed UCS rack operations',
  title: 'Boot a UCS diagnostic image once through Cisco IMC',
  summary: 'Separate out-of-band access from an offline workload, use a temporary virtual DVD, and return the server to its installed system.',
  level: 'Professional',
  kind: 'Change',
  minutes: 13,
  ticket: 'The inventory service is offline while its standalone UCS C220 M6 waits at the UEFI boot menu after a storage maintenance window. Connect remotely, collect the approved read-only boot-volume diagnostic, and return the host to service over its existing network.',
  constraints: [
    'Cisco IMC 4.2 uses the dedicated management port. The host Ethernet link uses a separate production-facing port. Compare both paths before resetting the server.',
    'Use the approved staged diagnostic image on the operations station. The simulated maintenance window authorizes vKVM virtual media and host resets on this lab server. Keep the permanent UEFI boot order on the installed system disk.',
    'Capture the temporary boot selection and the diagnostic result. Unmap the image, verify the consumed override, and prove that the next reset starts the existing local system and its inventory service.',
  ],
  nodes: [
    node('ops', 'OPERATIONS STATION', 'Authorized maintenance session and approved read-only diagnostic image'),
    node('imc', 'CISCO IMC', 'Dedicated management port, vKVM, virtual DVD, and host controls', 'cimc'),
    node('host', 'UCS C220 M6 HOST', 'Standalone host with existing local boot volume and a separate data uplink', 'ucsc-c220-m6s'),
    node('leaf', 'RACK DATA SWITCH', 'Already provisioned Ethernet path to the inventory service', 'nexus9300'),
    node('probe', 'WORKLOAD CHECK', 'Fresh HTTPS test over the host network'),
  ],
  links: [
    link('ops', 'imc', 'Dedicated out-of-band management remains reachable'),
    link('imc', 'host', 'Virtual keyboard, video, and mouse', upIf(kvmOpen)),
    { ...link('imc', 'host', 'Approved read-only ISO exposed as a virtual DVD'), connected: mounted },
    link('host', 'leaf', 'Existing host Ethernet · physical link up'),
    link('leaf', 'probe', 'Inventory HTTPS service over the workload network', upIf(inService)),
  ],
  controls: [
    { ...control('kvm', 'imc', 'Cisco IMC › Launch vKVM', 'closed',
      option('closed', 'Close the session'), option('open', 'Launch vKVM')),
    blockReason: (state, target) => target === 'closed' && mounted(state)
      ? 'Unmap the virtual DVD before closing this maintenance session.' : undefined },
    { ...control('media', 'imc', 'Virtual Media › vKVM-Mapped vDVD', 'unmapped',
      option('unmapped', 'Unmap the virtual DVD'), option('mounted', 'Map approved read-only diagnostic ISO')),
    blockReason: (state, target) => {
      if (!kvmOpen(state)) return 'Launch vKVM before changing virtual media.';
      if (target === 'mounted' && inService(state)) return 'The host is back in service. Reset the lab to rehearse again.';
    } },
    { ...control('boot', 'imc', 'Boot Device and Power menus', 'paused',
      option('paused', 'Starting console at the UEFI boot menu'),
      option('selected', 'Boot Device › vKVM-Mapped vDVD for the next boot'),
      option('diagnostics', 'Power › Reset System with the one-time selection'),
      option('installed', 'Power › Reset System to the saved boot order')),
    blockReason: bootBlock },
  ],
  diagnostics: [
    diagnostic('ops-path', 'ops', 'Verify the dedicated Cisco IMC network path', () =>
      'Cisco IMC responds over its dedicated management RJ-45 port. The management session remains available while the host is at firmware or runs the diagnostic.'),
    diagnostic('image', 'ops', 'Read the maintenance record for the approved image', () =>
      'The staged UEFI diagnostic ISO matches the approved read-only image on the operations station. The maintenance record lists the existing system disk as the normal boot target.'),
    diagnostic('console-view', 'imc', 'Read the current vKVM screen', state => {
      if (!kvmOpen(state)) return 'Launch vKVM to see the host console.';
      if (inService(state)) return 'The installed operating system started from the existing local volume. The inventory service is ready.';
      if (inDiagnostics(state)) return 'The approved read-only diagnostic environment started from vKVM-Mapped vDVD.';
      return 'POST completed. The host remains at the UEFI boot menu. The existing local boot entry is available and the inventory operating system has yet to start.';
    }),
    diagnostic('boot-policy', 'imc', 'Compare the saved boot order and one-time boot selection', state =>
      'Saved UEFI boot order starts with the existing local system disk. Next boot override: ' +
      (bootOverride(state) ? 'vKVM-Mapped vDVD for one boot.' : 'No Override.')),
    diagnostic('media-status', 'imc', 'Inspect the current virtual DVD mapping', state =>
      mounted(state) ? 'vKVM-Mapped vDVD contains the approved diagnostic ISO.' : 'The virtual DVD mapping is empty.'),
    diagnostic('disk-report', 'host', 'Capture the read-only diagnostic volume inventory', state =>
      inDiagnostics(state) && mounted(state) ? 'The expected local system volume is present and readable. The diagnostic completed its read-only inventory. The return-to-service plan can proceed from the existing disk.'
        : 'Boot the approved diagnostic through the temporary vDVD selection before collecting its report.'),
    diagnostic('https', 'probe', 'Request a fresh inventory response over the host network', state =>
      inService(state) ? 'The inventory service returns HTTP 200 with the expected content from the installed system.' :
        'The data switch sees the existing host Ethernet link. The inventory service has yet to start and HTTPS times out.'),
  ],
  checks: [
    check('baseline', 'Separate management reachability, console state, and the failed workload probe', (_state, history) =>
      recorded(history, ['ops-path', 'image', 'boot-policy', 'https'], state => state.boot === 'paused') &&
      recorded(history, ['console-view'], state => state.boot === 'paused' && kvmOpen(state)),
    'Cisco IMC is reachable and vKVM shows the UEFI boot menu. The workload probe times out even though its physical link is present.',
    'Launch vKVM and collect the starting console, saved boot order, approved image, management path, and failed workload probe before selecting the one-time boot.'),
    check('diagnostic', 'Verify a single vDVD boot and capture its read-only result', (_state, history) =>
      recorded(history, ['boot-policy', 'media-status'], state => bootOverride(state) && mounted(state)) &&
      recorded(history, ['console-view', 'disk-report'], state => inDiagnostics(state) && mounted(state) && kvmOpen(state)),
    'The one-time override selected the approved virtual DVD. Its read-only inventory found the expected local system volume.',
    'Map the approved image, select the one-time vDVD, and inspect the mapping and selection before resetting. Then capture the running diagnostic and its volume report.'),
    check('returned', 'Verify clean media state and a fresh boot of the existing service', (state, history) => {
      const cleanup = state => inDiagnostics(state) && !mounted(state);
      const fresh = history.slice(history.findLastIndex(event => event.controlId) + 1);
      return inService(state) && !mounted(state) && recorded(history, ['boot-policy', 'media-status'], cleanup) &&
        recorded(fresh, ['boot-policy', 'media-status', 'console-view', 'ops-path', 'https'], kvmOpen);
    }, 'The vDVD was unmapped and the override was consumed before the second reset. The existing local system started and a fresh workload request succeeded while Cisco IMC remained reachable.',
    'Unmap the DVD and inspect media and boot policy before resetting normally. Then recheck the local system console, boot policy, empty mapping, management path, and inventory service.'),
  ],
  resources: [
    { label: 'Cisco IMC 4.2 M6 virtual KVM, virtual media, and one-time boot menus', url: imcGuide },
    { label: 'Cisco UCS C220 M6 ports and hardware overview', url: 'https://www.cisco.com/c/en/us/td/docs/unified_computing/ucs/c/hw/c220m6/install/c220m6/m_overview.html' },
  ],
});

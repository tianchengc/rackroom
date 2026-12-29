import { check, control, diagnostic, lab, link, node, option, upIf } from './define.js';

const controllerRelease = '17.15.3';
const baseImage = '17.15.3.28';
const pilotImage = '17.15.3.203';
const coverageSoftware = '15.3(3)JPT2';
const pack = 'pilot-17.15.3.apsp.bin';
const bootflashPack = 'bootflash:' + pack;
const siteTags = { pilot: 'dock-pilot', office: 'office-production' };
const readyToActivate = 'The scoped AP predownload and eligibility evidence are ready for activation.';
const readyToCommit = 'The reboot coverage, rejoin, and protected-site checks are ready. Use install commit to persist the pilot mapping.';
const filterCommand = 'ap image site-filter file ' + pack;
const mutations = {
  add: 'install add file ' + bootflashPack,
  download: 'ap image predownload',
  activate: 'install activate file ' + bootflashPack,
  commit: 'install commit',
};
const show = {
  'show version': 'version',
  'show ap tag summary': 'tags',
  'show ap image file summary': 'files',
  'show ap image site summary': 'sites',
  'show ap image': 'images',
  'show ap image summary': 'images',
  'show ap summary': 'ap-summary',
  'show ap upgrade': 'upgrade',
  'show ap upgrade summary': 'upgrade',
  'show install summary': 'install',
};

const active = state => state.packageState === 'active' || state.packageState === 'committed';
const restarting = state => active(state) && state.rejoinReplay === 'hold';
const runningPilotImage = state => active(state) && !restarting(state);
const predownloaded = state => state.downloadReplay === 'ready';

function lastChange(history) {
  return history.findLastIndex(event => event.controlId);
}

function observed(history, id, predicate = () => true, after = -1) {
  return history.findIndex((event, index) => index > after && event.diagnosticId === id && predicate(event.state));
}

function stagingObserved(history) {
  return observed(history, 'tags', snapshot => !active(snapshot)) >= 0 &&
    observed(history, 'files', snapshot => snapshot.packageState !== 'base' && !active(snapshot)) >= 0 &&
    observed(history, 'sites', snapshot => snapshot.siteFilter === 'pilot' && !active(snapshot)) >= 0 &&
    observed(history, 'images', snapshot => snapshot.packageState === 'downloading' && predownloaded(snapshot)) >= 0;
}

function coverageObserved(history) {
  return history.some((event, index) => {
    if (event.diagnosticId !== 'client-https' || !restarting(event.state)) return false;
    const interval = history.slice(0, index);
    const report = observed(interval, 'upgrade', restarting, lastChange(interval));
    return report >= 0 && observed(interval, 'client-join', restarting, report) >= 0;
  });
}

function freshServiceEvidence(history) {
  const start = lastChange(history);
  const joined = observed(history, 'ap-summary', runningPilotImage, start);
  const image = observed(history, 'images', runningPilotImage, start);
  const client = observed(history, 'client-join', runningPilotImage, Math.max(joined, image));
  return joined >= 0 && image >= 0 && client >= 0 &&
    observed(history, 'client-https', runningPilotImage, client) >= 0 &&
    observed(history, 'office-https', () => true, start) >= 0;
}

function openController(hostname, api) {
  function apply(id, value, success) {
    const result = api.apply(id, value);
    return result.changed ? success : result.text;
  }

  return {
    prompt: () => hostname + '#',
    interpret(input) {
      const command = input.trim().toLowerCase().replace(/\s+/g, ' ').replace(/^sh /, 'show ')
        .replace(/\b(bootflash|flash):\//g, '$1:');
      if (command === '?' || command === 'help') {
        return [...Object.keys(show), mutations.add, filterCommand + ' add <site-tag>',
          filterCommand + ' remove <site-tag>', mutations.download, mutations.activate, mutations.commit].join('\n');
      }
      if (Object.hasOwn(show, command)) return api.inspect(show[command]);
      if (command === 'dir bootflash:' || command === 'dir flash:') return 'Approved change file in bootflash:  ' + pack;
      if (command.startsWith('install add file ')) {
        if (command !== mutations.add && command !== 'install add file flash:' + pack) {
          return '% Select the approved local APSP for the 17.15.3 base release and C9800-40 platform.';
        }
        return apply('packageState', 'added', 'SUCCESS: APSP prepared on the controller. Read the AP Image Prepare List for model eligibility.');
      }
      if (command.startsWith(filterCommand + ' ')) {
        const [verb, tag] = command.slice(filterCommand.length + 1).split(' ');
        const site = Object.keys(siteTags).find(key => siteTags[key] === tag);
        if (!site || !['add', 'remove'].includes(verb) || command !== filterCommand + ' ' + verb + ' ' + tag) {
          return '% Use add or remove with an existing AP site tag. Read show ap tag summary.';
        }
        const current = api.state().siteFilter;
        const included = new Set(current === 'both' ? Object.keys(siteTags) : current === 'none' ? [] : [current]);
        if (verb === 'add') included.add(site);
        else included.delete(site);
        const scope = included.size === 2 ? 'both' : [...included][0] ?? 'none';
        return apply('siteFilter', scope, 'Site filter edited. Verify the prepared site list before predownload.');
      }
      if (command === mutations.download) {
        return apply('packageState', 'downloading', 'Filtered predownload started. Use Change on the controller to advance the replay to download completion, then read the AP images.');
      }
      if (command === mutations.activate || command === 'install activate file flash:' + pack) {
        const evidence = api.inspect('activation-readiness');
        if (evidence !== readyToActivate) return evidence;
        return apply('packageState', 'active',
          'Pilot rolling upgrade started. AP-DOCK is restarting. Observe show ap upgrade summary and run the scanner reconnect and new HTTPS request before advancing the rejoin replay.');
      }
      if (command === mutations.commit) {
        const evidence = api.inspect('commit-readiness');
        if (evidence !== readyToCommit) return evidence;
        return apply('packageState', 'committed', 'SUCCESS: Committed the APSP and persisted the dock-pilot site mapping. Run fresh post-commit readings and both client transactions.');
      }
      return '% Command outside this APSP ticket. Type ? for the supported IOS XE commands.';
    },
  };
}

function packageRestriction(state, target) {
  switch (target) {
    case 'added':
      return state.packageState === 'base' ? '' : 'The approved APSP has already been prepared.';
    case 'downloading':
      if (state.packageState !== 'added') return 'Add the approved APSP before starting its predownload.';
      return state.siteFilter === 'pilot' ? '' : 'The change requires only dock-pilot in the site filter before sending the package to APs.';
    case 'active':
      return state.packageState === 'downloading' && predownloaded(state) && state.siteFilter === 'pilot'
        ? '' : 'Complete the filtered predownload before activating this pilot.';
    case 'committed':
      return state.packageState === 'active' && runningPilotImage(state) ? '' : 'Wait for the pilot AP to rejoin before committing.';
    default:
      return 'Reset the replay to start another maintenance window.';
  }
}

export const catalyst9800ApServicePackLab = lab({
  id: 'catalyst9800-ap-service-pack', area: 'Catalyst 9800 wireless operations', level: 'Professional', kind: 'Change', minutes: 16,
  title: 'Stage and verify a pilot AP service pack on a Catalyst 9800',
  summary: 'Scope an AP patch to one site tag, prove backup RF coverage during reload, and verify the running images before closing the change.',
  ticket: 'Client associations at the loading dock are intermittently failing. Pilot the approved AP service pack on AP-DOCK and hold the same-model office AP on its current build. The dock scanner must complete a fresh inventory request through the overlapping AP while the pilot reboots, then through AP-DOCK after it rejoins.',
  constraints: [
    'CAMPUS-WLC runs IOS XE ' + controllerRelease + ' in install mode. The lab’s approved file is ' + bootflashPack + '. This APSP updates compatible AP images and leaves the controller running its current base release.',
    'Use the dock-pilot site tag only. Verify the file’s AP image types against the joined inventory. AP-COVER is in that tag and provides overlapping STAFF coverage on 5 GHz. AP-OFFICE is another CW9166I outside the pilot tag.',
    'Use the controller console to add, filter, predownload, activate, and commit the package. Use Change on the controller to advance the replay after download and after the restart evidence is collected. Read the final images and run new application requests after commit.',
  ],
  nodes: [
    node('controller', 'CAMPUS-WLC', 'Catalyst 9800-40 · IOS XE 17.15.3 install mode', 'c9800-40-k9'),
    node('pilot', 'AP-DOCK', 'Catalyst CW9166I · dock-pilot', 'cw9166i'),
    node('cover', 'AP-COVER', 'Cisco IW3702 · dock-pilot · overlapping STAFF 5 GHz', 'support-wireless-industrial-wireless-3700-series'),
    node('office', 'AP-OFFICE', 'Catalyst CW9166I · office-production · protected comparison', 'cw9166i'),
    node('scanner', 'DOCK SCANNER', 'Managed 5 GHz client · STAFF WLAN · new HTTPS requests'),
    node('server', 'INVENTORY SERVICE', 'Internal HTTPS service reached on the centrally switched staff VLAN'),
  ],
  links: [
    link('pilot', 'controller', 'CAPWAP and centrally switched staff traffic', upIf(state => !restarting(state))),
    link('cover', 'controller', 'Separate CAPWAP session for adjacent RF coverage'),
    link('office', 'controller', 'Independent office client and CAPWAP session'),
    link('scanner', 'pilot', 'STAFF 5 GHz · preferred dock AP', upIf(state => !restarting(state))),
    link('scanner', 'cover', 'STAFF 5 GHz · overlapping access during pilot reboot', upIf(restarting)),
    link('controller', 'server', 'Centrally switched staff VLAN and routed service path'),
  ],
  consoles: { controller: { label: 'Catalyst 9800 IOS XE', hint: 'show ap tag summary', openSession: openController } },
  controls: [
    { ...control('packageState', 'controller', 'AP service package', 'base',
      option('base', 'Base release'), option('added', 'Prepared on controller'), option('downloading', 'AP image in filtered predownload'),
      option('active', 'Activated on pilot'), option('committed', 'Pilot mapping committed')), consoleOnly: true, blockReason: packageRestriction },
    { ...control('siteFilter', 'controller', 'Package site filter', 'none',
      option('none', 'No filter'), option('pilot', siteTags.pilot), option('office', siteTags.office), option('both', 'Both sites')),
      consoleOnly: true, blockReason: state => state.packageState === 'added' ? '' : 'Edit the filter after adding the package and before starting predownload.' },
    { ...control('downloadReplay', 'controller', 'Predownload replay', 'wait',
      option('wait', 'Before download completes'), option('ready', 'Advance to completed AP predownload')),
      blockReason: (state, target) => state.packageState === 'downloading' && target === 'ready'
        ? '' : 'Start the scoped predownload from the console, then advance it to completion.' },
    { ...control('rejoinReplay', 'controller', 'AP activation replay', 'hold',
      option('hold', 'Pause at AP-DOCK restart'), option('joined', 'Advance through CAPWAP rejoin')),
      blockReason: state => state.packageState === 'active' ? '' : 'The rejoin replay is available during the uncommitted pilot activation.' },
  ],
  diagnostics: [
    diagnostic('version', 'controller', 'Read the base release and installation mode', () =>
      'Cisco IOS XE Software, Version ' + controllerRelease + '\nModel: C9800-40-K9\nMode: INSTALL'),
    diagnostic('tags', 'controller', 'Compare AP models and site tags', () =>
      'AP Name       Model      Site Tag\nAP-DOCK       CW9166I    dock-pilot\nAP-COVER      IW3702     dock-pilot\nAP-OFFICE     CW9166I    office-production'),
    diagnostic('files', 'controller', 'Inspect the AP image package and eligible models', state => {
      const current = active(state) ? 'Active for dock-pilot' : 'AP Image Prepare List';
      return 'Base AP images: ap1g6a ' + baseImage + ' (CW9166I); c3700 ' + baseImage + ' (IW3702).\n' +
        (state.packageState === 'base' ? 'No service pack prepared.' :
          current + ' · ' + pack + '\nRelevant payload: ap1g6a ' + pilotImage + ' includes CW9166I. This APSP has no c3700 image for IW3702.');
    }),
    diagnostic('sites', 'controller', 'Read prepared, active, and committed sites', state => {
      const tags = state.siteFilter === 'both' ? Object.values(siteTags) : state.siteFilter === 'none' ? [] : [siteTags[state.siteFilter]];
      return 'Site Tag          Prepared   Activated   Committed\n' + (tags.length
        ? tags.map(tag => tag.padEnd(18) + 'Yes        ' + (active(state) ? 'Yes         ' : 'No          ') +
          (state.packageState === 'committed' ? 'Yes' : 'No')).join('\n') : 'No site filter set.');
    }),
    diagnostic('images', 'controller', 'Read running and staged AP images', state => {
      const dock = restarting(state) ? 'AP-DOCK absent while it restarts' :
        'AP-DOCK       ' + (runningPilotImage(state) ? pilotImage + '       ' + baseImage : baseImage + '        ' + (predownloaded(state) ? pilotImage : '—')) +
        (state.packageState === 'downloading' ? (predownloaded(state) ? '       Complete' : '       Predownloading') : '');
      return 'AP Name       Primary          Backup          Predownload\n' + dock + '\nAP-COVER      ' +
        baseImage + '        —               No c3700 payload\nAP-OFFICE     ' + baseImage + '        —               Outside site filter';
    }),
    diagnostic('ap-summary', 'controller', 'Verify CAPWAP registration after the restart', state =>
      'AP Name       Model      State\nAP-DOCK       CW9166I    ' + (restarting(state) ? 'Absent · restarting' : 'Registered') +
      '\nAP-COVER      IW3702     Registered\nAP-OFFICE     CW9166I    Registered'),
    diagnostic('upgrade', 'controller', 'Read rolling AP upgrade progress', state =>
      restarting(state) ? 'Rolling AP upgrade in progress. AP-DOCK is restarting. AP-COVER and AP-OFFICE remain registered.' :
        active(state) ? 'Rolling AP upgrade complete. AP-DOCK rejoined. 1 of 1 eligible APs in dock-pilot upgraded.' :
          'No AP activation in progress. Controller runtime: ' + controllerRelease + '.'),
    diagnostic('install', 'controller', 'Read APSP installation state', state =>
      'IMG C ' + controllerRelease + (state.packageState === 'base' ? '' :
        '\nAPSP ' + (state.packageState === 'committed' ? 'C' : active(state) ? 'U' : 'I') + ' ' + pack) +
      '\nI = Inactive, U = Activated and uncommitted, C = Committed.'),
    diagnostic('activation-readiness', 'controller', 'Review the pilot scope and inactive AP image before activation', (state, history) => {
      const restriction = packageRestriction(state, 'active');
      if (restriction) return restriction;
      return stagingObserved(history) ? readyToActivate :
        'Read the AP tags, package eligibility, prepared site, and downloaded images before activation.';
    }),
    diagnostic('commit-readiness', 'controller', 'Check the maintenance evidence before commit', (state, history) => {
      if (state.packageState === 'committed') return 'The pilot site mapping is already committed.';
      if (!runningPilotImage(state)) return 'Wait for AP-DOCK to rejoin, then read the AP registration and running images.';
      if (!coverageObserved(history)) return 'Replay the AP-DOCK restart. Read the rolling upgrade status, reconnect the dock scanner, and open a new inventory session while AP-COVER serves it.';
      if (!freshServiceEvidence(history)) return 'Read both the AP registrations and images, reconnect the scanner, and test fresh inventory requests from the dock and office before commit.';
      return readyToCommit;
    }),
    diagnostic('client-join', 'scanner', 'Reconnect the dock scanner to STAFF', state =>
      'STAFF · 5 GHz · ' + (restarting(state) ? 'AP-COVER' : 'AP-DOCK') + ' · new association and valid staff lease 192.0.2.42.'),
    diagnostic('client-https', 'scanner', 'Open a fresh dock inventory session', (state, history) => {
      if (observed(history, 'client-join', () => true, lastChange(history)) < 0) return 'Reconnect the scanner in this replay phase before running the inventory request.';
      return 'Inventory HTTPS returned HTTP 200 over STAFF through ' + (restarting(state) ? 'AP-COVER during the pilot restart.' : 'AP-DOCK.');
    }),
    diagnostic('cover-software', 'cover', 'Read the coverage AP’s running software', () =>
      'IW3702 · c3700 · IOS AP software ' + coverageSoftware + ' · CAPWAP image version ' + baseImage + ' · no update in the pilot APSP.'),
    diagnostic('office-https', 'office', 'Open a fresh office inventory session', () =>
      'The office test client opens a new HTTPS connection over STAFF through AP-OFFICE. Inventory returned HTTP 200. Running AP image: ' + baseImage + '.'),
  ],
  checks: [
    check('staged', 'Verify model eligibility and predownload before activation', (state, history) =>
      state.siteFilter === 'pilot' && stagingObserved(history),
    'The site and package evidence shows a completed pilot download while the AP was still running its base image.',
    'Before activation, read the AP tags, package eligibility, site filter, and images after predownload completes.'),
    check('coverage', 'Verify the scanner uses overlapping RF during the pilot restart', (_state, history) => coverageObserved(history),
      'A fresh dock scanner connection and HTTPS request succeeded through AP-COVER while AP-DOCK was restarting.',
      'During the restart interval, read the rolling upgrade, reconnect the scanner, and run the inventory transaction before advancing.'),
    check('commit', 'Verify the pilot-only package commit', (state, history) =>
      state.packageState === 'committed' && state.siteFilter === 'pilot' &&
      observed(history, 'install', active, lastChange(history)) >= 0 &&
      observed(history, 'sites', active, lastChange(history)) >= 0 &&
      observed(history, 'version', active, lastChange(history)) >= 0,
    'The controller persisted the APSP for dock-pilot and retained the same controller base release.',
    'After checking rejoin and client transactions, use install commit. Reread the package, committed sites, and controller base release.'),
    check('final', 'Verify running images and new transactions after the commit', (state, history) =>
      state.packageState === 'committed' && freshServiceEvidence(history) &&
      observed(history, 'cover-software', active, lastChange(history)) >= 0,
    'The pilot runs the new image, the other APs retain their original images, and both clients reach inventory.',
    'Read CAPWAP registrations, the active images, and the coverage AP software, then reconnect the scanner and test inventory from both sites.'),
  ],
  resources: [
    { label: 'Cisco Catalyst 9800 IOS XE 17.15 software maintenance and per-site APSP', url: 'https://www.cisco.com/c/en/us/td/docs/wireless/controller/9800/17-15/config-guide/b_wl_17_15_cg/m_smu_ewlc.html' },
    { label: 'Cisco wireless software compatibility matrix', url: 'https://www.cisco.com/c/en/us/td/docs/wireless/compatibility/matrix/compatibility-matrix.html' },
    { label: 'Cisco Catalyst 9800 software command reference', url: 'https://www.cisco.com/c/en/us/td/docs/wireless/controller/9800/command-reference/b_wireless_cr/show-commands.html' },
  ],
});

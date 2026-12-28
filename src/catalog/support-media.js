const supportBase = 'https://www.cisco.com/c/en/us/support/';
const productsBase = 'https://www.cisco.com/c/en/us/products/';
const sale = 'End of Sale';
const support = 'End of Support';

const series = (category, slug) => `${supportBase}${category}/${slug}/series.html`;
const video = slug => series('video', slug);
const conferencing = slug => series('conferencing', slug);
const contactCenter = slug => series('contact-center', slug);
const customerCollaboration = slug => series('customer-collaboration', slug);

function existing(name, url, existingId, status = '') {
  return { name, url, existingId, status };
}

function guide(name, url, id, layout, purpose, path, interfaces, status = '') {
  return { name, url, id, layout, purpose, path, interfaces, status };
}

export const videoSupport = {
  id: 'video',
  label: 'Video',
  source: `${supportBase}video/category.html`,
  rows: [
    existing('cBR Series Converged Broadband Routers', video('cbr-series-converged-broadband-routers'), 'cbr8', sale),
    guide('GS7000 Nodes and Optical Hub', video('gs7000-node'), 'support-video-gs7000-node', 'optical',
      'Trace the handoff between fiber and the coaxial distribution plant. GS7000 nodes can use analog optical modules or a compatible Remote PHY device, depending on the installed model.',
      ['Headend or optical hub', 'Fiber span', 'GS7000 node', 'Coax distribution', 'Subscriber modem'], [
        ['Optical side', 'Analog optical path or digital Ethernet fiber', 'Identify the installed optical or Remote PHY module before measuring or replacing a fiber link.'],
        ['Coaxial side', 'Forward and return RF', 'Trace the actual coax segment and check the frequency split and signal levels at the correct port.'],
      ], sale),
    guide('Prisma II Products', video('prisma-ii'), 'support-video-prisma-ii', 'optical',
      'Identify the Prisma II modules in a cable headend or hub. A transmitter sends a broadband RF signal over fiber, and a receiver recovers RF from an incoming optical signal.',
      ['Headend RF source', 'Prisma II optical transmitter', 'Fiber span', 'Field node'], [
        ['Headend interfaces', 'Model-specific RF input or output', 'Locate the forward or return receiver or transmitter by its module label and match it to the channel plan.'],
        ['Optical interfaces', 'Transmit or receive fiber', 'Confirm the module direction, wavelength, and optical levels before reconnecting a span.'],
      ], sale),
    guide('Remote PHY Shelves', video('remote-phy-devices'), 'support-video-remote-phy-devices', 'chassis',
      'Place the physical-layer function of cable access in a remote shelf. The broadband core handles DOCSIS control, and the shelf converts between packet transport and the RF plant.',
      ['Cable broadband core', 'Ethernet transport', 'Remote PHY shelf', 'Coax plant', 'Cable modem'], [
        ['Core-facing transport', 'Ethernet over fiber', 'Check reachability to the core and verify the Remote PHY device has a synchronized clock.'],
        ['Plant-facing connections', 'Coaxial RF', 'Match the module and port to the configured downstream and upstream RF paths.'],
      ], sale),
    guide('RF Gateway Series', video('rf-gateway-series'), 'support-video-rf-gateway-series', 'chassis',
      'Follow a digital video service from an IP transport stream into a cable channel. RF Gateway platforms convert incoming MPEG transport streams into downstream QAM signals.',
      ['Video source', 'IP transport network', 'RF Gateway', 'RF combiner', 'Coax distribution'], [
        ['Video ingress', 'IP carriage of MPEG transport streams', 'Check that the selected stream reaches the gateway and is mapped to the intended output.'],
        ['Channel output', 'QAM over coax', 'Match the downstream frequency, modulation, and RF level to the cable channel plan.'],
      ], support),
    guide('Smart PHY', video('smart-phy'), 'support-video-smart-phy', 'service',
      'Provision and monitor Remote PHY devices from a management service. Use inventory and pairing information to check which broadband core is assigned to a field device.',
      ['Operations engineer', 'Smart PHY', 'Broadband core and RPD inventory', 'Remote PHY device'], [
        ['Operations access', 'Web interface and APIs', 'Look up provisioning status and the Remote PHY device’s assignment.'],
        ['Provisioning and monitoring', 'Management IP network', 'Trace the management path to a field device separately from the DOCSIS subscriber data path.'],
      ]),
  ],
};

export const conferencingSupport = {
  id: 'conferencing',
  label: 'Conferencing',
  source: `${supportBase}conferencing/category.html`,
  rows: [
    guide('Webex Control Hub', conferencing('webex-control-hub'), 'support-conferencing-webex-control-hub', 'service',
      'Manage a Webex organization from a browser. Use Control Hub to review users, devices, service settings, and meeting or calling diagnostics.',
      ['Organization administrator', 'Webex Control Hub', 'Webex service settings', 'Users and enrolled devices'], [
        ['Administrator access', 'HTTPS', 'Confirm the organization and assigned role before changing a setting or checking a user.'],
        ['Service administration', 'Webex cloud services', 'Use device inventory or service diagnostics to find the affected endpoint or meeting.'],
      ]),
    existing('Webex Edge', conferencing('webex-edge'), 'series-conferencing-webex-edge'),
    existing('Webex Legislate', `${productsBase}conferencing/webex-legislate/index.html`, 'series-conferencing-webex-legislate'),
    existing('Webex Meetings', conferencing('webex-meeting-center'), 'series-conferencing-webex-meetings'),
    existing('Webex Webcasting', `${productsBase}conferencing/webex-webcasting/index.html`, 'series-conferencing-webex-webcasting'),
    guide('Cisco Meeting Management', conferencing('meeting-management'), 'support-conferencing-meeting-management', 'service',
      'Monitor and operate live conferences hosted by Cisco Meeting Server. A conference operator can inspect meeting status and manage participants from the interface.',
      ['Conference operator', 'Cisco Meeting Management', 'Cisco Meeting Server', 'Meeting participants'], [
        ['Operator access', 'HTTPS', 'Use the browser to locate a conference and check its live participant list.'],
        ['Server integration', 'Cisco Meeting Server management interface', 'Verify connectivity and permissions to each configured Meeting Server before diagnosing missing meetings.'],
      ]),
    existing('Cisco Meeting Server', conferencing('meeting-server'), 'series-conferencing-meeting-server'),
    guide('TelePresence Management Suite (TMS)', conferencing('telepresence-management-suite-tms'), 'support-conferencing-telepresence-management-suite-tms', 'service',
      'Schedule videoconferences and manage registered video systems in an installed Cisco TelePresence deployment.',
      ['Meeting organizer', 'TelePresence Management Suite', 'Video bridge and room endpoints'], [
        ['Room scheduling', 'Web booking and calendar integration', 'Review reservations and available room or bridge resources for the requested time.'],
        ['Managed systems', 'IP management interfaces', 'Check that each supported endpoint or conference system is reachable and correctly inventoried.'],
      ], sale),
    guide('TelePresence Management Suite Extensions', conferencing('telepresence-management-suite-extensions'), 'support-conferencing-telepresence-management-suite-extensions', 'service',
      'Connect TMS with surrounding services. The Exchange extension synchronizes room bookings, and the provisioning extension helps onboard users and allocate collaboration meeting rooms.',
      ['Exchange calendar or user directory', 'TMS extension', 'TelePresence Management Suite', 'Video rooms and users'], [
        ['TMSXE integration', 'Microsoft Exchange', 'Verify that the Exchange room mailbox maps to the expected TMS system and that bookings synchronize.'],
        ['TMSPE integration', 'Directory and provisioning services', 'Verify user import and template assignment when a meeting room is missing.'],
      ], sale),
    guide('AI PODs for Collaboration', conferencing('ai-pods-collaboration'), 'support-conferencing-ai-pods-collaboration', 'server',
      'Run collaboration AI features such as transcription on an on-premises appliance. A supported collaboration system sends the processing request through the integration.',
      ['Supported collaboration system', 'Integration SDK', 'On-premises AI POD', 'Transcription result'], [
        ['Application integration', 'SDK and network service', 'Trace audio and transcription requests from the supported integration to a reachable POD.'],
        ['Appliance management', 'Web administration', 'Check POD network settings and service health when the collaboration client stops receiving results.'],
      ]),
  ],
};

export const contactCenterSupport = {
  id: 'contact-center',
  label: 'Contact Center',
  source: `${supportBase}contact-center/category.html`,
  rows: [
    existing('Packaged Contact Center Enterprise', customerCollaboration('packaged-contact-center-enterprise'), 'series-contact-center-packaged-contact-center-enterprise'),
    existing('Unified Contact Center Enterprise', customerCollaboration('unified-contact-center-enterprise'), 'series-contact-center-unified-contact-center-enterprise'),
    existing('Unified Contact Center Express', customerCollaboration('unified-contact-center-express'), 'series-contact-center-unified-contact-center-express'),
    existing('Webex Contact Center', customerCollaboration('webex-contact-center'), 'series-contact-center-webex-contact-center'),
    guide('Webex Contact Center Enterprise', contactCenter('webex-contact-center-enterprise'), 'support-contact-center-webex-contact-center-enterprise', 'service',
      'Use hosted Contact Center Enterprise services to run enterprise call routing, agent workflows, and reporting.',
      ['Customer call', 'Carrier or enterprise voice edge', 'Webex Contact Center Enterprise', 'Agent desktop and voice endpoint'], [
        ['Voice connectivity', 'Deployment-specific SIP handoff', 'Trace the dialed number to the correct ingress route and contact center call flow.'],
        ['Agent operations', 'Agent desktop and reporting interfaces', 'Check agent state and queue membership when a call reaches the contact center but stays in the queue.'],
      ]),
    guide('Webex Contact Center Enterprise for Government', contactCenter('webex-contact-center-enterprise-government'), 'support-contact-center-webex-contact-center-enterprise-government', 'service',
      'Use the government deployment of Webex Contact Center Enterprise to route inquiries to agency service teams.',
      ['Constituent call', 'Agency telephony handoff', 'Government contact center environment', 'Agency agent team'], [
        ['Agency voice edge', 'Approved voice handoff', 'Check the site’s dial plan and voice integration against the government deployment guide.'],
        ['Operations access', 'Government deployment desktop and administration', 'Verify the environment and the operator’s permissions before troubleshooting queues or agent sign-in.'],
      ]),
    guide('Webex Workforce Optimization', contactCenter('webex-workforce-optimization'), 'support-contact-center-webex-workforce-optimization', 'service',
      'Use contact center activity to plan staffing, review interactions, and assess service quality. Available recording, quality, and workforce features depend on the deployment.',
      ['Contact center activity', 'Webex Workforce Optimization', 'Quality evaluator or workforce planner'], [
        ['Activity ingestion', 'Contact center integration', 'Check that the interaction metadata, recording, or agent activity is available for the configured workflow.'],
        ['Planning and evaluation', 'Supervisor web tools', 'Review schedules, quality scores, and recorded interactions with the permissions assigned to the role.'],
      ]),
    existing('Customer Voice Portal', customerCollaboration('unified-customer-voice-portal'), 'series-contact-center-unified-customer-voice-portal'),
    guide('Domain Manager', customerCollaboration('unified-contact-center-domain-manager'), 'support-contact-center-unified-contact-center-domain-manager', 'service',
      'Delegate administration of Unified Contact Center Enterprise resources in a hosted or multi-tenant environment.',
      ['Delegated administrator', 'Domain Manager', 'Tenant scope', 'Contact center resources'], [
        ['Delegated access', 'Role-scoped web administration', 'Confirm the administrator is working in the intended tenant before provisioning or changing its resources.'],
        ['Inventory synchronization', 'Contact center integration', 'Verify that the resource is visible in the right scope and has synchronized to the contact center.'],
      ], sale),
    guide('Enterprise Chat and Email', customerCollaboration('cisco-enterprise-chat-email'), 'support-contact-center-cisco-enterprise-chat-email', 'service',
      'Bring web chat and email into the enterprise contact center so digital contacts can be queued and assigned to agents.',
      ['Customer web chat or email', 'Enterprise Chat and Email', 'Contact Center Enterprise routing', 'Agent inbox'], [
        ['Digital ingress', 'Web chat entry point or email alias', 'Trace a customer message to the correct entry point and check activity creation before diagnosing routing.'],
        ['Routing and agent tools', 'Contact center integration', 'Verify the assigned queue and a suitable agent’s availability when a message waits.'],
      ]),
    existing('Finesse', customerCollaboration('finesse'), 'series-contact-center-finesse'),
    existing('Intelligence Center', customerCollaboration('unified-intelligence-center'), 'series-contact-center-unified-intelligence-center'),
    guide('IP Interactive Voice Response (IVR)', customerCollaboration('unified-ip-interactive-voice-response-ivr'), 'support-contact-center-unified-ip-interactive-voice-response-ivr', 'service',
      'Run voice self-service scripts that play prompts, collect caller input, and hand off calls to the contact center when needed.',
      ['Caller', 'Unified Communications Manager', 'IP IVR script', 'Self-service result or agent queue'], [
        ['Call control', 'Unified CM telephony integration', 'Verify the dialed number reaches the intended IVR trigger.'],
        ['Caller interaction', 'Audio prompts and DTMF input', 'Check that prompts play and keypad input reaches the script before investigating transfers.'],
      ]),
    guide('Management Portal', customerCollaboration('unified-contact-center-management-portal'), 'support-contact-center-unified-contact-center-management-portal', 'service',
      'Give authorized administrators and supervisors a self-service interface for Unified Contact Center Enterprise resources such as agents, teams, and skills.',
      ['Contact center supervisor', 'Management Portal', 'Unified CCE configuration', 'Agents and teams'], [
        ['Supervisor access', 'Role-scoped web interface', 'Check the user’s resource permissions and assigned scope when a team or skill is absent.'],
        ['Configuration integration', 'Unified CCE provisioning and synchronization', 'Confirm changes have synchronized before checking how the updated agent assignment affects routing.'],
      ]),
    guide('SIP Proxy (CCCSP)', contactCenter('contact-center-sip-proxy'), 'support-contact-center-contact-center-sip-proxy', 'service',
      'Centralize SIP call signaling and endpoint selection for Contact Center Enterprise deployments.',
      ['Voice gateway', 'Contact Center SIP Proxy', 'Customer Voice Portal or Unified CM'], [
        ['SIP signaling', 'Session Initiation Protocol', 'Trace the request and response between the voice gateway, proxy, and selected peer.'],
        ['Media endpoints', 'RTP on the negotiated media path', 'Use the session description to find where audio packets should flow when SIP setup succeeds and callers hear silence.'],
      ]),
    guide('Virtualized Voice Browser', customerCollaboration('virtualized-voice-browser'), 'support-contact-center-virtualized-voice-browser', 'service',
      'Run VoiceXML applications for Customer Voice Portal. The voice browser plays prompts, collects caller input, and returns the interaction result to the application.',
      ['Caller leg', 'Virtualized Voice Browser', 'VoiceXML application', 'Customer Voice Portal workflow'], [
        ['Voice leg', 'SIP signaling and RTP media', 'Check the call setup, prompt audio, and DTMF delivery to the browser.'],
        ['Application requests', 'VoiceXML over HTTP or HTTPS', 'Verify the browser can reach the configured VoiceXML server and retrieve the application and prompt resources.'],
      ]),
  ],
};

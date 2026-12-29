import { check, control, diagnostic, lab, link, node, option, upIf } from './define.js';

const guide = 'https://documentation.meraki.com/SASE_and_SD-WAN/MX/Install_and_Get_Started/Installation_Guides/vMX_Setup_Guide_for_Amazon_Web_Services_%28AWS%29';
const aws = 'https://docs.aws.amazon.com/vpc/latest/userguide/subnet-route-tables.html';
const branch = '10.58.12.0/24';
const workload = '10.40.24.0/24';
const target = 'eni-vmx-pilot';
const works = state => state.route==='app';
const observed = (history,...ids) => ids.every(id=>history.some(event=>event.diagnosticId===id));
const fresh = history => history.slice(history.findLastIndex(event=>event.controlId)+1);
const routeReadings = {
  absent:`No ${branch} entry in rtb-app. Its default still points to the existing Internet egress.`,
  transit:`${branch} → ${target} is in rtb-transit only. The application subnet still uses rtb-app.`,
  app:`rtb-app shows ${branch} → ${target} with status active. The existing workload and egress routes are intact.`,
};

export const merakiVmxAwsReturnLab = lab({
  id:'meraki-vmx-aws-return-route',area:'Meraki teleworker and hub operations',level:'Professional',kind:'Incident',minutes:11,
  title:'Recover the AWS return route through a Meraki vMX concentrator',
  summary:'Follow a branch HTTPS request to a private workload, find the route table its reply actually uses, and restore only the affected prefix.',
  ticket:'The pilot branch sees its Auto VPN peer and the private application network in Dashboard, but checkout requests time out. The AWS application receives the SYN. Determine where the response is lost and restore bidirectional service without altering the Internet default or a separate workload subnet.',
  constraints:[
    `The AWS vMX-M uses one-arm VPN concentrator mode on the approved network interface ${target}. Source/destination check is already disabled on it and the existing AWS security policy permits the pilot flow.`,
    `The only allowed route destination is branch prefix ${branch}. The affected application resides on ${workload}. Use the route table associated with that workload subnet.`,
    'Leave the vMX deployment mode, VPN advertisements, default egress, and the independent workload subnet in service.',
  ],
  nodes:[
    node('branch','PILOT BRANCH','MX67 branch with one approved checkout subnet','mx67'),
    node('dashboard','MERAKI DASHBOARD','Auto VPN status and the active cloud route','dashboard'),
    node('vmx','AWS vMX-M','One-armed concentrator and approved ENI','meraki-vmx-aws'),
    node('aws','AWS VPC ROUTING','Transit subnet and the application subnet route table'),
    node('app','CHECKOUT WORKLOAD','Private HTTPS endpoint on the application subnet'),
    node('reference','AWS REFERENCE CLIENT','Independent private workload on a different subnet and route table'),
  ],
  links:[
    link('dashboard','vmx','Cloud management and routing status'),
    link('branch','vmx','Auto VPN forward request route'),
    link('vmx','app','Original client address reaches the checkout workload'),
    link('app','aws','Response uses workload subnet route table'),
    link('aws','vmx','VPC response next hop for '+branch,upIf(works)),
    link('vmx','branch','Existing Auto VPN return tunnel'),
    link('reference','app','Independent intra-VPC reference path'),
  ],
  controls:[
    {...control('route','aws','Checkout VPC return route for '+branch,'absent',
      option('absent','Remove test return entry'),option('transit','Add via approved vMX ENI in rtb-transit'),
      option('retired','Add via retired vMX ENI in rtb-app'),option('app','Add via approved vMX ENI in rtb-app'),
      option('summary','Redirect a broader branch summary')),
    blockReason:(_state,value)=>{
      if (value==='summary') return 'The change authorizes only '+branch+'. A broader route would include existing branch prefixes.';
      if (value==='retired') return 'The retired network interface no longer exists. Select the active vMX interface from the inventory.';
      return '';
    }},
  ],
  diagnostics:[
    diagnostic('overlay','dashboard','Read the current VPN peer and its advertised private route',()=>
      `The branch tunnel to AWS is up. The branch learned ${workload} over that hub. The vMX has the approved branch prefix ${branch}.`),
    diagnostic('eni','vmx','Read the vMX interface, forwarding role, and deployment mode',()=>
      `The active concentrator uses ${target} in the transit subnet. Source/destination checking is disabled on this forwarding interface. eni-vmx-retired was removed after the pilot replacement.`),
    diagnostic('association','aws','Check the route-table associations and live return entry',state=>
      `Application subnet ${workload} uses rtb-app. The vMX transit subnet uses rtb-transit. The reference workload uses rtb-reference. ${routeReadings[state.route]}`),
    diagnostic('app-capture','app','Compare request and response counters for the branch flow',state=>works(state)
      ? 'The application sees the branch SYN, sends SYN-ACK through its vMX return route, and receives the client ACK.'
      : 'The application sees the branch SYN and sends SYN-ACK. No client ACK returns. The workload uses its default route for the reply, which leaves the VPN return path.'),
    diagnostic('checkout','branch','Make a new checkout request at the branch',state=>works(state)
      ? 'A fresh HTTPS checkout reaches the private workload and receives the expected response over the VPN.'
      : 'The checkout times out waiting for a TCP response even though the tunnel stays established.'),
    diagnostic('reference','reference','Read a new reference transaction using its existing VPC path',()=>
      'The independent intra-VPC reference request completes using its existing local routing. Its subnet route table and Internet egress are intact.'),
  ],
  checks:[
    check('baseline','Prove that the tunnel and forward request are healthy',(_state,history)=>
      observed(history.filter(e=>e.state?.route==='absent'),'overlay','eni','association','app-capture','checkout','reference'),
    'The VPN and forward path are healthy. The response’s subnet route table lacks a route to the pilot branch.',
    'Before adding a route, read the overlay, ENI, route-table associations and server trace, then compare checkout and the reference request.'),
    check('route','Verify the exact branch prefix on the correct route table',(state,history)=>
      works(state) && observed(fresh(history),'association','app-capture'),
    'The workload subnet sends the exact pilot return prefix to the active vMX interface. A fresh server trace shows the TCP handshake completing.',
    'Install the specific approved route in rtb-app. Refresh the AWS route table and the server flow.'),
    check('traffic','Verify a fresh checkout and the unchanged VPC reference path',(state,history)=>
      works(state) && observed(fresh(history),'checkout','reference'),
    'A new branch checkout succeeds and the independent VPC reference still completes.',
    'After the final route change, make a new branch checkout and repeat the independent reference transaction.'),
  ],
  resources:[{label:'Cisco Meraki vMX setup and AWS VPC return routes',url:guide},
    {label:'AWS subnet route tables and associations',url:aws}],
});

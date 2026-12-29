import { scenarios, createRun } from './engine.js';
import { createTopology } from './topology.js';
import { createTerminal } from './terminal.js';
import { learningPaths } from './learning-paths.js';
import { matchesUseCase, useCases } from './use-cases.js';

const main = document.querySelector('main');
const lessons = Array.from(scenarios);
const scenarioById = new Map(lessons.map(scenario => [scenario.id,scenario]));
const filters = {query:'',area:'',level:'',kind:''};
const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;',
})[char]);
const hashFor = id => '#lab/' + encodeURIComponent(id);
const distinctValues = key => Array.from(new Set(lessons.map(scenario => scenario[key]).filter(Boolean)));
let topology;
let disposeLab;
let activeLearningPath = learningPaths[0];
let libraryHash = '#library';

function tags(scenario) {
  return [
    ['kind',scenario.kind],
    ['',scenario.level],
    ['',scenario.minutes && scenario.minutes + ' min'],
  ].filter(([,value]) => value).map(([className,value]) =>
    '<span class="tag ' + className + '">' + escape(value) + '</span>').join('');
}

function filterMarkup(key,label) {
  const options = distinctValues(key).map(value =>
    '<option value="' + escape(value) + '">' + escape(value) + '</option>').join('');
  return '<label>' + label + '<select name="' + key + '"><option value="">All</option>' + options + '</select></label>';
}

function learningStepsMarkup(steps,headingLevel = 'h3') {
  return `<ol class="learning-steps">${steps.map(([topic,device,productId,labId]) => {
    const href = labId==='rackroom' ? './rackroom.html' : hashFor(labId);
    const title = labId==='rackroom' ? 'Move a workstation to VLAN 20' : scenarioById.get(labId)?.title;
    return `<li>
      <${headingLevel} class="learning-topic">${escape(topic)}</${headingLevel}>
      <a href="./device-guide.html#${encodeURIComponent(productId)}">Inspect ${escape(device)} ↗</a>
      <a href="${href}">${escape(title)} →</a>
    </li>`;
  }).join('')}</ol>`;
}

function renderLearningPath() {
  const {objective,sections,steps,references} = activeLearningPath;
  main.querySelector('.learning-objective').textContent = objective;
  main.querySelector('.learning-plan').innerHTML = sections
    ? sections.map(({title,steps},index) => `<details class="learning-section"${index===0 ? ' open' : ''}>
      <summary><h3>${escape(title)}</h3></summary>
      ${learningStepsMarkup(steps,'h4')}
    </details>`).join('')
    : learningStepsMarkup(steps);
  main.querySelector('.learning-references').innerHTML = (references ?? []).map(([label,href]) =>
    `<a href="${escape(href)}" target="_blank" rel="noopener">${escape(label)} ↗</a>`).join('');
}

function showLibrary(useCase) {
  document.title = 'Practice labs · Rackroom';
  main.classList.remove('scenario-page');
  main.innerHTML = `
    <section class="library-hero" aria-labelledby="library-title">
      <div><h1 id="library-title">Practice labs</h1>
        <p>Work through change tickets, diagnose outages, and make design decisions. Inspect the network, apply a change, then verify the outcome.</p>
      </div>
      <article class="feature">
        <div class="feature-tag">First-person rack lab</div>
        <h2>Move a workstation to VLAN 20</h2>
        <p>Walk up to the rack, move a patch lead, configure a switch port, and check reachability.</p>
        <a class="primary-link" href="./rackroom.html">Open VLAN 20 lab</a>
      </article>
    </section>
    <section class="learning-paths" aria-labelledby="learning-paths">
      <div class="learning-head">
        <h2 id="learning-paths" tabindex="-1">Learning paths</h2>
        <label>Network track <select class="learning-choice">
          ${learningPaths.map(path => '<option value="' + escape(path.id) + '">' + escape(path.title) + '</option>').join('')}
        </select></label>
      </div>
      <p class="learning-objective"></p>
      <div class="learning-plan"></div>
      <div class="learning-references"></div>
    </section>
    <section class="task-browser" aria-labelledby="practice-tasks">
      <h2 id="practice-tasks" tabindex="-1">Find a lab by task</h2>
      <nav class="task-choices" aria-label="Practice tasks">
        <a href="#practice-tasks"${useCase ? '' : ' aria-current="true"'}>All tasks</a>
        ${useCases.map(task => '<a href="#practice-tasks/' + escape(task.id) + '"' + (task===useCase ? ' aria-current="true"' : '') + '>' + escape(task.title) + '</a>').join('')}
      </nav>
      ${useCase ? '<p class="task-description">' + escape(useCase.description) + '</p>' : ''}
    </section>
    <div class="filterbar" role="search" aria-label="Filter practice labs">
      <label>Search labs<input type="search" name="query" placeholder="OSPF, fiber, failover…"></label>
      ${filterMarkup('area','Network area')}
      ${filterMarkup('level','Difficulty')}
      ${filterMarkup('kind','Ticket type')}
    </div>
    <p class="results-count" role="status" id="results-count"></p>
    <div id="lab-results"></div>`;
  const filterbar = main.querySelector('.filterbar');
  const track = main.querySelector('.learning-choice');
  track.value = activeLearningPath.id;
  track.addEventListener('change',() => {
    activeLearningPath = learningPaths.find(path=>path.id===track.value);
    renderLearningPath();
    history.replaceState(history.state,'','#learning-paths/' + activeLearningPath.id);
  });
  renderLearningPath();
  for (const input of filterbar.querySelectorAll('input,select')) input.value = filters[input.name];
  const available = useCase ? lessons.filter(scenario=>matchesUseCase(useCase,scenario)) : lessons;
  function update() {
    const query = filters.query.toLocaleLowerCase().trim();
    const matches = available.filter(scenario =>
      ['area','level','kind'].every(key => !filters[key] || filters[key] === scenario[key]) &&
      (!query || [scenario.title,scenario.area,scenario.summary,scenario.ticket].join(' ').toLocaleLowerCase().includes(query))
    );
    const groups = new Map();
    for (const scenario of matches) {
      if (!groups.has(scenario.area)) groups.set(scenario.area,[]);
      groups.get(scenario.area).push(scenario);
    }
    main.querySelector('#results-count').textContent = matches.length + ' of ' + available.length + ' scenario labs';
    main.querySelector('#lab-results').innerHTML = groups.size
      ? Array.from(groups,([area,group]) => `<section class="lab-group"><h2>${escape(area)} <span class="group-count">${group.length}</span></h2>
          <div class="lab-cards">${group.map(scenario => `<a class="lab-card" href="${hashFor(scenario.id)}">
            <span class="meta">${tags(scenario)}</span><h3>${escape(scenario.title)}</h3><p>${escape(scenario.summary)}</p>
            <span class="start-link" aria-hidden="true">Open lab →</span></a>`).join('')}</div></section>`).join('')
      : '<p class="library-empty">No labs match these filters. Try a different search or select All.</p>';
  }
  filterbar.addEventListener('input',event => {
    filters[event.target.name] = event.target.value;
    update();
  });
  update();
}

function linkMarkup(link,scenario,run) {
  const status = run.linkState(link);
  const labelFor = id => scenario.nodes.find(node => node.id === id)?.label ?? id;
  const stateClass = ['up','down','degraded'].includes(status) ? status : '';
  return `<li><span class="path">${escape(labelFor(link.from))} → ${escape(labelFor(link.to))}</span>
    <span class="link-state ${stateClass}">${link.label ? escape(link.label) + ' · ' : ''}${escape(status)}</span></li>`;
}

function resourcesMarkup(resources = []) {
  const links = resources.filter(resource => /^https?:\/\//i.test(resource.url));
  return links.length ? '<details class="box box-inner resources"><summary>Reference material</summary><ul class="resource-list">' +
    links.map(resource => '<li><a href="' + escape(resource.url) + '" target="_blank" rel="noopener">' + escape(resource.label) + '</a></li>').join('') +
    '</ul></details>' : '';
}

function patchMarkup(control,value,show3d) {
  const instruction = control.medium==='drive'
    ? value===null ? 'Drive removed. Select the destination.' : 'Select the occupied position to remove the tray.'
    : value===null ? 'Lead is unplugged. Select a port to connect it.' : 'Select the connected port to unplug the lead.';
  return `<fieldset class="patch-control">
    <legend>${escape(control.label)}</legend>
    <p aria-live="polite">${instruction}</p>
    <div class="patch-ports">${control.options.filter(option => option.value !== null).map(option =>
      `<button class="button" type="button" data-patch="${escape(control.id)}" data-port="${escape(option.value)}" aria-pressed="${option.value === value}">${escape(option.label)}</button>`
    ).join('')}</div>
    ${show3d ? '<button class="button patch-open" type="button" data-open-patch="' + escape(control.id) + '">Inspect in 3D</button>' : ''}
  </fieldset>`;
}

function showScenario(scenario) {
  document.title = scenario.title + ' · Rackroom';
  main.classList.add('scenario-page');
  const run = createRun(scenario.id);
  const terminals = new Map();
  function disposeTerminals() {
    for (const terminal of terminals.values()) terminal.dispose();
    terminals.clear();
  }
  disposeLab = disposeTerminals;
  let selected = scenario.nodes[0]?.id;
  let panel = 'inspect';
  let use3d = true;
  let evidence = [];
  const constraints = (scenario.constraints ?? []).map(item => '<li>' + escape(item) + '</li>').join('');

  main.innerHTML = `
    <a class="breadcrumb" href="${escape(libraryHash)}">← Practice labs</a>
    <div class="lab-title">
      <h1>${escape(scenario.title)}</h1>
      <div class="lab-heading-meta"><span class="tag">${escape(scenario.area)}</span>${tags(scenario)}<button id="reset-lab" class="button" type="button">Reset lab</button></div>
    </div>
    <div class="player">
      <div class="player-left">
        <section class="box box-inner ticket" aria-labelledby="ticket-title">
          <h2 id="ticket-title">Your ticket</h2><p>${escape(scenario.ticket)}</p>
          ${constraints ? '<ul class="constraints" aria-label="Ticket constraints">' + constraints + '</ul>' : ''}
        </section>
        <section class="box topology" aria-labelledby="network-title">
          <div class="topology-head"><h2 id="network-title">Network topology</h2>
            <div class="layers" aria-label="Topology view"><button id="show-scene" class="button" type="button" aria-pressed="true">3D view</button>
              <button id="show-walk" class="button" type="button" aria-pressed="false">Walk</button>
              <button id="show-map" class="button" type="button" aria-pressed="false">Device list</button></div>
          </div>
          <div id="topology-scene" class="scene"></div>
          <div id="topology-map" class="map" hidden></div>
          <div class="topology-legend" aria-label="Link status legend">
            <span class="topology-selected" id="topology-selected"></span>
            <span><i class="legend-marker"></i>Up</span><span><i class="legend-marker degraded"></i>Degraded</span><span><i class="legend-marker down"></i>Down</span>
          </div>
        </section>
        <section class="box box-inner criteria" aria-labelledby="goals-title">
          <div class="completion"><h2 id="goals-title">Acceptance criteria</h2><span id="lab-completion" class="completion-status" role="status"></span></div>
          <ul id="lab-progress" class="progress"></ul>
        </section>
        ${resourcesMarkup(scenario.resources)}
      </div>
      <div class="player-right">
        <section class="box lab-console" aria-label="Lab console">
          <div id="panel-nav" class="panel-nav" aria-label="Lab tools">
            <button data-panel="inspect" type="button">Inspect</button><button data-panel="change" type="button">Change</button>
            ${scenario.consoles ? '<button data-panel="console" type="button">Console</button>' : ''}
            <button data-panel="verify" type="button">Verify</button>
          </div>
          <div class="box-inner" id="action-panel"></div>
        </section>
        <section class="box box-inner activity" aria-labelledby="activity-title">
          <div class="evidence-head"><h2 id="activity-title">Activity log</h2></div>
          <div id="activity" role="log" aria-live="polite" aria-relevant="additions text"></div>
        </section>
      </div>
    </div>`;
  const el = id => document.getElementById(id);
  const lookup = id => scenario.nodes.find(node => node.id === id);
  const resultStatus = id => run.results[id] ? (run.results[id].pass ? 'Passed' : 'Failed') : 'Pending';
  const controlFor = id => scenario.controls.find(control => control.id===id);

  function terminalFor(id) {
    const specification = scenario.consoles?.[id];
    if (!specification) return null;
    if (!terminals.has(id)) terminals.set(id,createTerminal(lookup(id).label,specification,{
      state:() => run.state,
      apply:(controlId,value) => applyChange(controlFor(controlId),value),
      inspect:diagnosticId => inspectDevice(diagnosticId).text,
      refresh:() => {
        if (panel==='console' && selected===id) syncTerminal(terminals.get(id));
      },
    }));
    return terminals.get(id);
  }

  function syncTerminal(terminal) {
    const log = el('terminal-log');
    log.textContent = terminal.text;
    log.scrollTop = log.scrollHeight;
    el('terminal-prompt').textContent = terminal.prompt;
  }

  function renderMap() {
    el('topology-map').innerHTML = `<div class="map-nodes"><h3>Devices</h3>
      ${scenario.nodes.map(node => `<button class="node-button" type="button" data-node="${escape(node.id)}" aria-pressed="${node.id === selected}">
        <strong>${escape(node.label)}</strong><span>${escape(node.role)}</span></button>`).join('')}</div>
      <div class="map-links"><h3>Links</h3><ul class="link-list">${scenario.links.filter(run.linkPresent).map(link => linkMarkup(link,scenario,run)).join('')}</ul></div>`;
  }

  function renderEvidence() {
    if (!evidence.length) {
      el('activity').innerHTML = '<p class="section-note">Device readings, changes, and verification results appear here.</p>';
      return;
    }
    el('activity').innerHTML = '<ul class="evidence-rows">' + evidence.map(entry =>
      '<li><span>' + escape(entry.label) + '</span><pre>' + escape(entry.text) + '</pre>' +
      (entry.stale ? '<span class="stale">From an earlier configuration</span>' : '') + '</li>').join('') + '</ul>';
  }

  function renderProgress() {
    el('lab-progress').innerHTML = run.progress.map(goal =>
      '<li class="' + (goal.pass ? 'pass' : '') + '"><span class="progress-mark" aria-label="' +
      (goal.pass ? 'Complete">✓' : 'Pending">·') + '</span><span>' + escape(goal.label) + '</span></li>').join('');
    el('lab-completion').classList.toggle('pass',run.complete);
    el('lab-completion').textContent = run.complete ? 'Ticket complete' : 'In progress';
    for (const button of el('action-panel').querySelectorAll('[data-check]')) {
      const status = button.querySelector('.check-status');
      const value = resultStatus(button.dataset.check);
      status.textContent = value;
      status.className = 'check-status ' + ({Passed:'pass',Failed:'fail'}[value] ?? '');
    }
  }

  function renderPanels() {
    for (const button of el('panel-nav').querySelectorAll('button')) {
      button.setAttribute('aria-pressed',String(button.dataset.panel === panel));
    }
    const node = lookup(selected);
    const heading = '<h2>' + escape(node?.label ?? 'Network') + '</h2>' +
      '<p class="device-caption">' + escape(node?.role) + '</p>' +
      (node?.productId ? '<a class="device-guide-link" href="./device-guide.html#' + encodeURIComponent(node.productId) +
        '" target="_blank" rel="noopener">Open device guide ↗</a>' : '');
    const box = el('action-panel');
    if (panel === 'console') {
      const specification = scenario.consoles[selected];
      const deviceType = specification?.label ?? 'Router';
      const hint = specification?.hint ?? 'show ip interface brief';
      const devices = scenario.nodes.filter(node => scenario.consoles[node.id]).map(node => node.label);
      const terminal = terminalFor(selected);
      box.innerHTML = heading + (terminal ? `
        <div class="device-terminal${specification.stackPrompt ? ' stacked-prompt' : ''}">
          <pre id="terminal-log" role="log" aria-label="${escape(deviceType)} output" tabindex="0"></pre>
          <form id="terminal-form">
            <label id="terminal-prompt" for="terminal-input"></label>
            <input id="terminal-input" aria-label="${escape(deviceType)} command" spellcheck="false" autocomplete="off" autocapitalize="off">
            <button class="button" type="submit">Run</button>
          </form>
        </div>
        <p class="section-note">Try <code>${escape(hint)}</code>. Type <code>?</code> for commands in the current mode.</p>`
        : '<p class="section-note">Select ' + escape(devices.join(' or ')) + ' to use its console.</p>');
      if (terminal) syncTerminal(terminal);
    } else if (panel === 'verify') {
      box.innerHTML = '<h2>Verify the change</h2><p class="section-note">Run the checks against the current network state.</p><div class="action-list">' +
        scenario.checks.map(check => {
          const status = resultStatus(check.id);
          return `<div class="action-row"><button class="button" type="button" data-check="${escape(check.id)}">
            ${escape(check.label)}<span class="check-status ${status.toLowerCase() === 'passed' ? 'pass' : status.toLowerCase() === 'failed' ? 'fail' : ''}">${status}</span></button></div>`;
        }).join('') + '</div>';
    } else if (panel === 'inspect') {
      const diagnostics = scenario.diagnostics.filter(diagnostic => diagnostic.node === selected || !diagnostic.node);
      box.innerHTML = heading + (diagnostics.length ? '<div class="action-list">' + diagnostics.map(diagnostic =>
        '<div class="action-row"><button class="button" type="button" data-inspect="' + escape(diagnostic.id) + '">' + escape(diagnostic.label) + '</button></div>'
      ).join('') + '</div>' : '<p class="section-note">Select a device with diagnostic readings.</p>');
    } else {
      const consoleControls = scenario.controls.filter(control => control.node === selected && control.consoleOnly);
      const controls = scenario.controls.filter(control => !control.consoleOnly && (control.node === selected || !control.node));
      const state = run.state;
      box.innerHTML = heading + (controls.length ? '<div class="action-list">' + controls.map(control => control.patch
        ? patchMarkup(control,state[control.id],use3d)
        : `<form class="control-field" data-control="${escape(control.id)}">
          <label>${escape(control.label)}<select name="setting">${control.options.map(option =>
            '<option value="' + escape(String(option.value)) + '"' + (option.value === state[control.id] ? ' selected' : '') +
            '>' + escape(option.label) + '</option>').join('')}</select></label><button class="button" type="submit">Apply</button></form>`
      ).join('') + '</div>' : consoleControls.length
        ? '<p class="section-note">Open Console to configure this device.</p>'
        : '<p class="section-note">Select a device you can change.</p>');
    }
  }

  function updateSelected() {
    const node = lookup(selected);
    el('topology-selected').textContent = node ? 'Selected · ' + node.label : '';
    topology?.update(selected);
  }

  function redraw() {
    updateSelected();
    renderMap();
    renderPanels();
    renderProgress();
    renderEvidence();
  }

  function selectNode(id) {
    selected = id;
    if (panel === 'verify') panel = 'inspect';
    updateSelected();
    for (const button of el('topology-map').querySelectorAll('[data-node]')) {
      button.setAttribute('aria-pressed',String(button.dataset.node === selected));
    }
    renderPanels();
  }

  function setLayout(view) {
    const sceneActive = view !== 'map' && use3d;
    el('topology-scene').hidden = !sceneActive;
    el('topology-map').hidden = sceneActive;
    topology?.setWalking(sceneActive && view === 'walk');
    el('show-scene').setAttribute('aria-pressed',String(sceneActive && view === 'scene'));
    el('show-walk').setAttribute('aria-pressed',String(sceneActive && view === 'walk'));
    el('show-map').setAttribute('aria-pressed',String(!sceneActive));
    if (sceneActive) topology?.update(selected);
  }

  try {
    topology = createTopology(el('topology-scene'),scenario,run,selectNode,patchPort);
  } catch (error) {
    use3d = false;
    el('show-scene').disabled = true;
    el('show-walk').disabled = true;
    el('show-scene').title = 'WebGL is unavailable in this browser';
    console.info('The lab is using its device-list view.',error.message);
  }
  el('show-scene').addEventListener('click',() => setLayout('scene'));
  el('show-walk').addEventListener('click',() => setLayout('walk'));
  el('show-map').addEventListener('click',() => setLayout('map'));
  el('topology-map').addEventListener('click',event => {
    const button = event.target.closest('[data-node]');
    if (button) selectNode(button.dataset.node);
  });
  el('panel-nav').addEventListener('click',event => {
    const button = event.target.closest('[data-panel]');
    if (!button) return;
    panel = button.dataset.panel;
    renderPanels();
    if (panel==='console') el('terminal-input')?.focus({preventScroll:true});
  });

  function record(result,label,kind) {
    if (!result) return;
    evidence = [{
      label: result.label ?? label, text: result.text, kind, stale:false,
    },...evidence].slice(0,30);
  }
  function inspectDevice(id) {
    const result = run.inspect(id);
    record(result,result.label,'observation');
    renderEvidence();
    return result;
  }
  function applyChange(control,value) {
    const result = run.apply(control.id,value);
    if (result.changed) {
      evidence = evidence.map(entry => entry.kind === 'observation' ? {...entry,stale:true} : entry);
      topology?.update(selected);
      renderMap();
      renderProgress();
    }
    record(result,control.label,'change');
    renderEvidence();
    return result;
  }
  function patchPort(control,port) {
    const result = applyChange(control,run.state[control.id] === port ? null : port);
    if (result.changed) renderPanels();
    return result;
  }

  el('action-panel').addEventListener('click',event => {
    const button = event.target.closest('[data-inspect], [data-check], [data-patch], [data-open-patch]');
    if (!button) return;
    if (button.dataset.openPatch) {
      const control = scenario.controls.find(entry => entry.id === button.dataset.openPatch);
      setLayout('scene');
      topology?.openPatch(control);
      el('network-title').scrollIntoView({block:'nearest'});
      return;
    }
    if (button.dataset.patch) {
      const control = scenario.controls.find(entry => entry.id === button.dataset.patch);
      const port = control.options.find(option => option.value === button.dataset.port)?.value;
      if (port === undefined) return;
      if (patchPort(control,port).changed) {
        el('action-panel').querySelector(`[data-patch="${control.id}"][data-port="${port}"]`)?.focus();
      }
      return;
    }
    const diagnostic = button.dataset.inspect;
    const check = button.dataset.check;
    if (diagnostic) {
      inspectDevice(diagnostic);
      return;
    }
    if (check) {
      record(run.verify(check),button.textContent.trim(),'observation');
      renderProgress();
    }
    renderEvidence();
  });
  el('action-panel').addEventListener('submit',event => {
    if (event.target.id==='terminal-form') {
      event.preventDefault();
      const input = el('terminal-input');
      const terminal = terminalFor(selected);
      terminal.submit(input.value);
      input.value = '';
      syncTerminal(terminal);
      input.focus({preventScroll:true});
      return;
    }
    const form = event.target.closest('[data-control]');
    if (!form) return;
    event.preventDefault();
    const id = form.dataset.control;
    const control = controlFor(id);
    const selectedOption = new FormData(form).get('setting');
    const value = control.options.find(option => String(option.value) === selectedOption)?.value;
    if (value !== undefined) applyChange(control,value);
  });
  el('action-panel').addEventListener('keydown',event => {
    if (event.target.id!=='terminal-input' || !['ArrowUp','ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    event.target.value = terminalFor(selected).recall(event.key==='ArrowUp' ? -1 : 1);
  });
  el('reset-lab').addEventListener('click',() => {
    topology?.closePatch();
    disposeTerminals();
    run.reset();
    evidence = [];
    selected = scenario.nodes[0]?.id;
    panel = 'inspect';
    redraw();
  });
  setLayout('scene');
  redraw();
}

function navigate(focus) {
  disposeLab?.();
  disposeLab = undefined;
  topology?.dispose();
  topology = undefined;
  const match = /^#lab\/(.+)$/.exec(location.hash);
  const pathRoute = /^#learning-paths(?:\/([a-z0-9-]+))?$/.exec(location.hash);
  const taskRoute = /^#practice-tasks(?:\/([a-z-]+))?$/.exec(location.hash);
  const useCase = useCases.find(task=>task.id===taskRoute?.[1]);
  let scenario;
  if (match) {
    try { scenario = scenarioById.get(decodeURIComponent(match[1])); }
    catch { /* Show the lab library for invalid links. */ }
  }
  if (pathRoute?.[1]) activeLearningPath = learningPaths.find(path=>path.id===pathRoute[1]) ?? activeLearningPath;
  if (scenario) showScenario(scenario);
  else {
    libraryHash = taskRoute ? (useCase ? '#practice-tasks/' + useCase.id : '#practice-tasks') : '#library';
    showLibrary(useCase);
  }
  if (pathRoute || taskRoute) {
    const heading = document.getElementById(pathRoute ? 'learning-paths' : 'practice-tasks');
    heading.focus({preventScroll:true});
    heading.scrollIntoView({block:'start'});
  } else if (focus) {
    main.focus({preventScroll:true});
    window.scrollTo(0,0);
  }
}

window.addEventListener('hashchange',() => {
  if (location.hash !== '#main') navigate(true);
});
navigate(false);

import { createDeviceModel } from './model.js';

function sizeFor({panel}) {
  const enclosure = panel?.accessPoint ?? panel?.deskPhone ?? panel?.handheld;
  if (enclosure) return [enclosure.widthInches,enclosure.depthInches,enclosure.heightInches].join(' × ') + ' in (W × D × H)';
  if (panel?.embedded) {
    const {widthMm,depthMm,expansion} = panel.embedded;
    const footprint = widthMm + ' × ' + depthMm + ' mm';
    return expansion ? footprint + ' main board · ' + expansion.widthMm + ' × ' + expansion.depthMm + ' mm expansion' : footprint + ' (W × D)';
  }
  const faceplate = panel?.faceplate;
  if (faceplate) {
    if (faceplate.approximateDimensions) return 'Schematic enclosure proportions';
    const {rackUnits,widthInches,depthInches,heightInches,mounting} = faceplate;
    const values = [];
    if (Number.isInteger(rackUnits)) values.push(rackUnits + ' RU');
    if (mounting) values.push(mounting);
    if (widthInches && depthInches) values.push(heightInches
      ? [widthInches,depthInches,heightInches].join(' × ') + ' in (W × D × H)'
      : widthInches + ' × ' + depthInches + ' in (W × D)');
    return values.join(' · ');
  }
  return panel?.chassis ? panel.chassis.rackUnits + ' RU' : '';
}

function modelCard(grid,label,onChange) {
  const section = document.createElement('section');
  section.className = 'comparison-model';
  section.innerHTML = `
    <label class="model-options">${label} <select aria-label="${label}"></select></label>
    <div class="stage comparison-stage"><p hidden>3D view needs WebGL. The connection details are available below.</p></div>
    <p class="comparison-size"></p>
    <p class="comparison-role"></p>
    <div class="comparison-ports"></div>
    <p class="comparison-note" aria-live="polite"></p>
    <div class="comparison-links article-links">
      <a data-map-product>Open profile ↑</a><a target="_blank" rel="noopener">Cisco reference ↗</a>
    </div>`;
  const choice = section.querySelector('select');
  const stage = section.querySelector('.comparison-stage');
  const size = section.querySelector('.comparison-size');
  const role = section.querySelector('.comparison-role');
  const ports = section.querySelector('.comparison-ports');
  const note = section.querySelector('.comparison-note');
  const [profile,source] = section.querySelectorAll('a');
  let view;
  let entry;
  grid.append(section);
  choice.addEventListener('change',onChange);

  function inspect(index,reframe) {
    for (const [i,button] of [...ports.children].entries()) button.setAttribute('aria-pressed',String(i===index));
    note.textContent = entry.interfaces[index][2];
    view?.select(index,reframe);
  }

  return {
    choice,
    show(next) {
      if (!next || entry===next) return;
      entry = next;
      if (view===undefined) {
        try {
          view = createDeviceModel(stage,index=>inspect(index,false),()=>{});
        } catch {
          view = null;
          stage.querySelector('p').hidden = false;
        }
      }
      size.textContent = sizeFor(entry);
      size.hidden = !size.textContent;
      role.textContent = entry.product.purpose;
      profile.href = '#' + entry.product.id;
      source.href = entry.product.source ?? entry.family.link;
      ports.replaceChildren(...entry.interfaces.map(([name,media],index) => {
        const button = document.createElement('button');
        button.type = 'button';
        const title = document.createElement('strong');
        title.textContent = name;
        const detail = document.createElement('span');
        detail.textContent = media;
        button.append(title,detail);
        button.addEventListener('click',()=>inspect(index,true));
        return button;
      }));
      view?.set(entry);
      inspect(0,false);
    },
    hasView() { return Boolean(view); },
    pose(side) { view?.pose(side); },
  };
}

export function mountModelComparison(details) {
  const grid = details.querySelector('.comparison-grid');
  const views = details.querySelector('.comparison-views');
  const mountSide = views.querySelector('[data-compare-side="bottom"]');
  const cards = [modelCard(grid,'First model',render),modelCard(grid,'Second model',render)];
  let variants = new Map();
  let family;

  function render() {
    if (!details.open || details.hidden) return;
    const selected = cards.map(card => card.choice.value);
    for (const [index,card] of cards.entries()) {
      for (const option of card.choice.options) option.disabled = option.value===selected[1-index];
      card.show(variants.get(selected[index]));
    }
    views.hidden = !cards.some(card=>card.hasView());
    const panels = selected.map(id=>variants.get(id)?.panel);
    const showsUnderside = panel => panel?.deskPhone || panel?.handheld?.features.some(feature=>feature.side==='bottom') ||
      panel?.faceplate?.banks.some(bank=>bank.side==='bottom');
    mountSide.hidden = !panels.every(panel=>panel?.accessPoint || panel?.embedded || showsUnderside(panel));
    mountSide.textContent = panels.every(panel=>panel?.embedded || showsUnderside(panel)) ? 'Underside' : 'Mounting side';
  }

  details.addEventListener('toggle',render);
  views.addEventListener('click',event => {
    const side = event.target.dataset.compareSide;
    if (side) for (const card of cards) card.pose(side);
  });

  return (entries,selected) => {
    const models = entries.filter(entry => entry.parentId);
    details.hidden = models.length<2;
    if (details.hidden) {
      details.open = false;
      return;
    }
    if (family!==models[0].parentId) {
      family = models[0].parentId;
      variants = new Map(models.map(entry => [entry.product.id,entry]));
      for (const card of cards) card.choice.replaceChildren(...models.map(({product}) => new Option(product.name,product.id)));
    }
    const [first,second] = cards.map(card=>card.choice);
    first.value = variants.has(selected) ? selected : models[0].product.id;
    if (!second.value || second.value===first.value) {
      second.value = models.find(entry=>entry.product.id!==first.value).product.id;
    }
    render();
  };
}

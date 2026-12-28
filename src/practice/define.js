const ccna = {
  label: 'Cisco CCNA training topics',
  url: 'https://www.cisco.com/site/us/en/learn/training-certifications/training/courses/ccna.html',
};
const encor = {
  label: 'Cisco ENCOR training topics',
  url: 'https://www.cisco.com/site/us/en/learn/training-certifications/training/courses/encor.html',
};
const ccnp = {
  label: 'Cisco CCNP Enterprise specializations',
  url: 'https://learningnetwork.cisco.com/s/ccnp-enterprise',
};

export const node = (id, label, role, productId) => ({ id, label, role, productId });

export function link(from, to, label, status = () => 'up') {
  return { from, to, label, status };
}

export function option(value, label) {
  return { value, label };
}

export function control(id, node, label, initial, ...options) {
  return { id, node, label, initial, options };
}

export function patchCable(id, node, label, initial, medium, ...ports) {
  return {...control(id,node,label,initial,...ports,option(null,'Unplugged')),patch:true,medium};
}

export function diagnostic(id, node, label, observe) {
  return { id, node, label, observe };
}

export function check(id, label, passes, passed, failed) {
  return { id, label, passes, passed, failed };
}

export function lab(definition) {
  const { level = 'Associate', kind = 'Incident', minutes = 8, ...rest } = definition;
  return {
    level,
    kind,
    minutes,
    constraints: [],
    resources: [level === 'Associate' ? ccna : encor, ...(level === 'Architect' ? [ccnp] : [])],
    ...rest,
  };
}

export const upIf = condition => settings => condition(settings) ? 'up' : 'down';
export const healthyIf = condition => settings => condition(settings) ? 'up' : 'degraded';

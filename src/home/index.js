const views = document.querySelectorAll('[data-preview]');
const caption = document.getElementById('preview-caption');
const captions = {
  floor: 'Walk up to the rack and inspect the switch.',
  ports: 'Patch the workstation into its new switch port.',
};

for (const button of views) {
  button.addEventListener('click', () => {
    const view = button.dataset.preview;
    for (const option of views) {
      const active = option === button;
      option.setAttribute('aria-pressed', String(active));
      document.querySelector('[data-image="' + option.dataset.preview + '"]').hidden = !active;
    }
    caption.textContent = captions[view];
  });
}

const workflow = document.querySelector('[data-reveal]');
if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const words = [];
  for (const node of [...workflow.childNodes]) {
    if (node.nodeType !== Node.TEXT_NODE) continue;
    const parts = node.textContent.split(/(\s+)/).filter(Boolean).map(text => {
      if (!text.trim()) return document.createTextNode(text);
      const word = document.createElement('span');
      word.className = 'waiting';
      word.textContent = text;
      words.push(word);
      return word;
    });
    node.replaceWith(...parts);
  }
  const observer = new IntersectionObserver((entries) => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    words.forEach((word, index) => setTimeout(() => word.classList.remove('waiting'), index * 70));
    observer.disconnect();
  }, { threshold: .35 });
  observer.observe(workflow);
}

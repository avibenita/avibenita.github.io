(() => {
  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  window.StatisticoProductOverview = (dialog) => {
    dialog.innerHTML = `
      <header class="product-overview-bar">
        <span id="${dialog.id}Title">Overview</span>
        <button type="button" class="product-overview-home" aria-label="Return to introduction" title="Return to introduction">⌂</button>
        <button type="button" class="product-overview-close">Close ×</button>
      </header>
      <article class="product-overview-layout">
        <nav class="product-overview-nav" aria-label="Module features"></nav>
        <label for="${dialog.id}Section">What’s included</label>
        <select id="${dialog.id}Section" class="product-overview-picker"></select>
        <aside class="product-overview-copy" aria-label="Module details" aria-live="polite" tabindex="0"></aside>
      </article>`;

    const title = dialog.querySelector('.product-overview-bar span');
    const home = dialog.querySelector('.product-overview-home');
    const sidebar = dialog.querySelector('.product-overview-nav');
    const picker = dialog.querySelector('select');
    const copy = dialog.querySelector('.product-overview-copy');
    let entry;
    let trigger;
    let previousOverflow;

    function appendActions(content) {
      const actions = element('div', '', 'product-overview-actions');
      entry.actions.forEach(({ label, href, external }, index) => {
        const link = element('a', label, index === 0 ? 'product-overview-launch' : 'product-overview-link');
        link.href = href;
        if (external) {
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
        }
        actions.append(link);
      });
      if (actions.childElementCount) content.append(actions);
    }

    function show(index) {
      const content = element('section');
      if (index === 0) {
        const story = entry.story;
        content.className = 'story';
        content.append(element('h2', story.heading), element('p', story.lead, 'lead'));
        if (entry.media) content.append(entry.media);
        content.append(element('p', story.context));
        const difference = element('div', '', 'difference');
        difference.append(element('b', 'What sets Statistico apart'), ...story.interactivity.map((text) => element('p', text)));
        content.append(difference, element('p', story.practice));
      } else {
        const feature = entry.features[index - 1];
        content.append(element('h2', feature.title), ...feature.detail.map((text) => element('p', text)));
      }
      appendActions(content);
      copy.replaceChildren(content);
      copy.scrollTop = 0;
      picker.selectedIndex = index;
      home.setAttribute('aria-pressed', String(index === 0));
      sidebar.querySelectorAll('button').forEach((button, position) => {
        button.setAttribute('aria-pressed', String(position + 1 === index));
      });
    }

    function open(nextEntry, source) {
      entry = nextEntry;
      trigger = source;
      title.textContent = entry.title;
      sidebar.replaceChildren(element('div', 'What’s included', 'offer'));
      picker.replaceChildren(new Option('Module overview'));
      let group;
      entry.features.forEach(({ title: label, group: category }, index) => {
        if (!group || group.label !== category) {
          sidebar.append(element('h3', category));
          group = document.createElement('optgroup');
          group.label = category;
          picker.append(group);
        }
        const button = element('button', label);
        button.type = 'button';
        button.addEventListener('click', () => show(index + 1));
        sidebar.append(button);
        group.append(new Option(label));
      });
      show(0);
      if (previousOverflow === undefined) previousOverflow = document.documentElement.style.overflow;
      document.documentElement.style.overflow = 'hidden';
      dialog.showModal();
      sidebar.scrollTop = 0;
    }

    function close() {
      if (dialog.open) dialog.close();
    }

    home.addEventListener('click', () => show(0));
    picker.addEventListener('change', () => show(picker.selectedIndex));
    dialog.querySelector('.product-overview-close').addEventListener('click', close);
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) close();
    });
    dialog.addEventListener('close', () => {
      if (dialog.open) return;
      document.documentElement.style.overflow = previousOverflow;
      previousOverflow = undefined;
      copy.replaceChildren();
      sidebar.replaceChildren();
      picker.replaceChildren();
      entry = null;
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
      trigger = null;
    });

    return { open, close };
  };
})();

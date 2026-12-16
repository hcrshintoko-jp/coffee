(() => {
  'use strict';
  const axes = ['酸味', '苦味', '甘み', 'コク', '香り'];
  const beans = new Map();
  for (const article of document.querySelectorAll('.profile')) {
    const values = article.dataset.taste.trim().split(/\s+/).map(Number);
    if (values.length !== axes.length || !values.every(v => Number.isInteger(v) && v >= 1 && v <= 5)) return;
    beans.set(article.id, {article, values, name: article.querySelector('h2').textContent});
  }

  function svgPart(name, attributes, text) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', name);
    for (const [key, value] of Object.entries(attributes)) el.setAttribute(key, value);
    if (text !== undefined) el.textContent = text;
    return el;
  }

  // Each plot uses the same clockwise order, zero centre and five equal intervals.
  function radar(series, compact = false) {
    const chart = svgPart('svg', {class: 'radar', viewBox: '0 0 240 206', role: 'img'});
    const summary = series.map(bean => bean.name + ' ' +
      axes.map((axis, i) => axis + bean.values[i]).join('、')).join('。');
    chart.setAttribute('aria-label', '味わいの目安（5段階） ' + summary);
    const point = (i, score) => {
      const angle = i * Math.PI * 2 / axes.length;
      return [120 + 15.4 * score * Math.sin(angle), 111 - 15.4 * score * Math.cos(angle)];
    };
    const polygon = (values, style) => svgPart('polygon', {
      points: values.map((score, i) => point(i, score).join(',')).join(' '), class: style
    });
    for (let n = 5; n > 0; n--) chart.append(polygon(axes.map(() => n), 'ring'));
    axes.forEach((axis, i) => {
      const [x2, y2] = point(i, 5);
      chart.append(svgPart('line', {x1: 120, y1: 111, x2, y2}));
    });
    series.forEach(({values}, side) => {
      const plot = svgPart('g', {class: side ? 'second' : 'first'});
      plot.append(polygon(values, 'shape'));
      values.forEach((value, i) => {
        const [x, y] = point(i, value);
        plot.append(side
          ? svgPart('rect', {x: x - 3, y: y - 3, width: 6, height: 6})
          : svgPart('circle', {cx: x, cy: y, r: series.length > 1 ? 5.8 : 4}));
      });
      chart.append(plot);
    });
    const showNumbers = !compact && series.length === 1;
    const labels = [[120, 20], [217, 93], [174, 197], [66, 197], [23, 93]];
    axes.forEach((axis, i) => {
      const [x,y] = labels[i];
      const side = i === 1 || i === 4;
      const text = svgPart('text', {x, y: showNumbers && side ? y - 10 : y}, axis);
      if (showNumbers) {
        text.append(svgPart('tspan', side ? {x, dy: 19} : {dx: 5}, series[0].values[i]));
      }
      chart.append(text);
    });
    return chart;
  }

  for (const link of document.querySelectorAll('.roasts a')) {
    const bean = beans.get(link.hash.slice(1));
    link.append(radar([bean], true));
    const thumbnail = bean.article.querySelector('.photo img').cloneNode(false);
    thumbnail.alt = '';
    link.prepend(thumbnail);
    const figure = document.createElement('figure');
    figure.className = 'flavour';
    const caption = document.createElement('figcaption');
    caption.textContent = '商品説明と焙煎度から見た5段階の目安です。外側ほど強く感じられます。';
    figure.append(radar([bean]), caption);
    bean.article.querySelector('.photos').after(figure);
  }

  // Keep the full, linkable articles in the page if native modal support is unavailable.
  const viewer = document.getElementById('bean-viewer');
  if (typeof viewer.showModal !== 'function') return;
  const comparison = document.getElementById('comparison');
  const close = document.getElementById('dismiss');
  const change = document.getElementById('switch-view');
  const selectors = Array.from(comparison.querySelectorAll('select'));
  const pairHash = () => '#compare/' + selectors.map(select => select.value).join('/');
  let cameFromComparison = false;
  let returnToIndex = false;
  let lastFocus;
  let lastScroll = 0;

  function compare() {
    const pair = selectors.map(select => beans.get(select.value));
    const details = comparison.querySelector('.pair-details');
    details.replaceChildren();
    selectors.forEach((select, side) => {
      for (const option of select.options) option.disabled = option.value === selectors[1 - side].value;
      const {article, name} = pair[side];
      select.previousElementSibling.textContent = name;
      const group = document.createElement('section');
      const link = document.createElement('a');
      link.href = '#' + article.id;
      link.textContent = 'この豆を詳しく見る';
      link.setAttribute('aria-label', name + 'を詳しく見る');
      for (const field of ['.photo img', '.lot', '.notes h3', '.facts']) {
        group.append(article.querySelector(field).cloneNode(true));
      }
      group.append(link);
      details.append(group);
    });
    const table = document.createElement('table');
    table.setAttribute('aria-label', '味わいの強さの比較（5段階）');
    axes.forEach((axis, i) => {
      const row = table.insertRow();
      const label = document.createElement('th');
      label.scope = 'row';
      label.textContent = axis;
      const [a,b] = pair.map(bean => bean.values[i]);
      const left = row.insertCell();
      row.append(label);
      const right = row.insertCell();
      left.textContent = a;
      right.textContent = b;
      left.setAttribute('aria-label', pair[0].name + ' ' + a);
      right.setAttribute('aria-label', pair[1].name + ' ' + b);
    });
    comparison.querySelector('.overlay').replaceChildren(radar(pair), table);
  }
  selectors.forEach((select, i) => {
    for (const [id, bean] of beans) select.add(new Option(bean.name, id));
    select.value = i ? 'kenya' : 'papua-new-guinea';
    select.addEventListener('change', () => {
      history.replaceState(history.state, '', pairHash());
      compare();
    });
  });

  for (const {article} of beans.values()) {
    article.hidden = true;
    viewer.append(article);
  }
  const linkFor = id => document.querySelector('.roasts a[href="#' + id + '"]');
  for (const link of document.querySelectorAll('main a[href^="#"]')) {
    if (beans.has(link.hash.slice(1))) link.setAttribute('aria-haspopup', 'dialog');
  }
  for (const button of document.querySelectorAll('.compare')) {
    button.hidden = false;
    button.addEventListener('click', () => openView(pairHash(), button));
  }

  function showIndex() {
    const index = document.getElementById('tastes');
    history.replaceState(history.state, '', '#tastes');
    index.scrollIntoView({block: 'start'});
    index.focus({preventScroll: true});
  }

  function render(hash) {
    const id = hash.slice(1);
    const bean = beans.get(id);
    const [view, first, second] = id.split('/');
    const isPair = view === 'compare';
    if (isPair && beans.has(first) && beans.has(second) && first !== second) {
      selectors[0].value = first;
      selectors[1].value = second;
    }
    if (!bean && !isPair) {
      if (viewer.open) {
        viewer.close();
        if (returnToIndex) {
          showIndex();
        } else if (lastFocus) {
          lastFocus.focus({preventScroll: true});
          window.scrollTo(0, lastScroll);
        }
        returnToIndex = false;
        lastFocus = null;
      }
      return;
    }
    for (const [key, entry] of beans) entry.article.hidden = key !== id;
    comparison.hidden = !isPair;
    change.hidden = isPair;
    change.textContent = cameFromComparison ? '比較に戻る' : 'ほかの豆と比べる';
    if (isPair) compare();
    viewer.setAttribute('aria-labelledby', isPair ? 'compare-title' : id + '-title');
    if (!viewer.open) viewer.showModal();
    viewer.scrollTop = 0;
    close.focus({preventScroll: true});
  }

  function openView(hash, source) {
    cameFromComparison = viewer.open && !comparison.hidden;
    if (!viewer.open) {
      lastFocus = source;
      lastScroll = window.scrollY;
      history.pushState({beanPopup: true}, '', hash);
    } else {
      history.replaceState(history.state, '', hash);
    }
    render(hash);
  }

  function dismiss(toIndex = false) {
    returnToIndex = toIndex;
    if (history.state?.beanPopup) {
      history.back();
    } else {
      // A shared deep link has no in-page history entry to return to.
      const source = linkFor(location.hash.slice(1));
      returnToIndex = toIndex || !source;
      render('');
      if (!toIndex && source) {
        history.replaceState(history.state, '', '#tastes');
        source.scrollIntoView({block: 'center'});
        source.focus({preventScroll: true});
      }
    }
  }

  function activate(event) {
    const a = event.target.closest('a[href^="#"]');
    if (!a || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
    if (beans.has(a.hash.slice(1))) {
      event.preventDefault();
      openView(a.hash, a);
    } else if (a.hash === '#tastes' && viewer.open) {
      event.preventDefault();
      dismiss(true);
    }
  }

  document.addEventListener('click', activate);
  close.addEventListener('click', () => dismiss());
  change.addEventListener('click', () => {
    if (!cameFromComparison) {
      const id = location.hash.slice(1);
      if (selectors[1].value === id) selectors[1].value = selectors[0].value;
      selectors[0].value = id;
    }
    openView(pairHash(), change);
  });
  viewer.addEventListener('cancel', event => {
    event.preventDefault();
    dismiss();
  });
  viewer.addEventListener('click', event => {
    if (event.target !== viewer) return;
    const r = viewer.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dismiss();
  });
  window.addEventListener('hashchange', () => render(location.hash));
  render(location.hash);
})();

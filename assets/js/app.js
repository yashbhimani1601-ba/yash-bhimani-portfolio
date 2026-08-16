(() => {
  'use strict';

  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];

  function escapeHtml(value) {
    return String(value).replace(/[&<>'"]/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[ch]));
  }

  function showToast(message) {
    let toast = $('.toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.className = 'toast';
      toast.setAttribute('role', 'status');
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => toast.classList.remove('show'), 2200);
  }

  function initTheme() {
    const button = $('.theme-toggle');
    if (!button) return;
    const stored = localStorage.getItem('yb-theme');
    const preferred = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    const theme = stored || preferred;
    document.documentElement.dataset.theme = theme;

    const render = () => {
      const dark = document.documentElement.dataset.theme === 'dark';
      button.innerHTML = `<span aria-hidden="true">${dark ? '☀' : '◐'}</span>`;
      button.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
      button.title = dark ? 'Light theme' : 'Dark theme';
    };
    render();
    button.addEventListener('click', () => {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      localStorage.setItem('yb-theme', next);
      render();
      showToast(`${next[0].toUpperCase() + next.slice(1)} theme enabled`);
    });
  }

  function initNavigation() {
    const menuButton = $('.menu-toggle');
    const nav = $('.nav-links');
    if (menuButton && nav) {
      menuButton.addEventListener('click', () => {
        const open = nav.classList.toggle('open');
        menuButton.setAttribute('aria-expanded', String(open));
        menuButton.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
        menuButton.querySelector('span').textContent = open ? '×' : '☰';
      });
      nav.addEventListener('click', event => {
        if (event.target.closest('a')) {
          nav.classList.remove('open');
          menuButton.setAttribute('aria-expanded', 'false');
          menuButton.querySelector('span').textContent = '☰';
        }
      });
      document.addEventListener('click', event => {
        if (!event.target.closest('.nav-inner') && nav.classList.contains('open')) {
          nav.classList.remove('open');
          menuButton.setAttribute('aria-expanded', 'false');
          menuButton.querySelector('span').textContent = '☰';
        }
      });
    }

    const current = location.pathname.split('/').pop() || 'index.html';
    $$('.nav-links a').forEach(link => {
      const href = link.getAttribute('href');
      const projectPage = current.startsWith('project-') && href === 'projects.html';
      if (href === current || projectPage) {
        link.classList.add('active');
        link.setAttribute('aria-current', 'page');
      }
    });
  }

  function initReadingProgress() {
    const bar = $('.reading-progress span');
    const back = document.createElement('button');
    back.className = 'back-to-top';
    back.type = 'button';
    back.setAttribute('aria-label', 'Back to top');
    back.innerHTML = '↑';
    document.body.appendChild(back);
    const update = () => {
      const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
      const progress = Math.min(100, Math.max(0, scrollY / max * 100));
      if (bar) bar.style.width = `${progress}%`;
      back.classList.toggle('show', scrollY > 500);
    };
    addEventListener('scroll', update, {passive:true});
    addEventListener('resize', update);
    back.addEventListener('click', () => scrollTo({top:0, behavior:'smooth'}));
    update();
  }

  function initReveal() {
    const nodes = $$('[class~="reveal"], section .card, section .metric, .timeline-item, .case-section, .contact-card, .dataset-explorer, .section-head, .story-panel, .fact, .story-figure, .snapshot-strip');
    const unique = [...new Set(nodes)];
    unique.forEach((node, index) => {
      node.classList.add('reveal');
      if (!node.style.transitionDelay) node.style.transitionDelay = `${Math.min(index % 5, 4) * 38}ms`;
    });
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || !('IntersectionObserver' in window)) {
      unique.forEach(node => node.classList.add('visible'));
      return;
    }
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          observer.unobserve(entry.target);
        }
      });
    }, {threshold:.08, rootMargin:'0px 0px -28px'});
    unique.forEach(node => observer.observe(node));
  }

  function animateValue(element) {
    const raw = element.textContent.trim();
    if (raw.includes('-')) return;
    const match = raw.match(/^(~?)(\d+(?:\.\d+)?)(.*)$/);
    if (!match) return;
    const prefix = match[1];
    const end = Number(match[2]);
    const suffix = match[3];
    const decimals = (match[2].split('.')[1] || '').length;
    const start = performance.now();
    const duration = 900;
    const tick = now => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      const value = end * eased;
      element.textContent = `${prefix}${value.toFixed(decimals)}${suffix}`;
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  function initCounters() {
    const counters = $$('[data-count], .metric b, .stat b');
    if (!counters.length) return;
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const animate = node => {
      if (node.dataset.count) {
        const end = Number(node.dataset.count);
        if (!Number.isFinite(end)) return;
        const suffix = node.dataset.suffix || '';
        const compact = node.dataset.format === 'compact';
        const start = performance.now();
        const duration = reduced ? 0 : 850;
        const render = value => {
          if (compact && value >= 1000) node.textContent = `${(value/1000).toFixed(1).replace(/\.0$/,'')}K${suffix}`;
          else node.textContent = `${Math.round(value).toLocaleString()}${suffix}`;
        };
        if (!duration) { render(end); return; }
        const tick = now => {
          const p = Math.min(1,(now-start)/duration);
          const eased = 1-Math.pow(1-p,3);
          render(end*eased);
          if (p<1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      } else animateValue(node);
    };
    if (reduced || !('IntersectionObserver' in window)) {
      counters.forEach(animate);
      return;
    }
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting && !entry.target.dataset.animated) {
          entry.target.dataset.animated='true';
          animate(entry.target);
          observer.unobserve(entry.target);
        }
      });
    }, {threshold:.45});
    counters.forEach(node => observer.observe(node));
  }


  function initVisualBars() {
    const bars = $$('[data-bar]');
    if (!bars.length) return;
    bars.forEach(bar => bar.style.setProperty('--bar-value', bar.dataset.bar || '0'));
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || !('IntersectionObserver' in window)) {
      bars.forEach(bar => bar.classList.add('is-visible'));
      return;
    }
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    }), {threshold:.4});
    bars.forEach(bar => observer.observe(bar));
  }

  function initHeroFocus() {
    if (!location.pathname.endsWith('index.html') && location.pathname !== '/' && location.pathname !== '') return;
    const heroCopy = $('.hero h2');
    if (!heroCopy) return;
    const line = document.createElement('p');
    line.className = 'small';
    line.style.color = '#b9d8ff';
    line.style.margin = '-.55rem 0 1.2rem';
    line.innerHTML = `Current focus: <strong data-focus-text style="color:#fff">AI-enabled workflow design</strong><span class="hero-title-cursor" aria-hidden="true"></span>`;
    heroCopy.insertAdjacentElement('afterend', line);
    const phrases = ['AI-enabled workflow design', 'requirements and traceability', 'executive BI and forecasting', 'data quality and governance'];
    let index = 0;
    const target = $('[data-focus-text]', line);
    setInterval(() => {
      index = (index + 1) % phrases.length;
      target.animate([{opacity:1, transform:'translateY(0)'},{opacity:0, transform:'translateY(-5px)'}], {duration:180, fill:'forwards'}).onfinish = () => {
        target.textContent = phrases[index];
        target.animate([{opacity:0, transform:'translateY(5px)'},{opacity:1, transform:'translateY(0)'}], {duration:240, fill:'forwards'});
      };
    }, 2800);
  }

  function initRoleLens() {
    const root = $('[data-role-lens]');
    if (!root) return;
    const data = {
      systems: {
        label:'Business Systems Analyst',
        title:'Connect operations, users, and technology',
        copy:'Translate cross-functional needs into scalable workflows, system requirements, testable features, and successful adoption.',
        strengths:['Systems implementation','Functional requirements','UAT and defect resolution','Change adoption'],
        projects:[['AI Patient Intake','project-ai-intake.html'],['End-to-End ERP','project-erp.html'],['Enterprise Data Governance','project-data-governance.html']]
      },
      business: {
        label:'Business Analyst',
        title:'Turn ambiguity into shared decisions',
        copy:'Lead discovery, document requirements, map business processes, align stakeholders, and define measurable outcomes.',
        strengths:['Stakeholder discovery','BRD / FRD documentation','Process mapping','Executive recommendations'],
        projects:[['AI Requirements Copilot','project-ai-requirements.html'],['Patient Portal Journey','project-catalog.html#patient-portal'],['FinTech Fraud Workflow','project-fintech-fraud.html']]
      },
      data: {
        label:'Data Analyst',
        title:'Transform operational data into action',
        copy:'Build trusted metrics, forecasts, dashboards, and analytical narratives that improve decisions across teams.',
        strengths:['SQL and data validation','Power BI / Tableau','Python forecasting','KPI and dashboard design'],
        projects:[['SaaS Churn Analysis','project-saas-churn.html'],['Healthcare Reporting','project-catalog.html#patient-reporting'],['Construction Forecasting','project-catalog.html#construction-forecast']]
      }
    };
    const render = key => {
      const item = data[key];
      $('[data-role-label]', root).textContent = item.label;
      $('[data-role-title]', root).textContent = item.title;
      $('[data-role-copy]', root).textContent = item.copy;
      $('[data-role-strengths]', root).innerHTML = item.strengths.map(x => `<span>${escapeHtml(x)}</span>`).join('');
      $('[data-role-projects]', root).innerHTML = `<strong>Recommended case studies</strong>${item.projects.map(([name,href]) => `<a href="${href}">${escapeHtml(name)} →</a>`).join('')}`;
    };
    $$('.role-tab', root).forEach(button => button.addEventListener('click', () => {
      $$('.role-tab', root).forEach(tab => {tab.classList.remove('active'); tab.setAttribute('aria-selected','false');});
      button.classList.add('active');
      button.setAttribute('aria-selected','true');
      render(button.dataset.role);
    }));
    render('systems');
  }

  function initProcessExplorer() {
    const steps = $$('.process div');
    const panel = $('.process-detail');
    if (!steps.length || !panel) return;
    const descriptions = {
      Discover:'Clarify the business problem, stakeholders, constraints, and definition of success.',
      Analyze:'Examine workflows, data, root causes, dependencies, risks, and improvement opportunities.',
      Document:'Turn decisions into requirements, process maps, business rules, user stories, and acceptance criteria.',
      Design:'Shape practical future-state workflows, wireframes, dashboards, controls, and solution options.',
      Validate:'Use walkthroughs, prototypes, data checks, test cases, and UAT to confirm the solution works.',
      Deliver:'Coordinate implementation, communication, training, release readiness, and user adoption.',
      Measure:'Track outcomes, KPI movement, user feedback, exceptions, and the next improvement cycle.'
    };
    const select = (step, index) => {
      steps.forEach(s => s.classList.remove('active'));
      step.classList.add('active');
      panel.querySelector('.process-number').textContent = String(index + 1).padStart(2, '0');
      panel.querySelector('strong').textContent = step.textContent.trim();
      panel.querySelector('p').textContent = descriptions[step.textContent.trim()] || '';
    };
    steps.forEach((step, index) => {
      step.setAttribute('tabindex','0');
      step.setAttribute('role','button');
      step.addEventListener('click', () => select(step,index));
      step.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {event.preventDefault(); select(step,index);}
      });
    });
    select(steps[0], 0);
  }

  function initProjectLibrary() {
    const grid = $('#project-grid');
    if (!grid) return;
    const cards = $$('.project-card', grid);
    const groups = $$('.filter-cluster[data-filter-group]');
    const search = $('#project-search');
    const sort = $('#project-sort');
    const count = $('#project-count');
    const reset = $('#clear-project-filters');
    const state = {role:'all', problem:'all', industry:'all'};
    const original = cards.slice();

    const params = new URLSearchParams(location.search);
    ['role','problem','industry'].forEach(key => {
      const value = params.get(key);
      if (value) state[key] = value;
    });

    const titleOf = card => $('.project-kicker', card)?.textContent || $('h3',card)?.textContent || '';
    const setActiveButtons = () => groups.forEach(group => {
      const key = group.dataset.filterGroup;
      $$('.filter-btn',group).forEach(button => button.classList.toggle('active', button.dataset.filter === state[key]));
    });

    const matchCard = card => {
      const roleMatch = state.role === 'all' || card.dataset.type === state.role;
      const industryMatch = state.industry === 'all' || card.dataset.industry === state.industry;
      const problems = (card.dataset.problems || '').split('|');
      const problemMatch = state.problem === 'all' || problems.includes(state.problem);
      const term = (search?.value || '').trim().toLowerCase();
      const searchMatch = !term || card.textContent.toLowerCase().includes(term);
      return roleMatch && industryMatch && problemMatch && searchMatch;
    };

    const apply = () => {
      let visible = 0;
      cards.forEach(card => {
        const show = matchCard(card);
        card.classList.toggle('hidden', !show);
        card.classList.toggle('match-highlight', show && Boolean((search?.value || '').trim()));
        if (show) visible += 1;
      });
      if (count) count.textContent = String(visible);
      let empty = $('.no-results', grid);
      if (!visible) {
        if (!empty) {
          empty = document.createElement('div');
          empty.className = 'no-results';
          empty.innerHTML = '<h3>No matching projects</h3><p>Try a broader search, remove one filter, or reset the gallery.</p>';
          grid.appendChild(empty);
        }
      } else if (empty) empty.remove();
    };

    groups.forEach(group => {
      const key = group.dataset.filterGroup;
      $$('.filter-btn',group).forEach(button => button.addEventListener('click', () => {
        state[key] = button.dataset.filter || 'all';
        setActiveButtons();
        apply();
      }));
    });
    setActiveButtons();

    $$('.quick-view', grid).forEach(button => button.addEventListener('click', () => openProjectModal(button.closest('.project-card'))));
    search?.addEventListener('input', apply);
    sort?.addEventListener('change', () => {
      const value = sort.value;
      const list = cards.slice().sort((a,b) => {
        if (value === 'az') return titleOf(a).localeCompare(titleOf(b));
        if (value === 'industry') return (a.dataset.industry + titleOf(a)).localeCompare(b.dataset.industry + titleOf(b));
        if (value === 'type') return (a.dataset.type + titleOf(a)).localeCompare(b.dataset.type + titleOf(b));
        return Number(a.dataset.order || original.indexOf(a)) - Number(b.dataset.order || original.indexOf(b));
      });
      list.forEach(card => grid.appendChild(card));
      const empty = $('.no-results',grid); if (empty) grid.appendChild(empty);
    });
    reset?.addEventListener('click', () => {
      state.role = state.problem = state.industry = 'all';
      setActiveButtons();
      if (search) search.value='';
      if (sort) sort.value='default';
      original.forEach(card => grid.appendChild(card));
      apply();
      search?.focus();
    });
    apply();
  }

  function openProjectModal(card) {
    if (!card) return;
    let backdrop = $('.modal-backdrop');
    let restoreFocus = document.activeElement;
    const close = () => {
      if (!backdrop) return;
      backdrop.classList.remove('open');
      document.body.style.overflow='';
      if (restoreFocus && typeof restoreFocus.focus === 'function') restoreFocus.focus();
    };
    if (!backdrop) {
      backdrop = document.createElement('div');
      backdrop.className = 'modal-backdrop';
      backdrop.innerHTML = '<div class="modal" role="dialog" aria-modal="true" aria-labelledby="project-modal-title"><button class="icon-btn modal-close" type="button" aria-label="Close quick view">×</button><div data-modal-content></div></div>';
      document.body.appendChild(backdrop);
      backdrop.addEventListener('click', event => {if (event.target === backdrop || event.target.closest('.modal-close') || event.target.closest('[data-modal-close]')) close();});
      document.addEventListener('keydown', event => {if (event.key === 'Escape' && backdrop.classList.contains('open')) close();});
    }
    restoreFocus = document.activeElement;
    const projectName = $('.project-kicker',card)?.textContent || 'Project';
    const headline = $('h3',card)?.textContent || projectName;
    const problem = $('.project-problem',card)?.textContent?.replace(/^Business problem:\s*/,'') || '';
    const impact = $('.project-impact-line',card)?.textContent || '';
    const tags = $$('.tag',card).map(tag => `<span class="tag ${tag.classList.contains('independent') ? 'independent' : tag.classList.contains('professional') ? 'professional' : ''}">${escapeHtml(tag.textContent)}</span>`).join('');
    const story = $('.project-story-link',card) || $('a.link',card);
    const demo = $('.project-demo-link',card);
    const capabilities = $$('.project-capabilities span',card).map(x=>escapeHtml(x.textContent)).join(' · ');
    $('[data-modal-content]',backdrop).innerHTML = `${tags}<p class="small" style="margin-top:14px">${escapeHtml(projectName)}</p><h2 id="project-modal-title">${escapeHtml(headline)}</h2><p><strong>Business problem:</strong> ${escapeHtml(problem)}</p><div class="callout"><strong>Headline evidence</strong><p>${escapeHtml(impact)}</p></div><p class="small"><strong>Capabilities:</strong> ${capabilities}</p><div class="modal-actions"><a class="btn btn-primary" href="${story?.getAttribute('href') || '#'}">Open case study</a>${demo ? `<a class="btn btn-secondary" href="${demo.getAttribute('href')}">Try demo</a>` : ''}<button class="btn btn-secondary" type="button" data-modal-close>Continue browsing</button></div>`;
    backdrop.classList.add('open');
    document.body.style.overflow='hidden';
    $('.modal-close',backdrop)?.focus();
  }

  function initExperience() {
    const items = $$('.timeline-item');
    if (!items.length) return;
    items.forEach((item,index) => {
      item.setAttribute('tabindex','0');
      item.setAttribute('role','button');
      item.setAttribute('aria-expanded', index === 0 ? 'true' : 'false');
      if (index === 0) item.classList.add('open');
      const toggle = () => {
        const open = item.classList.toggle('open');
        item.setAttribute('aria-expanded', String(open));
      };
      item.addEventListener('click', event => {if (!event.target.closest('a')) toggle();});
      item.addEventListener('keydown', event => {if (event.key === 'Enter' || event.key === ' ') {event.preventDefault(); toggle();}});
    });
    const expand = $('[data-expand-all]');
    if (expand) {
      let expanded = false;
      expand.addEventListener('click', () => {
        expanded = !expanded;
        items.forEach(item => {item.classList.toggle('open',expanded); item.setAttribute('aria-expanded',String(expanded));});
        expand.textContent = expanded ? 'Collapse all' : 'Expand all';
      });
    }
  }

  function initCopyButtons() {
    $$('[data-copy]').forEach(button => button.addEventListener('click', async () => {
      const value = button.dataset.copy;
      try {
        await navigator.clipboard.writeText(value);
      } catch (_) {
        const area = document.createElement('textarea');
        area.value = value; document.body.appendChild(area); area.select(); document.execCommand('copy'); area.remove();
      }
      showToast('Copied to clipboard');
    }));
  }

  function initLightbox() {
    const images = $$('.case-layout img, .story-figure img');
    if (!images.length) return;
    const box = document.createElement('div');
    box.className = 'lightbox';
    box.innerHTML = '<button type="button" aria-label="Close image">×</button><img alt="Expanded case study visual" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==" hidden>';
    document.body.appendChild(box);
    const close = () => {box.classList.remove('open'); const expanded = $('img', box); if (expanded) expanded.hidden = true; document.body.style.overflow='';};
    images.forEach(image => image.addEventListener('click', () => {
      $('img', box).src = image.src;
      $('img', box).alt = image.alt;
      $('img', box).hidden = false;
      box.classList.add('open');
      document.body.style.overflow='hidden';
      $('button', box).focus();
    }));
    box.addEventListener('click', event => {if (event.target === box || event.target.tagName === 'BUTTON') close();});
    document.addEventListener('keydown', event => {if (event.key === 'Escape' && box.classList.contains('open')) close();});
  }

  function initCaseToc() {
    if (!location.pathname.split('/').pop().startsWith('project-')) return;
    const first = $('.case-section');
    const container = first ? first.closest('.container') : null;
    const sections = $$('.case-section', container || document);
    if (!container || sections.length < 2) return;
    const toc = document.createElement('nav');
    toc.className = 'case-toc';
    toc.setAttribute('aria-label','Case study sections');
    sections.forEach((section,index) => {
      const heading = $('h3', section);
      if (!heading) return;
      const id = `case-${index + 1}`;
      section.id = id;
      toc.insertAdjacentHTML('beforeend', `<a href="#${id}">${escapeHtml(heading.textContent)}</a>`);
    });
    container.insertAdjacentElement('afterbegin', toc);
    const links = $$('a', toc);
    links.forEach(link => link.addEventListener('click', event => {
      event.preventDefault();
      document.querySelector(link.getAttribute('href')).scrollIntoView({behavior:'smooth',block:'start'});
    }));
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            links.forEach(link => link.classList.toggle('active', link.getAttribute('href') === `#${entry.target.id}`));
          }
        });
      }, {rootMargin:'-25% 0px -60%', threshold:0});
      sections.forEach(section => observer.observe(section));
    }
  }

  function parseCsv(text) {
    const rows = [];
    let row = [], field = '', quoted = false;
    for (let i=0; i<text.length; i++) {
      const ch = text[i], next = text[i+1];
      if (ch === '"' && quoted && next === '"') {field += '"'; i++;}
      else if (ch === '"') quoted = !quoted;
      else if (ch === ',' && !quoted) {row.push(field); field='';}
      else if ((ch === '\n' || ch === '\r') && !quoted) {
        if (ch === '\r' && next === '\n') i++;
        row.push(field); field='';
        if (row.some(x => x !== '')) rows.push(row);
        row=[];
      } else field += ch;
    }
    if (field || row.length) {row.push(field); rows.push(row);}
    const headers = rows.shift() || [];
    return rows.map(values => Object.fromEntries(headers.map((h,i) => [h, values[i] ?? ''])));
  }

  function numericColumns(rows, headers) {
    return headers.filter(header => {
      const vals = rows.slice(0,100).map(r => r[header]).filter(v => v !== '');
      return vals.length && vals.filter(v => Number.isFinite(Number(v))).length / vals.length > .9;
    });
  }

  function renderDataChart(rows, column, host) {
    if (!host) return;
    host.innerHTML = '';
    if (!rows.length || !column) return;
    const numeric = rows.every(row => row[column] === '' || Number.isFinite(Number(row[column])));
    let entries = [];
    if (numeric) {
      const nums = rows.map(row => Number(row[column])).filter(Number.isFinite);
      const min = Math.min(...nums), max = Math.max(...nums);
      if (min === max) entries = [[String(min), nums.length]];
      else {
        const bins = 6, size = (max - min) / bins;
        const counts = Array(bins).fill(0);
        nums.forEach(n => counts[Math.min(bins-1, Math.floor((n-min)/size))]++);
        entries = counts.map((count,i) => [`${(min+i*size).toFixed(1)}-${(min+(i+1)*size).toFixed(1)}`,count]);
      }
    } else {
      const counts = new Map();
      rows.forEach(row => counts.set(row[column] || '(blank)', (counts.get(row[column] || '(blank)') || 0) + 1));
      entries = [...counts.entries()].sort((a,b) => b[1]-a[1]).slice(0,7);
    }
    const maxCount = Math.max(1, ...entries.map(x => x[1]));
    host.innerHTML = entries.map(([label,value]) => `<div class="chart-row"><span class="chart-label" title="${escapeHtml(label)}">${escapeHtml(label)}</span><div class="chart-track"><div class="chart-bar" style="width:${value/maxCount*100}%"></div></div><span class="chart-value">${value}</span></div>`).join('');
  }

  function renderDataTable(rows, headers, host) {
    if (!host) return;
    const sample = rows.slice(0,50);
    host.innerHTML = `<table class="data-table"><thead><tr>${headers.map(h => `<th>${escapeHtml(h.replaceAll('_',' '))}</th>`).join('')}</tr></thead><tbody>${sample.map(row => `<tr>${headers.map(h => `<td>${escapeHtml(row[h])}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  }

  async function initDatasetExplorer() {
    const datasetLink = $('a[href$=".csv"]');
    if (!datasetLink) return;
    const parent = $('main section:nth-of-type(2) .container') || $('main');
    const section = document.createElement('section');
    section.className = 'dataset-explorer';
    section.innerHTML = `<div class="dataset-head"><div><div class="kicker">Interactive evidence</div><h2>Explore the sample dataset</h2><p>Filter records, switch analytical dimensions, and preview the data behind this prototype.</p></div><a class="btn btn-secondary compact" href="${datasetLink.getAttribute('href')}" download>Download CSV</a></div><div class="dataset-loading">Loading dataset explorer...</div>`;
    const note = $('.note', parent);
    if (note) parent.insertBefore(section, note); else parent.appendChild(section);
    try {
      const response = await fetch(datasetLink.getAttribute('href'));
      if (!response.ok) throw new Error('Dataset could not be loaded');
      const rows = parseCsv(await response.text());
      const headers = Object.keys(rows[0] || {});
      const numeric = numericColumns(rows, headers);
      const preferredColumns = ['requirement_type','segment','entity_type','source_system','risk_band','channel','status'];
      const defaultColumn = preferredColumns.find(h => headers.includes(h)) || headers.find(h => !numeric.includes(h) && !h.endsWith('_id')) || headers[0];
      section.innerHTML = `<div class="dataset-head"><div><div class="kicker">Interactive evidence</div><h2>Explore the sample dataset</h2><p>Filter records, switch analytical dimensions, and preview the data behind this prototype.</p></div><a class="btn btn-secondary compact" href="${datasetLink.getAttribute('href')}" download>Download CSV</a></div><div class="data-summary"><div><b>${rows.length.toLocaleString()}</b><span>Records</span></div><div><b>${headers.length}</b><span>Data fields</span></div><div><b>${numeric.length}</b><span>Numeric measures</span></div><div><b>100%</b><span>Sample data</span></div></div><div class="dataset-controls"><label>Analyze by <select data-data-column>${headers.map(h => `<option value="${escapeHtml(h)}" ${h===defaultColumn?'selected':''}>${escapeHtml(h.replaceAll('_',' '))}</option>`).join('')}</select></label><label>Search rows <input type="search" data-data-search placeholder="Type any value"></label><span class="small" data-data-count>${rows.length.toLocaleString()} rows</span></div><div class="mini-chart" data-data-chart aria-label="Distribution chart"></div><div class="data-table-wrap" data-data-table></div>`;
      const selector = $('[data-data-column]', section);
      const search = $('[data-data-search]', section);
      const chart = $('[data-data-chart]', section);
      const table = $('[data-data-table]', section);
      const count = $('[data-data-count]', section);
      const update = () => {
        const term = search.value.trim().toLowerCase();
        const filtered = !term ? rows : rows.filter(row => headers.some(h => String(row[h]).toLowerCase().includes(term)));
        count.textContent = `${filtered.length.toLocaleString()} rows`;
        renderDataChart(filtered, selector.value, chart);
        renderDataTable(filtered, headers, table);
      };
      selector.addEventListener('change', update);
      search.addEventListener('input', update);
      update();
    } catch (error) {
      section.querySelector('.dataset-loading').innerHTML = `<strong>Interactive preview available when hosted.</strong><p class="small">Open this site through GitHub Pages or a local web server. The downloadable CSV remains available.</p>`;
    }
  }


  function addReturnContext(href, returnPath) {
    if (!href || !returnPath || /^(?:https?:|mailto:|tel:)/i.test(href)) return href;
    try {
      const url = new URL(href, location.href);
      const currentHost = location.host;
      if (currentHost && url.host && url.host !== currentHost) return href;
      url.searchParams.set('from', returnPath);
      const file = url.pathname.split('/').pop();
      return `${file}${url.search}${url.hash}`;
    } catch (_) {
      return href;
    }
  }

  function initProjectJourney() {
    const file = location.pathname.split('/').pop() || 'index.html';
    const isPrototypeLink = link => {
      const href = link.getAttribute('href') || '';
      return /^(?:prototype-(?:lab|ai-requirements|construction-erp|powerbi-rollout)|advanced-modules)\.html(?:[?#]|$)/.test(href);
    };

    if (file === 'projects.html') {
      $$('.project-card').forEach((card, index) => {
        if (!card.id) card.id = `project-${index + 1}`;
        const returnPath = `projects.html#${card.id}`;
        $$('a[href]', card).filter(isPrototypeLink).forEach(link => {
          link.setAttribute('href', addReturnContext(link.getAttribute('href'), returnPath));
          link.setAttribute('aria-label', `${link.textContent.trim()} - returns to ${$('h3', card)?.textContent || 'this project'} when closed`);
        });
      });
      return;
    }

    if (!file.startsWith('project-') || file === 'project-catalog.html') return;

    $$('main a[href]').filter(isPrototypeLink).forEach(link => {
      link.setAttribute('href', addReturnContext(link.getAttribute('href'), file));
      if (!link.nextElementSibling?.classList.contains('prototype-return-note')) {
        const note = document.createElement('span');
        note.className = 'prototype-return-note';
        note.textContent = 'The demo includes a clear route back to this project.';
        link.insertAdjacentElement('afterend', note);
      }
    });
  }

  function initYears() {
    $$('[data-year]').forEach(el => el.textContent = new Date().getFullYear());
  }

  document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    initNavigation();
    initReadingProgress();
    initYears();
    initProjectLibrary();
    initProjectJourney();
    initExperience();
    initCopyButtons();
    initLightbox();
    initCaseToc();
    initDatasetExplorer();
    initCounters();
    initVisualBars();
    initReveal();
  });
})();

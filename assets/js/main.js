/* Small progressive enhancements: theme toggle, active nav link, live GitHub star counts. */
(function () {
  var root = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Fetch optional scripts after the page loads. Count visits even when readers
  // don't scroll to the map, and never wait for the widget to show the page.
  function loadScript(container, id) {
    var script = document.createElement('script');
    if (id) script.id = id;
    script.async = true;
    script.fetchPriority = 'low';
    script.src = container.dataset.script;
    container.appendChild(script);
  }
  window.addEventListener('load', function () {
    loadScript(document.getElementById('visitorMap'), 'mapmyvisitors');
    loadScript(document.getElementById('visitors'));
    var wide = window.matchMedia('(min-width: 62.5em)');
    function loadBackground() {
      loadScript(document.querySelector('.bg'));
    }
    if (wide.matches) loadBackground();
    else wide.addEventListener('change', loadBackground, { once: true });
  }, { once: true });

  /* ----- theme toggle ----- */
  var btn = document.getElementById('themeToggle');
  function currentTheme() {
    var t = root.getAttribute('data-theme');
    return t === 'dark' ? 'dark' : 'light';   // light everywhere unless the reader picks dark
  }
  if (btn) {
    btn.addEventListener('click', function () {
      var next = currentTheme() === 'dark' ? 'light' : 'dark';
      if (!reduce) { root.classList.add('theme-anim'); setTimeout(function () { root.classList.remove('theme-anim'); }, 400); }
      root.setAttribute('data-theme', next);
      try { localStorage.setItem('theme', next); } catch (e) {}
    });
  }

  /* ----- compact navigation ----- */
  var more = document.querySelector('.nav__more');
  var extra = document.getElementById('navExtra');
  function closeMenu() { more.setAttribute('aria-expanded', 'false'); }
  more.addEventListener('click', function () {
    more.setAttribute('aria-expanded', String(more.getAttribute('aria-expanded') !== 'true'));
  });
  document.addEventListener('click', function (e) {
    if (!more.contains(e.target)) closeMenu();
  });
  document.addEventListener('focusin', function (e) {
    if (!extra.contains(e.target) && !more.contains(e.target)) closeMenu();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && more.getAttribute('aria-expanded') === 'true') {
      closeMenu();
      more.focus();
    }
  });
  window.matchMedia('(max-width: 45em)').addEventListener('change', closeMenu);

  /* ----- publication filters and shareable topic links ----- */
  var papers = Array.from(document.querySelectorAll('#paperList .pub'));
  var interests = Array.from(document.querySelectorAll('.interests [data-topic]'));
  var filters = document.querySelector('.filters');
  var publications = document.getElementById('publications');
  var prefix = '#publications/';
  function matches(paper, topic) {
    return !topic || paper.dataset.topics.split(' ').includes(topic);
  }
  function filterPapers(topic) {
    var count = 0;
    papers.forEach(function (paper) {
      paper.hidden = !matches(paper, topic);
      if (!paper.hidden) count++;
    });
    interests.forEach(function (link) {
      if (link.dataset.topic === topic) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
    Array.from(filters.children).forEach(function (button) {
      button.setAttribute('aria-pressed', String(button.dataset.topic === topic));
    });
    document.getElementById('paperCount').textContent = count + (count === 1 ? ' paper' : ' papers');
  }
  function addFilter(topic, label, fullName) {
    var button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.dataset.topic = topic;
    button.setAttribute('aria-controls', 'paperList');
    var total = document.createElement('span');
    total.textContent = papers.filter(function (p) { return matches(p, topic); }).length;
    button.appendChild(total);
    button.setAttribute('aria-label', (fullName || 'All publications') + ', ' + total.textContent);
    button.addEventListener('click', function () {
      filterPapers(topic);
      history.replaceState(null, '', topic ? prefix + topic : '#publications');
    });
    filters.appendChild(button);
  }
  addFilter('', 'All');
  interests.forEach(function (link) {
    link.hash = prefix + link.dataset.topic;
    link.setAttribute('aria-label', 'View papers on ' + link.textContent);
    link.addEventListener('click', function () {
      if (location.hash === link.hash) syncTopic();
    });
    addFilter(link.dataset.topic, link.dataset.label, link.textContent);
  });
  filters.hidden = false;
  function syncTopic() {
    var selected = interests.find(function (a) { return a.hash === location.hash; });
    var wasFiltered = papers.some(function (paper) { return paper.hidden; });
    filterPapers(selected ? selected.dataset.topic : '');
    if (selected) {
      publications.scrollIntoView();
      filters.querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
    } else if (wasFiltered && (location.hash === '#education' || location.hash === '#services')) {
      // Restoring the full publication list moves sections below it.
      document.querySelector(location.hash).scrollIntoView();
    }
  }
  window.addEventListener('hashchange', syncTopic);
  syncTopic();

  /* ----- short, opt-in publication previews ----- */
  var stopActivePreview;
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && stopActivePreview) stopActivePreview();
  });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && stopActivePreview) stopActivePreview();
  });
  document.querySelectorAll('.pub__preview').forEach(function (box) {
    var video = box.querySelector('video');
    var button = box.querySelector('.pub__play');
    var label = button.querySelector('.pub__play-label');
    var view = button.querySelector('.pub__view');
    var kind = view.textContent;
    var original = label.textContent;
    var hoverTimer;
    if (!video.canPlayType('video/mp4')) return;
    button.hidden = false;

    function stop() {
      clearTimeout(hoverTimer);
      if (stopActivePreview === stop) stopActivePreview = null;
      video.pause();
      box.classList.remove('is-playing');
      label.textContent = original;
      view.textContent = kind;
    }
    function play() {
      clearTimeout(hoverTimer);
      if (stopActivePreview) stopActivePreview();
      stopActivePreview = stop;
      if (!video.src) video.src = video.dataset.src;
      video.currentTime = 0;
      video.muted = true;
      label.textContent = 'Loading…';
      video.play().catch(function (error) {
        // Leaving the thumbnail before playback starts aborts the play promise.
        if (error.name !== 'AbortError') stop();
      });
    }
    function updateView() {
      if (video.paused || !video.dataset.onboard) return;
      var name = video.currentTime < Number(video.dataset.onboard) ? 'External view' : 'Onboard view';
      if (view.textContent !== name) view.textContent = name;
    }
    video.addEventListener('timeupdate', updateView);
    video.addEventListener('playing', function () {
      if (video.paused) return;
      updateView();
      box.classList.add('is-playing');
      label.textContent = 'Stop';
    });
    video.addEventListener('ended', stop);
    video.addEventListener('error', function () {
      stop();
      button.hidden = true;
    });
    button.addEventListener('pointerenter', function (e) {
      if (e.pointerType !== 'mouse' || !video.paused || reduce ||
          (navigator.connection && navigator.connection.saveData)) return;
      hoverTimer = setTimeout(play, 300);
    });
    button.addEventListener('pointerleave', function (e) {
      if (e.pointerType === 'mouse') stop();
    });
    button.addEventListener('click', function () {
      if (video.paused) play();
      else stop();
    });
    button.addEventListener('blur', stop);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        if (!entries[0].isIntersecting) stop();
      }).observe(box);
    }
  });

  /* ----- active section and back to top ----- */
  var links = Array.from(document.querySelectorAll('.nav__links a'));
  var sections = links.map(function (a) { return document.querySelector(a.hash); });
  var toTop = document.getElementById('toTop');
  var pending = false;
  function updateNav() {
    pending = false;
    var active = 0, lastTop = -Infinity;
    sections.forEach(function (section, index) {
      var y = section.getBoundingClientRect().top;
      if (y <= 105 && y > lastTop) { active = index; lastTop = y; }
    });
    if (window.scrollY + window.innerHeight >= root.scrollHeight - 2) active = links.length - 1;
    if (links[active].hash === '#interests' && !more.offsetWidth) active = 0;
    links.forEach(function (link, index) {
      link.classList.toggle('is-active', index === active);
    });
    more.classList.toggle('is-active', extra.contains(links[active]));
    toTop.classList.toggle('is-visible', window.scrollY > 480);
  }
  function scheduleNav() {
    if (!pending) { pending = true; requestAnimationFrame(updateNav); }
  }
  window.addEventListener('scroll', scheduleNav, { passive: true });
  window.addEventListener('resize', scheduleNav);
  updateNav();

  /* Never hide the first screen. Only animate content that starts offscreen. */
  if ('IntersectionObserver' in window && !reduce) {
    var offscreen = new WeakSet();
    var ro = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) {
          offscreen.add(entry.target);
          return;
        }
        if (offscreen.has(entry.target)) entry.target.classList.add('is-in');
        ro.unobserve(entry.target);
      });
    }, { rootMargin: '80px 0px' });
    document.querySelectorAll('.reveal').forEach(function (el) { ro.observe(el); });
  }

  /* ----- News: collapsed to the latest three until expanded ----- */
  var newsList = document.getElementById('newsList');
  var newsToggle = document.getElementById('newsToggle');
  if (newsList && newsToggle) {
    var hidden = Math.max(0, newsList.children.length - 3);
    if (hidden === 0) {
      newsList.classList.remove('is-collapsed');
    } else {
      newsToggle.hidden = false;
      var label = newsToggle.querySelector('.news__toggle-label');
      label.textContent = 'Show all ' + newsList.children.length + ' updates';
      newsToggle.addEventListener('click', function () {
        var open = newsList.classList.toggle('is-collapsed') === false;
        newsToggle.setAttribute('aria-expanded', String(open));
        label.textContent = open ? 'Show less' : 'Show all ' + newsList.children.length + ' updates';
        if (!open) {
          var top = newsList.getBoundingClientRect().top + window.scrollY - 90;
          window.scrollTo({ top: top, behavior: reduce ? 'auto' : 'smooth' });
        }
      });
    }
  }

  /* ----- live star counts on "Code" links (fails silently, e.g. when rate-limited) ----- */
  function refreshStars(a) {
    var repo = a.getAttribute('data-repo');
    var s = a.querySelector('.stars');
    var shown = parseInt(a.dataset.stars, 10) || 0;
    fetch('https://api.github.com/repos/' + repo, { headers: { Accept: 'application/vnd.github+json' } })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (j) {
        if (typeof j.stargazers_count !== 'number') return;
        var n = j.stargazers_count, from = shown;
        s.title = 'Live from GitHub';
        if (n === from) return;
        if (reduce || !window.requestAnimationFrame) { s.textContent = '★ ' + n; return; }
        var t0 = null;
        (function step(now) {
          if (t0 === null) t0 = now;
          var k = Math.min(1, (now - t0) / 900); k = 1 - Math.pow(1 - k, 3);
          s.textContent = '★ ' + Math.round(from + (n - from) * k);
          if (k < 1) requestAnimationFrame(step);
        })(performance.now());
      })
      .catch(function () { if (s.textContent === '') s.remove(); });
  }
  var starObserver = 'IntersectionObserver' in window && new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      starObserver.unobserve(entry.target);
      refreshStars(entry.target);
    });
  }, { rootMargin: '300px 0px' });
  document.querySelectorAll('a[data-repo]').forEach(function (a) {
    var s = document.createElement('span');
    s.className = 'stars';
    if (a.dataset.stars) s.textContent = '★ ' + a.dataset.stars;
    a.appendChild(s);
    if (starObserver && window.fetch) starObserver.observe(a);
  });
})();

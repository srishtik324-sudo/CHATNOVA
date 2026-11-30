
/* CHATNOVA UI enhancements */
(() => {
  const THEME_KEY = 'chatnova-theme';
  const root = document.documentElement;

  const savedTheme = localStorage.getItem(THEME_KEY);
  root.dataset.theme =
    savedTheme === 'dark' ? 'dark' : 'light';

  function updateThemeLabel() {
    const button = document.getElementById('themeToggle');
    if (!button) return;

    button.textContent =
      root.dataset.theme === 'dark'
        ? '☀ Light mode'
        : '☾ Dark mode';
  }

  function installThemeToggle() {
    const topbar = document.querySelector('.topbar');
    if (!topbar || document.getElementById('themeToggle')) return;

    const button = document.createElement('button');
    button.id = 'themeToggle';
    button.type = 'button';
    button.className = 'theme-toggle';

    button.addEventListener('click', () => {
      const next =
        root.dataset.theme === 'dark' ? 'light' : 'dark';

      root.dataset.theme = next;
      localStorage.setItem(THEME_KEY, next);
      updateThemeLabel();
    });

    topbar.appendChild(button);
    updateThemeLabel();
  }

  function escapeHTML(value) {
    return value.replace(/[&<>"']/g, ch => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[ch]));
  }

  function highlightCode(code, language) {
    const raw = code.textContent || '';
    const safe = escapeHTML(raw);
    const lang = (language || '').toLowerCase();

    if (!/^(js|javascript|java|cpp|c\+\+|c|python|py|json|html|css|sql)$/.test(lang)) return;

    let html = safe;

    html = html.replace(
      /(&quot;.*?&quot;|&#39;.*?&#39;)/g,
      '<span class="tok-string">$1</span>'
    );

    html = html.replace(
      /\b(const|let|var|function|return|if|else|for|while|class|public|private|static|void|int|float|double|char|boolean|string|String|new|import|from|def|print|SELECT|FROM|WHERE|true|false|null|None)\b/g,
      '<span class="tok-keyword">$1</span>'
    );

    html = html.replace(
      /\b(\d+(?:\.\d+)?)\b/g,
      '<span class="tok-number">$1</span>'
    );

    code.innerHTML = html;
    code.dataset.highlighted = 'true';
  }

  function decorateCodeBlocks() {
    document.querySelectorAll('#chatBox pre').forEach(pre => {
      if (pre.dataset.enhanced === 'true') return;

      const code = pre.querySelector('code') || pre;
      const langClass = [...code.classList, ...pre.classList]
        .find(c => c.startsWith('language-'));

      const lang = langClass ? langClass.slice(9) : '';

      const copy = document.createElement('button');
      copy.type = 'button';
      copy.className = 'copy-code-btn';
      copy.textContent = 'Copy code';

      copy.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(code.textContent || '');
          copy.textContent = 'Copied!';
          setTimeout(() => copy.textContent = 'Copy code', 1400);
        } catch (_) {
          copy.textContent = 'Copy unavailable';
          setTimeout(() => copy.textContent = 'Copy code', 1400);
        }
      });

      pre.classList.add('code-block-enhanced');
      pre.appendChild(copy);

      if (lang) highlightCode(code, lang);

      pre.dataset.enhanced = 'true';
    });
  }

  function start() {
    installThemeToggle();
    decorateCodeBlocks();

    const chat = document.getElementById('chatBox');

    if (chat) {
      new MutationObserver(decorateCodeBlocks)
        .observe(chat, { childList: true, subtree: true });
    }

    new MutationObserver(() => {
      installThemeToggle();
      decorateCodeBlocks();
    }).observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
})();

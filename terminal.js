(() => {
  const terminal = document.querySelector('.terminal');
  const interaction = terminal.querySelector('.terminal-interaction');
  const form = terminal.querySelector('.terminal-form');
  const input = form.querySelector('input');
  const output = terminal.querySelector('.terminal-output');
  const line = terminal.querySelector('#terminal-comando');
  const stack = output.firstElementChild.cloneNode(true);
  const history = [];
  let cursor = 0;
  let draft = '';
  let particles = true;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const help = 'stack · areas · projetos · whoami · contato · limpar\ntheme light · theme dark · particles · matrix · reset';
  const notify = (name, detail) => document.dispatchEvent(new CustomEvent('portfolio:' + name, {detail}));
  const commands = new Map([
    ['whoami', 'João Luiz Do Nascimento Junior\nDesenvolvedor full stack'],
    ['areas', 'web         Aplicações full stack\napis        APIs e integrações\nautomacao   Scripts e IA generativa\njogos       Sistemas para jogos'],
    ['projetos', 'Westeros RP · RPG de Game of Thrones para Roblox\nhttps://westerosrp.com/\nhttps://discord.gg/westerosrp'],
    ['contato', 'github.com/johnlz\nlinkedin.com/in/joaoljunior/'],
    ['ajuda', help], ['help', help],
    ['limpar', 'Saída limpa. Digite ajuda para ver os comandos.']
  ]);

  const completions = [...commands.keys(), 'stack', 'theme dark', 'theme light', 'particles', 'matrix', 'reset'];

  function response(command) {
    if (command === 'theme dark' || command === 'theme light') {
      notify('theme', command.slice(6));
      return command === 'theme dark' ? 'Tema escuro ativado.' : 'Tema claro ativado.';
    }
    if (command === 'matrix') {
      if (reduced.matches) return 'Efeito suspenso pela preferência de movimento reduzido.';
      notify('matrix');
      return 'Chuva de caracteres por três segundos.';
    }
    if (command === 'particles') {
      if (reduced.matches) return 'Partículas suspensas pela preferência de movimento reduzido.';
      particles = !particles;
      notify('particles', particles);
      return particles ? 'Partículas ativadas.' : 'Partículas desativadas.';
    }
    if (command === 'reset') {
      particles = true;
      notify('particles',true);
      notify('reset');
      return 'Câmeras, escultura e efeitos restaurados.';
    }
    return commands.get(command) || 'Comando desconhecido. Digite ajuda.';
  }

  function animate() {
    terminal.style.setProperty('--command-length', line.textContent.length);
    terminal.removeAttribute('data-terminal-run');
    void line.offsetWidth;
    terminal.dataset.terminalRun = '';
  }

  function run(raw) {
    const command = raw.trim().toLowerCase();
    if (!command) return;
    if (history[history.length - 1] !== command) history.push(command);
    if (history.length > 50) history.shift();
    cursor = history.length;
    draft = '';
    input.value = '';
    line.textContent = command;

    if (command === 'stack') {
      output.replaceChildren(stack.cloneNode(true));
    } else {
      const text = document.createElement('pre');
      text.className = 'terminal-result';
      text.textContent = response(command);
      output.replaceChildren(text);
    }
    animate();
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    run(input.value);
  });
  input.addEventListener('keydown', event => {
    if (event.key === 'Tab' && !event.shiftKey && !event.ctrlKey && !event.altKey && !event.metaKey) {
      const prefix = input.value.trimStart().toLowerCase();
      const match = prefix && completions.find(name => name.startsWith(prefix));
      if (match && match !== prefix) {
        event.preventDefault();
        input.value = match;
        input.setSelectionRange(match.length, match.length);
      }
      return;
    }
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    if (!history.length || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    if (cursor === history.length && event.key === 'ArrowUp') draft = input.value;
    cursor = Math.min(history.length, Math.max(0, cursor + (event.key === 'ArrowUp' ? -1 : 1)));
    input.value = history[cursor] ?? draft;
  });
  for (const button of terminal.querySelectorAll('[data-command]')) {
    button.addEventListener('click', () => run(button.dataset.command));
  }
  if ('IntersectionObserver' in window) {
    const entrance = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      entrance.disconnect();
      if (!terminal.hasAttribute('data-terminal-run') && !terminal.contains(document.activeElement)) animate();
    }, { threshold: .18 });
    entrance.observe(terminal);
  }
  interaction.hidden = false;
})();

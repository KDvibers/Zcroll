// Phones: the keyboard covers the page, and Telegram on iPhone does not say how tall it is.
// So the card of the field you type in goes to the top of the screen, where no keyboard reaches.
(() => {
  const root = document.documentElement, touch = matchMedia('(pointer: coarse)').matches;
  const field = () => (document.activeElement?.tagName === 'INPUT' ? document.activeElement : null);
  const set = (name, px) => root.style.setProperty(name, `${px}px`);

  // The screen keeps its full height while the keyboard is open.
  function fit() { if (!field() && innerHeight > 0) set('--full', innerHeight); }
  addEventListener('resize', fit);
  addEventListener('focusin', () => {
    if (!touch || !field()) return;
    set('--lift', 0);
    set('--lift', Math.max(0, field().closest('.ticket, #prize').getBoundingClientRect().top - 24));
  });
  addEventListener('focusout', () => { set('--lift', 0); setTimeout(fit, 400); }); // the keyboard takes a moment to slide down
  addEventListener('scroll', () => scrollTo(0, 0)); // a focused field must not scroll the page away

  // A tap outside the field, a button and Enter close the keyboard. A button waits for its click, or it would move away.
  addEventListener('pointerdown', e => { if (!e.target.closest?.('button, input')) field()?.blur(); }, true);
  addEventListener('mousedown', e => { if (field() && e.target.closest?.('button')) e.preventDefault(); });
  addEventListener('click', e => { if (e.target.closest?.('button')) field()?.blur(); }, true);
  addEventListener('keydown', e => { if (e.key === 'Enter') field()?.blur(); });

  // No magnifier, text selection or menu on a long press, except in a field.
  for (const type of ['contextmenu', 'selectstart']) addEventListener(type, e => { if (e.target.tagName !== 'INPUT') e.preventDefault(); });
  addEventListener('touchstart', e => { if (!e.target.closest?.('button, input, #list')) e.preventDefault(); }, { passive: false });
  fit();
})();

// Inside Telegram the game opens as a Mini App. No SDK: the page talks to Telegram with its plain events.
// Outside Telegram nothing happens.
(() => {
  const inside = /tgWebApp/.test(location.hash) || 'TelegramWebviewProxy' in window;

  function tell(type, data = {}) {
    const json = JSON.stringify(data);
    if (window.TelegramWebviewProxy) window.TelegramWebviewProxy.postEvent(type, json); // the phone apps
    else if (window.parent !== window) window.parent.postMessage(JSON.stringify({ eventType: type, eventData: data }), '*'); // the web app
  }

  if (inside) {
    tell('web_app_ready');
    tell('web_app_expand'); // the whole screen, not half of it
    tell('web_app_setup_swipe_behavior', { allow_vertical_swipe: false }); // a swipe down is a move in a card, not "close"
    tell('web_app_set_header_color', { color: '#f4d8c6' });
    tell('web_app_set_background_color', { color: '#f4d8c6' });
    tell('web_app_setup_closing_behavior', { need_confirmation: true }); // a run is not lost by accident
  }
})();

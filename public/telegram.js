// Phones: the screen keeps its full height when the keyboard opens (the game used to shrink to a sliver),
// and the field you type in is lifted above the keyboard. Long press shows no magnifier or menu.
(() => {
  const root = document.documentElement, vv = window.visualViewport, seen = () => (vv ? vv.height : window.innerHeight);
  const field = () => (/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName) ? document.activeElement : null);
  let full = 0, lift = 0;
  function fit() {
    const h = seen(), input = field();
    if (!input && h > 0) { full = Math.max(h, window.innerHeight); lift = 0; root.style.setProperty('--full', `${full}px`); }
    else if (input && full) {
      // Lift the whole card of the field (the field and the button under it) above the keyboard, but never past the top.
      const box = (input.closest('.ticket') ?? input).getBoundingClientRect(), now = lift;
      lift = Math.min(Math.max(0, box.bottom + now + 12 - h), Math.max(0, input.getBoundingClientRect().top + now - 70));
    }
    root.style.setProperty('--lift', `${lift}px`);
  }
  for (const target of [window, vv]) target?.addEventListener('resize', fit);
  vv?.addEventListener('scroll', () => { fit(); scrollTo(0, 0); });
  addEventListener('focusin', () => { for (const ms of [50, 350, 700]) setTimeout(fit, ms); }); // the keyboard takes a moment to slide up
  addEventListener('focusout', () => { for (const ms of [50, 350, 700]) setTimeout(fit, ms); });
  // A tap anywhere outside the field, and Enter, close the keyboard.
  addEventListener('pointerdown', e => { if (field() && e.target !== field() && !e.target.closest?.('button')) field().blur(); }, true);
  addEventListener('keydown', e => { if (e.key === 'Enter' && field()) field().blur(); });
  addEventListener('scroll', () => scrollTo(0, 0));
  // No magnifier, text selection or menu on long press (except in the field).
  addEventListener('contextmenu', e => { if (!field()) e.preventDefault(); });
  addEventListener('selectstart', e => { if (e.target.tagName !== 'INPUT') e.preventDefault(); });
  addEventListener('touchstart', e => { if (e.target.id === 'touch' || e.target.id === 'game') e.preventDefault(); }, { passive: false });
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

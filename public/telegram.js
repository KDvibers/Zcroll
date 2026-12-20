// Phones: the screen keeps its full height when the keyboard opens (the game used to shrink to a sliver),
// and the field you type in is lifted above the keyboard. Long press shows no magnifier or menu.
(() => {
  const root = document.documentElement, field = () => (/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName) ? document.activeElement : null);
  let full = 0, lift = 0;
  function fit() {
    const h = window.innerHeight, input = field();
    if (!input && h > 0) { full = h; lift = 0; root.style.setProperty('--full', `${h}px`); }
    else if (input && full) lift = Math.max(0, input.getBoundingClientRect().bottom + lift + 16 - h);
    root.style.setProperty('--lift', `${lift}px`);
  }
  addEventListener('resize', fit);
  addEventListener('focusin', () => setTimeout(fit, 350)); // the keyboard takes a moment to slide up
  addEventListener('focusout', () => setTimeout(fit, 350));
  addEventListener('keydown', e => { if (e.key === 'Enter' && field()) field().blur(); }); // Enter closes the keyboard
  addEventListener('scroll', () => scrollTo(0, 0)); // a focused field must not scroll the page away
  addEventListener('contextmenu', e => { if (!field()) e.preventDefault(); });
  addEventListener('selectstart', e => { if (!field()) e.preventDefault(); });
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

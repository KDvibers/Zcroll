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

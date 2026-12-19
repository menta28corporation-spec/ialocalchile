// Redirección externa compatible con CSP script-src 'self'
(function() {
  var target = "https://calendar.app.google/k1Hu8wGFyiWpxgQ6A";
  try {
    fetch("https://api.ialocalchile.cl/api/agendar-intent", {
      method: "POST",
      mode: "no-cors",
      keepalive: true
    });
  } catch (e) {}
  setTimeout(function() {
    window.location.replace(target);
  }, 150);
})();

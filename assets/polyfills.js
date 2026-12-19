// Polyfill tsParticles engine checkVersion (externalized for strict CSP script-src 'self')
if (typeof Object.prototype.checkVersion === 'undefined') {
  Object.defineProperty(Object.prototype, 'checkVersion', {
    value: function() { return true; },
    writable: true,
    configurable: true
  });
}

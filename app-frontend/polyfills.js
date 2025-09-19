// Advanced polyfills for browser globals in Node.js environment
(function() {
  'use strict';

  // Define self at the global level
  if (typeof self === 'undefined') {
    if (typeof globalThis !== 'undefined') {
      global.self = globalThis;
      self = globalThis;
    } else if (typeof global !== 'undefined') {
      global.self = global;
      self = global;
    } else {
      // Last resort
      (function() { return this; }()).self = (function() { return this; }());
    }
  }

  // Ensure self is properly accessible
  if (typeof self === 'undefined') {
    throw new Error('Unable to define self global');
  }

  // Define window if not exists
  if (typeof window === 'undefined') {
    global.window = self;
  }

  // Define other browser globals for SSR compatibility
  const browserGlobals = [
    'document', 'navigator', 'localStorage', 'sessionStorage',
    'location', 'history', 'fetch', 'XMLHttpRequest', 'WebSocket'
  ];

  browserGlobals.forEach(globalName => {
    if (typeof global[globalName] === 'undefined') {
      global[globalName] = undefined;
    }
  });

  // Handle potential self references in third-party libraries
  Object.defineProperty(global, 'self', {
    get: function() { return self; },
    set: function(value) { self = value; },
    configurable: true,
    enumerable: true
  });

})();

// Export empty object to satisfy module system
export default {};
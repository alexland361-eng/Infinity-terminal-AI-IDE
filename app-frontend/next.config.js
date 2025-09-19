/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'export', // Enable static export to avoid SSR issues
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
  eslint: {
    ignoreDuringBuilds: true, // Ignore ESLint errors during build for production
  },
  experimental: {
    serverComponentsExternalPackages: ['@genkit-ai/googleai', '@genkit-ai/next', 'firebase'],
  },
  // Disable static optimization for pages that use browser-specific APIs
  serverExternalPackages: ['bindings-python', 'ai-runtimes', 'electron', 'src'],
  // Force dynamic rendering
  generateEtags: false,
  webpack: (config, { isServer }) => {
    // Add global polyfills for browser globals
    config.resolve.fallback = {
      ...config.resolve.fallback,
      fs: false,
      net: false,
      tls: false,
      crypto: false,
      stream: false,
      url: false,
      zlib: false,
      http: false,
      https: false,
      assert: false,
      os: false,
      path: false,
      ws: false,
      'gpu.js': false,
      'fs-extra': false,
    };

    // Add global polyfills for both server and client
    const webpack = require('webpack');

    // Define global variables before other plugins
    config.plugins.push(
      new webpack.DefinePlugin({
        'global.self': 'globalThis',
        'self': 'globalThis',
        'global.window': 'globalThis',
        'window': 'globalThis',
        'global.localStorage': 'undefined',
        'localStorage': 'undefined',
        'global.navigator': 'undefined',
        'navigator': 'undefined',
        'global.document': 'undefined',
        'document': 'undefined',
        // Add more browser globals
        'global.location': 'undefined',
        'location': 'undefined',
        'global.history': 'undefined',
        'history': 'undefined',
        'global.fetch': 'undefined',
        'fetch': 'undefined',
        // Ensure self is properly defined
        'typeof self': JSON.stringify('object'),
        'self.globalThis': 'globalThis',
      }),
      new webpack.ProvidePlugin({
        self: 'globalThis',
        window: 'globalThis',
        global: 'globalThis',
      })
    );

    // Add a custom entry point to define globals
    if (!isServer) {
      const originalEntry = config.entry;
      config.entry = async () => {
        const entries = await originalEntry();
        // Add a polyfill entry
        const polyfillPath = require.resolve('./polyfills.js');
        if (typeof entries === 'object' && !Array.isArray(entries)) {
          Object.keys(entries).forEach(key => {
            if (Array.isArray(entries[key])) {
              entries[key].unshift(polyfillPath);
            } else if (typeof entries[key] === 'string') {
              entries[key] = [polyfillPath, entries[key]];
            }
          });
        } else if (Array.isArray(entries)) {
          entries.unshift(polyfillPath);
        } else if (typeof entries === 'string') {
          entries = [polyfillPath, entries];
        }
        return entries;
      };
    }


    // Handle problematic modules
    config.module.rules.push({
      test: /node_modules\/handlebars/,
      use: 'null-loader',
    });

    // Exclude problematic modules from frontend build
    config.module.rules.push({
      test: /ai-runtimes/,
      use: 'null-loader',
    });

    // For API routes, allow all server-side modules
    if (isServer) {
      // API routes can use all modules
      return config;
    }

    // For client-side builds, use mock implementations
    if (!isServer) {
      config.resolve.alias = {
        ...config.resolve.alias,
        '../ai-runtimes/model-manager': require.resolve('./mocks/ai-runtimes-model-manager.js'),
        '../electron-shell/src/core/audit-logger-manager': require.resolve('./mocks/audit-logger-manager.js'),
        '../../electron-shell/src/core/audit-logger-manager': require.resolve('./mocks/audit-logger-manager.js'),
      };
    }

    // Still exclude other problematic modules
    config.module.rules.push({
      test: /src\/core\/.*\.js$/,
      use: 'null-loader',
      exclude: /ai-manager\.js$|ai-debate-engine\.js$|api-key-manager\.js$/, // Allow specific files
    });

    config.module.rules.push({
      test: /bindings-python/,
      use: 'null-loader',
    });

    // Exclude problematic pages and components from SSR
    config.module.rules.push({
      test: /AICommandBuilder\.js$|AIDebateView\.js$|FileExplorer\.js$|WifiDefender\.js$|ProcessSandbox\.js$/,
      use: 'null-loader',
    });

    // Also exclude problematic pages
    config.module.rules.push({
      test: /pages\/(plugins|file-explorer|security-dashboard)\.js$/,
      use: 'null-loader',
    });

    // Exclude entire API directory from static export and client-side builds
    if (!isServer) {
      config.module.rules.push({
        test: /pages\/api/,
        use: 'null-loader',
      });

      // Also exclude problematic core modules that use browser globals
      config.module.rules.push({
        test: /bindings-python|ai-runtimes/,
        use: 'null-loader',
      });
    }

    // Handle browser-specific modules for SSR
    if (isServer) {
      // For server-side, provide empty mocks for browser APIs
      config.resolve.fallback = {
        ...config.resolve.fallback,
        'localStorage': false,
        'sessionStorage': false,
      };
    }

    // Ignore certain modules that don't work in browser
    config.externals.push({
      'utf-8-validate': 'commonjs utf-8-validate',
      'bufferutil': 'commonjs bufferutil',
    });

    return config;
  },
  env: {
    CUSTOM_KEY: process.env.CUSTOM_KEY,
  },
};

module.exports = nextConfig;

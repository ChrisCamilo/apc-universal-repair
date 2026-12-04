// Jest for the end-to-end tests (see ../.detoxrc.js): the *.e2e.ts files, one at a time on the one emulator, with
// Detox's setup, environment and reporter. Each file starts the API it pairs with itself (support/server.ts).
/** @type {import('jest').Config} */
module.exports = {
  rootDir: '..',
  testMatch: ['<rootDir>/e2e/**/*.e2e.ts'],
  testTimeout: 240000,
  maxWorkers: 1,
  globalSetup: 'detox/runners/jest/globalSetup',
  globalTeardown: 'detox/runners/jest/globalTeardown',
  reporters: ['detox/runners/jest/reporter'],
  testEnvironment: 'detox/runners/jest/testEnvironment',
  verbose: true,
};

module.exports = {
  testEnvironment: 'jsdom',
  extensionsToTreatAsEsm: ['.jsx'],
  transform: {
    '^.+\\.jsx?$': 'babel-jest',
  },
  testMatch: ['<rootDir>/src/**/*.test.jsx'],
  setupFilesAfterEnv: ['<rootDir>/src/test-setup.js'],
  clearMocks: true,
};

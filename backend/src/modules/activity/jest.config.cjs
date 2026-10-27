// Isolated configuration for activities; supports Nest 12 ESM and Prisma's .js imports.
module.exports = {
  rootDir: '../../..',
  testRegex: 'activity-dates.spec.ts$',
  extensionsToTreatAsEsm: ['.ts'],
  transform: {
    '^.+\\.ts$': ['ts-jest', {
      useESM: true,
      tsconfig: {
        rootDir: '.',
        module: 'ESNext',
        moduleResolution: 'bundler',
        isolatedModules: true,
      },
    }],
  },
  moduleNameMapper: { '^(\\.{1,2}/.*)\\.js$': '$1' },
  testEnvironment: 'node',
};

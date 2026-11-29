/** @type {import('jest').Config} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/__tests__'],
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json'],
  transform: {
    '^.+\\.tsx?$': [
      'ts-jest',
      {
        tsconfig: {
          jsx: 'react',
          esModuleInterop: true,
          resolveJsonModule: true,
          module: 'commonjs',
          target: 'es2020',
          strict: true,
          skipLibCheck: true,
          types: ['jest'],
        },
      },
    ],
  },
};

import nextJest from "next/jest.js";

const createJestConfig = nextJest({
  dir: "./",
});

const config = {
  testEnvironment: "node",
  clearMocks: true,
  collectCoverageFrom: [
    "validators/**/*.ts",
    "services/**/*.ts",
    "app/api/**/*.ts",
    "security/**/*.ts",
  ],
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/$1",
  },
};

export default createJestConfig(config);

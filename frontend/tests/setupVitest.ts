import "@testing-library/jest-dom/vitest";
import { vi } from "vitest";
import { TEST_API_URL } from "./env";

// src/api/client.ts reads this at import time; setup files run before each test file's imports.
vi.stubEnv("VITE_API_URL", TEST_API_URL);

import { defineConfig, devices } from "@playwright/test";

export const DEMO_URL = "http://127.0.0.1:3101";
export const LIVE_URL = "http://127.0.0.1:3102";
export const STATIC_URL = "http://127.0.0.1:3103/styleme_ai/";
export const MOCK_URL = "http://127.0.0.1:3199";

const start = (port: number) => `npx next start -H 127.0.0.1 -p ${port}`;

// 執行前需先 npm run build:static，再 npm run build。
export default defineConfig({
  testDir: "tests/e2e",
  workers: 1, // live 模式同一來源一次只處理一件
  reporter: "list",
  projects: [
    { name: "phone-360", use: { ...devices["Galaxy S9+"], viewport: { width: 360, height: 740 } } },
    { name: "iphone", use: { ...devices["iPhone 14"] } },
    { name: "ipad", use: { ...devices["iPad (gen 7)"], viewport: { width: 768, height: 1024 } } },
    { name: "ipad-landscape", use: { ...devices["iPad (gen 7) landscape"] } },
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } } },
  ],
  webServer: [
    { command: "node tests/e2e/mock-provider.mjs", url: `${MOCK_URL}/control` },
    { command: "node tests/e2e/static-server.mjs", url: STATIC_URL },
    { command: start(3101), url: DEMO_URL, env: { APP_MODE: "demo" } },
    {
      command: start(3102),
      url: LIVE_URL,
      env: {
        APP_MODE: "live", AI_PROVIDER: "openai", OPENAI_API_KEY: "e2e-placeholder", OPENAI_MODEL: "e2e-model",
        OPENAI_BASE_URL: MOCK_URL, AI_PROVIDER_DISPLAY_NAME: "測試用假 AI", AI_PROVIDER_PRIVACY_URL: "https://example.com/privacy",
        ANALYSIS_RATE_LIMIT: "1000",
      },
    },
  ],
});

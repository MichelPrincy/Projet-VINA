import {defineConfig} from '@playwright/test';
export default defineConfig({
  testDir:'./tests', timeout:30000, workers:1, fullyParallel:false,
  use:{baseURL:'http://127.0.0.1:3100', browserName:'chromium', channel:process.env.PLAYWRIGHT_CHANNEL || 'msedge', trace:'retain-on-failure'},
  projects:[{name:'desktop',use:{viewport:{width:1280,height:900}}},{name:'mobile',use:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}}],
  webServer:{command:'npm run dev -- --host 127.0.0.1 --port 3100 --strictPort',url:'http://127.0.0.1:3100',reuseExistingServer:!process.env.CI,timeout:60000},
});

import {defineConfig} from '@playwright/test'
export default defineConfig({testDir:'../e2e',workers:3,timeout:42000,use:{channel:'chrome',baseURL:'http://127.0.0.1:5199',screenshot:'only-on-failure',actionTimeout:6500},outputDir:'wi-source-results',reporter:'list'})

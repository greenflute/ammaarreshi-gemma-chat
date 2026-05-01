import { app } from 'electron'
import { join } from 'path'
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'fs'
import type { AppConfig } from '../shared/types'

const CONFIG_DIR = join(app.getPath('home'), '.config', 'gemma-chat')
const CONFIG_FILE = join(CONFIG_DIR, 'config.json')

const DEFAULT_CONFIG: AppConfig = {
  model: 'mlx-community/gemma-4-e4b-it-4bit',
  backend: 'mlx',
  setupComplete: false
}

export function loadConfig(): AppConfig {
  try {
    if (existsSync(CONFIG_FILE)) {
      const data = readFileSync(CONFIG_FILE, 'utf-8')
      return { ...DEFAULT_CONFIG, ...JSON.parse(data) }
    }
  } catch (err) {
    console.error('Failed to load config:', err)
  }
  return DEFAULT_CONFIG
}

export function saveConfig(config: AppConfig): void {
  try {
    if (!existsSync(CONFIG_DIR)) {
      mkdirSync(CONFIG_DIR, { recursive: true })
    }
    writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2), 'utf-8')
  } catch (err) {
    console.error('Failed to save config:', err)
  }
}

import { ElectronAPI } from '@electron-toolkit/preload'
import type { ApiRh } from './tipos'

declare global {
  interface Window {
    electron: ElectronAPI
    api: ApiRh
  }
}

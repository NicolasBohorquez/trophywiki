import "./index.css"
import { mount } from "@/mount"

declare global {
  interface Window {
    TrophyWiki: { init: typeof mount }
  }
}

window.TrophyWiki = { init: mount }

import * as React from "react"
import { createRoot } from "react-dom/client"

import { componentRegistry } from "@/registry"
// Compiled CSS as a string, injected into each widget's own Shadow DOM.
// Not a `<link>`/global stylesheet: Bootstrap/Tweeki utility classes like
// `.text-primary` or `.border` share names with Tailwind's and carry
// `!important`, so plain class-scoping (`.trophy-root`) isn't enough to
// stop them winning. Shadow DOM gives true two-way style isolation instead.
import cssText from "./index.css?inline"

const WIDGET_SELECTOR = ".trophy-widget[data-component]"
const MOUNTED_FLAG = "trophyMounted"

function readData(sourceId: string | null): unknown {
  if (!sourceId) return null
  const el = document.getElementById(sourceId)
  if (!el || !el.textContent) return null
  // Belt-and-suspenders: authors are told to add style="display:none" too
  // (so the raw JSON stays hidden even if this script never runs), but
  // hide it here as well in case that was forgotten.
  el.style.display = "none"
  try {
    return JSON.parse(el.textContent)
  } catch (error) {
    console.error(`[trophy-wiki] invalid JSON in #${sourceId}`, error)
    return null
  }
}

function mountWidget(el: HTMLElement): void {
  if (el.dataset[MOUNTED_FLAG] === "1") return

  const componentName = el.dataset.component ?? ""
  const render = componentRegistry[componentName]
  if (!render) {
    console.warn(`[trophy-wiki] unknown data-component "${componentName}"`)
    return
  }

  const data = readData(el.dataset.source ?? null)
  el.dataset[MOUNTED_FLAG] = "1"

  const shadow = el.attachShadow({ mode: "open" })

  const style = document.createElement("style")
  style.textContent = cssText
  shadow.appendChild(style)

  const mountPoint = document.createElement("div")
  mountPoint.className = "trophy-root"
  shadow.appendChild(mountPoint)

  const root = createRoot(mountPoint)
  root.render(React.createElement(React.StrictMode, null, render(data)))
}

/**
 * Scans `root` (a full page or the container MediaWiki's
 * `wikipage.content` hook hands us) for widget markers and mounts the
 * matching Trophy component into each one, inside its own Shadow DOM. Safe
 * to call repeatedly — every element is mounted at most once.
 */
export function mount(root: ParentNode = document): void {
  const elements = root.querySelectorAll<HTMLElement>(WIDGET_SELECTOR)
  elements.forEach(mountWidget)
}

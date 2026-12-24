import * as React from "react"
import { createRoot } from "react-dom/client"

import { componentRegistry } from "@/registry"

const WIDGET_SELECTOR = ".trophy-widget[data-component]"
const MOUNTED_FLAG = "trophyMounted"

function readData(sourceId: string | null): unknown {
  if (!sourceId) return null
  const el = document.getElementById(sourceId)
  if (!el || !el.textContent) return null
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
  el.classList.add("trophy-root")
  el.dataset[MOUNTED_FLAG] = "1"

  const root = createRoot(el)
  root.render(React.createElement(React.StrictMode, null, render(data)))
}

/**
 * Scans `root` (a full page or the container MediaWiki's
 * `wikipage.content` hook hands us) for widget markers and mounts the
 * matching Trophy component into each one. Safe to call repeatedly — every
 * element is mounted at most once.
 */
export function mount(root: ParentNode = document): void {
  const elements = root.querySelectorAll<HTMLElement>(WIDGET_SELECTOR)
  elements.forEach(mountWidget)
}

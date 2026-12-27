<script setup lang="ts">
import { ref, watch } from 'vue'
import { RouterView, useRoute } from 'vue-router'
import { useHead } from '@unhead/vue'
import { ArrowUpRight, Menu, X } from 'lucide-vue-next'
import { DEFAULT_TITLE, DEFAULT_DESC } from './router'

const route = useRoute()
const BASE_URL = 'https://blitedb.com'
const mobileMenuOpen = ref(false)

const STUDIO_VERSION = '5.5.0'
const STUDIO_BASE = `https://github.com/EntglDb/BLite/releases/download/studio-v${STUDIO_VERSION}`
const studioDownloads = [
  { label: 'Windows MSI', url: `${STUDIO_BASE}/BLite.Studio-${STUDIO_VERSION}-win-x64.msi` },
  { label: 'Windows portable', url: `${STUDIO_BASE}/BLite.Studio-${STUDIO_VERSION}-win-x64-portable.zip` },
  { label: 'Linux .deb', url: `${STUDIO_BASE}/blite-studio_${STUDIO_VERSION}_amd64.deb` },
  { label: 'Linux tar.gz', url: `${STUDIO_BASE}/BLite.Studio-${STUDIO_VERSION}-linux-x64.tar.gz` },
  { label: 'macOS Apple silicon', url: `${STUDIO_BASE}/BLite.Studio-${STUDIO_VERSION}-osx-arm64.dmg` },
  { label: 'macOS Intel', url: `${STUDIO_BASE}/BLite.Studio-${STUDIO_VERSION}-osx-x64.dmg` },
]

watch(() => route.path, () => { mobileMenuOpen.value = false })

// useHead is reactive: vite-ssg bakes the correct title/description into the
// static HTML for each route at build time; on the client it stays reactive.
useHead(() => {
  const meta = route.meta as { title?: string; description?: string }
  const title = meta.title ?? DEFAULT_TITLE
  const description = meta.description ?? DEFAULT_DESC
  const url = `${BASE_URL}${route.path}`
  return {
    title,
    meta: [
      { name: 'description', content: description },
      { property: 'og:title', content: title },
      { property: 'og:description', content: description },
      { property: 'og:url', content: url },
      { name: 'twitter:title', content: title },
      { name: 'twitter:description', content: description },
    ],
    link: [
      { rel: 'canonical', href: url },
    ],
  }
})
</script>

<template>
  <div class="app-layout">
    <header class="main-header glass-panel">
      <div class="container header-content">
        <router-link to="/" class="logo-link">
          <img src="/mark.svg" alt="" class="logo-img" width="40" height="13" />
          <span class="logo-text">BLite</span>
        </router-link>
        <nav class="desktop-nav">
          <router-link to="/">Home</router-link>
          <router-link to="/docs">Docs</router-link>
          <router-link to="/server">Server</router-link>
          <router-link to="/studio">Studio</router-link>
          <router-link to="/vscode">VS Code</router-link>
          <router-link to="/comparisons">Comparisons</router-link>
          <a href="https://github.com/EntglDb/BLite" target="_blank" rel="noopener" class="github-link">GitHub <ArrowUpRight :size="14" :stroke-width="1.5" /></a>
        </nav>
        <button class="hamburger" @click="mobileMenuOpen = !mobileMenuOpen" :aria-expanded="mobileMenuOpen" aria-label="Menu">
          <X v-if="mobileMenuOpen" :size="20" :stroke-width="1.5" />
          <Menu v-else :size="20" :stroke-width="1.5" />
        </button>
      </div>
    </header>

    <div class="mobile-nav" :class="{ open: mobileMenuOpen }">
      <nav>
        <router-link to="/">Home</router-link>
        <router-link to="/docs">Docs</router-link>
        <router-link to="/server">Server</router-link>
        <router-link to="/studio">Studio</router-link>
        <router-link to="/vscode">VS Code</router-link>
        <router-link to="/comparisons">Comparisons</router-link>
        <a href="https://github.com/EntglDb/BLite" target="_blank" rel="noopener">GitHub</a>
      </nav>
    </div>
    <div v-if="mobileMenuOpen" class="mobile-nav-overlay" @click="mobileMenuOpen = false"></div>

    <main>
      <RouterView v-slot="{ Component }">
        <transition name="fade" mode="out-in">
          <component :is="Component" />
        </transition>
      </RouterView>
    </main>

    <footer class="main-footer">
      <div class="container footer-inner">
        <div class="footer-col">
          <span class="logo-text">BLite</span>
          <p class="tagline">Sky is Blite, no clouds today</p>
          <p class="footer-meta">MIT licensed · © 2026 BLite Project</p>
        </div>
        <div class="footer-col">
          <p class="footer-dl-title">BLite Studio {{ STUDIO_VERSION }}</p>
          <div class="footer-dl-links">
            <a v-for="d in studioDownloads" :key="d.label" :href="d.url">{{ d.label }}</a>
          </div>
        </div>
        <div class="footer-col">
          <p class="footer-dl-title">Project</p>
          <div class="footer-dl-links">
            <a href="https://github.com/EntglDb/BLite" target="_blank" rel="noopener">GitHub</a>
            <a href="https://www.nuget.org/packages/BLite" target="_blank" rel="noopener">NuGet</a>
            <a href="https://marketplace.visualstudio.com/items?itemName=EntglDb.blite" target="_blank" rel="noopener">VS Code extension</a>
            <a href="https://github.com/EntglDb/BLite/blob/main/CHANGELOG.md" target="_blank" rel="noopener">Changelog</a>
          </div>
        </div>
      </div>
    </footer>
  </div>
</template>

<style scoped>
.app-layout {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.main-header {
  position: fixed;
  top: 0;
  width: 100%;
  height: var(--header-height);
  z-index: 100;
  background: var(--bg-primary);
  border-bottom: 1px solid var(--hairline);
}

.header-content {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 100%;
}

.logo-link {
  display: flex;
  align-items: center;
  gap: 10px;
}

.logo-img {
  width: 40px;
  height: 13px;
}

.logo-text {
  font-family: var(--font-mono);
  font-weight: 500;
  font-size: 17px;
  color: var(--text-primary);
}

.desktop-nav {
  display: flex;
  align-items: center;
  gap: 28px;
}

.desktop-nav a {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 14px;
  color: var(--text-secondary);
}

.desktop-nav a:hover,
.desktop-nav a.router-link-active {
  color: var(--text-primary);
}

.hamburger {
  display: none;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  background: transparent;
  border: 1px solid var(--hairline);
  border-radius: 8px;
  color: var(--text-primary);
  cursor: pointer;
}

.mobile-nav {
  display: none;
  position: fixed;
  top: var(--header-height);
  left: 0;
  width: 100%;
  background: var(--bg-primary);
  border-bottom: 1px solid var(--hairline);
  z-index: 99;
  opacity: 0;
  transform: translateY(-8px);
  pointer-events: none;
  transition: opacity 180ms var(--ease), transform 180ms var(--ease);
}

.mobile-nav.open {
  opacity: 1;
  transform: none;
  pointer-events: auto;
}

.mobile-nav nav {
  display: flex;
  flex-direction: column;
  padding: 8px 0 16px;
}

.mobile-nav nav a {
  padding: 12px 20px;
  font-size: 15px;
  color: var(--text-secondary);
}

.mobile-nav nav a.router-link-active { color: var(--text-primary); }

.mobile-nav-overlay {
  position: fixed;
  inset: 0;
  top: var(--header-height);
  z-index: 98;
}

main {
  padding-top: var(--header-height);
  flex: 1;
}

.main-footer {
  border-top: 1px solid var(--hairline);
  padding: 48px 0 64px;
  margin-top: 96px;
  font-size: 14px;
  color: var(--text-muted);
}

.footer-inner {
  display: grid;
  grid-template-columns: 1.2fr 1.5fr 1fr;
  gap: 40px;
}

.footer-col {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.tagline { color: var(--text-secondary); }

.footer-meta {
  font-family: var(--font-mono);
  font-size: 12px;
}

.footer-dl-title {
  color: var(--text-secondary);
  font-weight: 500;
}

.footer-dl-links {
  display: grid;
  grid-template-columns: repeat(2, max-content);
  column-gap: 24px;
  row-gap: 6px;
}

.footer-col:last-child .footer-dl-links { grid-template-columns: max-content; }

.footer-dl-links a:hover { color: var(--text-primary); }

@media (max-width: 768px) {
  .desktop-nav { display: none; }
  .hamburger { display: inline-flex; }
  .mobile-nav { display: block; }
  .footer-inner { grid-template-columns: 1fr; gap: 32px; }
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 200ms var(--ease);
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>

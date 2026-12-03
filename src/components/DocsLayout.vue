<script setup lang="ts">
import { ref, watch } from 'vue'
import { RouterView, useRoute } from 'vue-router'
import { PanelLeft } from 'lucide-vue-next'

export interface NavGroup {
  offset: string
  label: string
  items: { path: string; label: string }[]
}

defineProps<{ title: string; note?: string; groups: NavGroup[] }>()

const route = useRoute()
const sidebarOpen = ref(false)
watch(() => route.path, () => { sidebarOpen.value = false })
</script>

<template>
  <div class="docs-layout">
    <div v-if="sidebarOpen" class="sidebar-overlay" @click="sidebarOpen = false"></div>

    <aside class="docs-sidebar" :class="{ open: sidebarOpen }">
      <div class="sidebar-header">
        <span class="sidebar-title">{{ title }}</span>
        <span v-if="note" class="offset">{{ note }}</span>
      </div>
      <nav class="sidebar-nav">
        <div v-for="g in groups" :key="g.label" class="nav-group">
          <div class="nav-group-label">
            <span class="offset">{{ g.offset }}</span>
            <span>{{ g.label }}</span>
          </div>
          <router-link
            v-for="item in g.items"
            :key="item.path"
            :to="item.path"
            class="nav-item"
            :class="{ active: route.path === item.path }"
          >{{ item.label }}</router-link>
        </div>
      </nav>
    </aside>

    <main class="docs-content">
      <button class="sidebar-toggle" @click="sidebarOpen = !sidebarOpen" :aria-expanded="sidebarOpen">
        <PanelLeft :size="16" :stroke-width="1.5" />
        Contents
      </button>
      <RouterView />
    </main>
  </div>
</template>

<style scoped>
.docs-layout {
  display: flex;
  max-width: 1440px;
  margin: 0 auto;
  min-height: calc(100vh - var(--header-height));
}

.docs-sidebar {
  flex: 0 0 256px;
  position: sticky;
  top: var(--header-height);
  height: calc(100vh - var(--header-height));
  overflow-y: auto;
  padding: 32px 16px 48px 24px;
  border-right: 1px solid var(--hairline);
  background: var(--bg-primary);
}

.sidebar-header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding: 0 8px 8px;
}

.sidebar-title {
  font-size: 15px;
  font-weight: 500;
  color: var(--text-primary);
}

.nav-group {
  margin-top: 24px;
}

.nav-group-label {
  display: flex;
  gap: 8px;
  align-items: baseline;
  padding: 0 8px;
  margin-bottom: 8px;
  font-size: 13px;
  color: var(--text-muted);
}

.nav-item {
  display: flex;
  align-items: center;
  height: 32px;
  padding: 0 8px;
  margin-bottom: 2px;
  border-radius: 6px;
  font-size: 14px;
  color: var(--text-secondary);
  transition: background-color 150ms var(--ease), color 150ms var(--ease);
}

.nav-item:hover {
  color: var(--text-primary);
  background: var(--bg-card);
}

.nav-item.active {
  color: var(--text-primary);
  background: var(--bg-raised);
  box-shadow: inset 2px 0 0 var(--blite-red-ink);
}

.docs-content {
  flex: 1;
  min-width: 0;
  padding: 48px 56px 64px;
}

.sidebar-toggle {
  display: none;
  align-items: center;
  gap: 8px;
  height: 36px;
  padding: 0 12px;
  margin-bottom: 24px;
  background: var(--bg-raised);
  border: 1px solid var(--hairline);
  border-radius: 8px;
  color: var(--text-primary);
  font-family: var(--font-sans);
  font-size: 14px;
  cursor: pointer;
}

.sidebar-overlay {
  display: none;
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  z-index: 49;
}

@media (max-width: 1024px) {
  .docs-sidebar {
    position: fixed;
    left: 0;
    z-index: 50;
    width: 280px;
    transform: translateX(-100%);
    transition: transform 220ms var(--ease);
  }

  .docs-sidebar.open { transform: none; }
  .sidebar-toggle { display: inline-flex; }
  .sidebar-overlay { display: block; }
  .docs-content { padding: 24px 20px 48px; }
}
</style>

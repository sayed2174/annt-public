import { create } from 'zustand'
import { persist } from 'zustand/middleware'

type SidebarPanel = 'explorer' | 'search' | 'git' | 'chat' | 'settings' | 'theme-studio' | 'porting-studio' | 'ppt-maker' | 'agent-prep' | 'resume-forger' | 'sheet-maker' | 'serverless-dev-agent' | 'islamic-ai' | 'llm-proxy'
type AIPosition = 'right' | 'bottom'

interface UIState {
  sidebarPanel: SidebarPanel
  sidebarVisible: boolean
  bottomPanelVisible: boolean
  rightPanelVisible: boolean
  bottomPanelTab: 'terminal' | 'output' | 'problems' | 'agent-memory' | 'agent-dashboard' | 'agent-tool-logs' | 'agent-tree' | 'activity-timeline'
  commandPaletteOpen: boolean
  aiPanelPosition: AIPosition
  authModalOpen: boolean

  setSidebarPanel: (panel: SidebarPanel) => void
  toggleSidebar: () => void
  toggleBottomPanel: () => void
  toggleRightPanel: () => void
  setBottomPanelTab: (tab: 'terminal' | 'output' | 'problems' | 'agent-memory' | 'agent-dashboard' | 'agent-tool-logs' | 'agent-tree' | 'activity-timeline') => void
  toggleCommandPalette: () => void
  setCommandPaletteOpen: (open: boolean) => void
  setAIPanelPosition: (pos: AIPosition) => void
  toggleAIPanelPosition: () => void
  setAuthModalOpen: (open: boolean) => void
}

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      sidebarPanel: 'yt-recommender',
      sidebarVisible: true,
      bottomPanelVisible: true,
      rightPanelVisible: true,
      bottomPanelTab: 'terminal',
      commandPaletteOpen: false,
      aiPanelPosition: 'right',
      authModalOpen: false,

      setSidebarPanel: (panel) => set(s => {
        // If same panel clicked and sidebar is visible → hide sidebar
        // If same panel clicked and sidebar is hidden → show sidebar
        // If different panel clicked → show sidebar and switch panel
        if (s.sidebarPanel === panel && s.sidebarVisible) {
          return { sidebarVisible: false }
        }
        return { sidebarPanel: panel, sidebarVisible: true }
      }),

      toggleSidebar: () => set(s => ({ sidebarVisible: !s.sidebarVisible })),
      toggleBottomPanel: () => set(s => ({ bottomPanelVisible: !s.bottomPanelVisible })),
      toggleRightPanel: () => set(s => ({ rightPanelVisible: !s.rightPanelVisible })),
      setBottomPanelTab: (tab) => set({ bottomPanelTab: tab, bottomPanelVisible: true }),
      toggleCommandPalette: () => set(s => ({ commandPaletteOpen: !s.commandPaletteOpen })),
      setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
      setAIPanelPosition: (pos) => set({ aiPanelPosition: pos }),
      toggleAIPanelPosition: () => set(s => ({ aiPanelPosition: s.aiPanelPosition === 'right' ? 'bottom' : 'right' })),
      setAuthModalOpen: (open) => set({ authModalOpen: open }),
    }),
    {
      name: 'nexus-ui-state',
      partialize: (s) => ({
        sidebarPanel: s.sidebarPanel,
        sidebarVisible: s.sidebarVisible,
        bottomPanelVisible: s.bottomPanelVisible,
        rightPanelVisible: s.rightPanelVisible,
        aiPanelPosition: s.aiPanelPosition,
      }),
    }
  )
)

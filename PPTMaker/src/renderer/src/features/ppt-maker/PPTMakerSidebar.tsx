/**
 * 🎨 PPT Maker Sidebar - Sidebar component for presentation list and creation
 * Production Grade Component
 */

import React, { useEffect } from 'react'
import { Presentation, Plus, Download, Trash2, History } from 'lucide-react'
import { usePPTMakerStore } from '../../stores/pptMakerStore'
import { useEditorStore } from '../../stores/editorStore'
import { showToast } from '../../utils/toast'

export function PPTMakerSidebar() {
  const { 
    myPresentations, 
    loadMyPresentations, 
    loadPresentation, 
    deletePresentation, 
    resetPresentation,
    downloadPresentation 
  } = usePPTMakerStore()

  const { addTab } = useEditorStore()

  useEffect(() => {
    loadMyPresentations()
  }, [loadMyPresentations])

  const handleCreateNew = () => {
    resetPresentation()
    addTab({
      path: 'ppt-maker',
      name: 'PPT Maker',
      extension: 'pptjson',
      content: '',
      language: 'json'
    })
  }

  const handleOpenPresentation = async (pptId: string, title: string) => {
    try {
      await loadPresentation(pptId)
      addTab({
        path: `ppt-maker-${pptId}`,
        name: title || 'Presentation',
        extension: 'pptjson',
        content: '',
        language: 'json'
      })
    } catch (e) {
      showToast('Failed to open presentation', 'error')
    }
  }

  return (
    <div className="ppt-maker-sidebar flex flex-col h-full bg-[#0d1117] text-white">
      <div className="sidebar__header px-4 py-3 border-b border-white/10 flex items-center gap-2">
        <Presentation size={16} className="text-orange-400" />
        <span className="font-semibold text-sm">PPT Maker</span>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {/* Create Buttons */}
        <div className="space-y-2">
          <button 
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm font-medium bg-blue-600 hover:bg-blue-700 text-white transition-colors"
            onClick={handleCreateNew}
          >
            <Plus size={16} /> New Presentation
          </button>
        </div>

        {/* History / My Presentations */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 px-1 text-xs font-semibold text-gray-400 uppercase tracking-wider">
            <History size={12} />
            <span>My Presentations</span>
          </div>

          {myPresentations.length === 0 ? (
            <div className="text-center py-6 text-xs text-gray-500">
              No presentations found. Click "New Presentation" to start.
            </div>
          ) : (
            <div className="space-y-2">
              {myPresentations.map((ppt) => (
                <div 
                  key={ppt.id}
                  onClick={() => handleOpenPresentation(ppt.id, ppt.title)}
                  className="p-3 rounded-lg border border-gray-800 bg-gray-900/50 hover:border-blue-500/50 cursor-pointer transition-all flex flex-col gap-2 group"
                >
                  <div className="flex justify-between items-start min-w-0">
                    <div className="min-w-0 flex-1 pr-2">
                      <h4 className="text-xs font-medium truncate text-gray-200 group-hover:text-blue-400">
                        {ppt.title || 'Untitled'}
                      </h4>
                      <p className="text-[10px] text-gray-500 truncate mt-0.5">
                        {new Date(ppt.created_at).toLocaleDateString()}
                      </p>
                    </div>
                    <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-blue-500/10 text-blue-400 font-semibold shrink-0">
                      {ppt.slide_count} slides
                    </span>
                  </div>

                  <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        downloadPresentation(ppt.id, ppt.filename)
                      }}
                      className="flex-1 flex items-center justify-center gap-1 py-1 rounded bg-green-500/10 text-green-400 hover:bg-green-500/20 text-[10px] font-medium"
                    >
                      <Download size={10} /> Download
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        if (confirm('Delete this presentation?')) {
                          deletePresentation(ppt.id)
                        }
                      }}
                      className="p-1 rounded bg-red-500/10 text-red-400 hover:bg-red-500/20"
                    >
                      <Trash2 size={10} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
export default PPTMakerSidebar

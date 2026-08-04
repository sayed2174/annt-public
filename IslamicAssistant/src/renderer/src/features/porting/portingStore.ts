/**
 * 🚀 Serverless Code Porting Store
 * Manages migration state, batch ZIP porting, progress tracking, and history.
 */

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import {
  streamCodePorting,
  validateMigration,
  portBatchProjectZip,
  type PortingRequest,
  type MigrationValidationResult,
  type BatchPortingResult,
} from '../ai-chat/serverless/serverlessPortingEngine'
import { showToast } from '../../utils/toast'

export interface MigrationHistoryItem {
  id: string
  source_lang: string
  target_lang: string
  framework_from?: string
  framework_to?: string
  total_files: number
  created_at: string
  status: 'completed' | 'failed'
  download_url?: string
}

interface PortingState {
  isMigrating: boolean
  currentPhase: string
  progressPct: number
  statusMessage: string
  convertedCode: string
  migrationNotes: string[]
  validationResult: MigrationValidationResult | null
  history: MigrationHistoryItem[]

  startSingleFilePorting: (req: PortingRequest) => Promise<string>
  startBatchZipPorting: (zipFile: File, sourceFlavor: string, targetFlavor: string, options?: any) => Promise<BatchPortingResult | null>
  validateCode: (original: string, migrated: string, sourceLang: string, targetLang: string) => Promise<MigrationValidationResult>
  clearHistory: () => void
}

export const usePortingStore = create<PortingState>()(
  persist(
    (set, get) => ({
      isMigrating: false,
      currentPhase: 'idle',
      progressPct: 0,
      statusMessage: '',
      convertedCode: '',
      migrationNotes: [],
      validationResult: null,
      history: [],

      startSingleFilePorting: async (req) => {
        set({
          isMigrating: true,
          currentPhase: 'analysis',
          progressPct: 10,
          statusMessage: 'Starting single-file migration…',
          convertedCode: '',
          migrationNotes: [],
        })

        let finalCode = ''
        try {
          for await (const event of streamCodePorting(req)) {
            set({
              currentPhase: event.phase,
              progressPct: event.progress_pct,
              statusMessage: event.message,
              ...(event.converted_code ? { convertedCode: event.converted_code } : {}),
              ...(event.migration_notes ? { migrationNotes: event.migration_notes } : {}),
            })
            if (event.converted_code) finalCode = event.converted_code
          }

          // Add to history
          const newItem: MigrationHistoryItem = {
            id: `mig-${Date.now()}`,
            source_lang: req.source_lang,
            target_lang: req.target_lang,
            framework_from: req.framework_from,
            framework_to: req.framework_to,
            total_files: 1,
            created_at: new Date().toISOString(),
            status: 'completed',
          }
          set(s => ({ history: [newItem, ...s.history], isMigrating: false }))
          showToast('Code porting completed!', 'success')
          return finalCode
        } catch (err: any) {
          set({ isMigrating: false, statusMessage: `Failed: ${err.message}` })
          showToast(`Porting error: ${err.message}`, 'error')
          return ''
        }
      },

      startBatchZipPorting: async (zipFile, sourceFlavor, targetFlavor, options = {}) => {
        set({
          isMigrating: true,
          currentPhase: 'analysis',
          progressPct: 10,
          statusMessage: `Unpacking ${zipFile.name}…`,
        })

        try {
          const result = await portBatchProjectZip(
            zipFile,
            sourceFlavor,
            targetFlavor,
            options,
            (pct: number, msg: string) => set({ progressPct: pct, statusMessage: msg })
          )

          const newItem: MigrationHistoryItem = {
            id: `mig-zip-${Date.now()}`,
            source_lang: sourceFlavor,
            target_lang: targetFlavor,
            total_files: result.total_files,
            created_at: new Date().toISOString(),
            status: 'completed',
          }
          set(s => ({ history: [newItem, ...s.history], isMigrating: false, progressPct: 100, statusMessage: 'Batch project porting finished!' }))
          showToast(`Project ported successfully! (${result.ported_files}/${result.total_files} files)`, 'success')
          return result
        } catch (err: any) {
          set({ isMigrating: false, statusMessage: `Batch porting failed: ${err.message}` })
          showToast(`Project porting failed: ${err.message}`, 'error')
          return null
        }
      },

      validateCode: async (original, migrated, sourceLang, targetLang) => {
        const res = await validateMigration(original, migrated, sourceLang, targetLang)
        set({ validationResult: res })
        return res
      },

      clearHistory: () => set({ history: [] }),
    }),
    {
      name: 'awms-porting-store',
    }
  )
)

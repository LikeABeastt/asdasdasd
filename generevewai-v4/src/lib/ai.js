/**
 * ai.js — client-side wrapper for Netlify Functions
 * Never puts the API key in the browser.
 * All calls go to /.netlify/functions/generate or /extract
 */

async function callFunction(fnName, payload) {
  const res = await fetch(`/.netlify/functions/${fnName}`, {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify(payload),
  })

  const data = await res.json().catch(() => ({ error: `HTTP ${res.status}` }))

  if (!res.ok || !data.success) {
    throw new Error(data.error || `Request failed (${res.status})`)
  }
  return data.data
}

// ── Text extraction (replaces Firebase Storage) ──────────────────────────
export async function extractFileText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload  = async (e) => {
      try {
        const base64   = e.target.result.split(',')[1]
        const fileType = getFileType(file.name)
        const data     = await callFunction('extract', {
          fileBase64: base64,
          fileType,
          fileName: file.name,
        })
        resolve({ text: data.text, wordCount: data.wordCount, charCount: data.charCount })
      } catch (err) { reject(err) }
    }
    reader.onerror = () => reject(new Error('Could not read file'))
    reader.readAsDataURL(file)
  })
}

function getFileType(fileName) {
  const ext = fileName.split('.').pop().toLowerCase()
  const map  = { pdf: 'pdf', docx: 'docx', doc: 'docx', pptx: 'pptx', ppt: 'pptx', txt: 'txt' }
  return map[ext] || 'txt'
}

// ── AI generation wrappers ────────────────────────────────────────────────
export const generateReviewer = (text, opts = {}) =>
  callFunction('generate', { type: 'reviewer', text, ...opts })

export const generateFlashcards = (text, opts = {}) =>
  callFunction('generate', { type: 'flashcards', text, count: 12, ...opts })

export const generateQuiz = (text, opts = {}) =>
  callFunction('generate', { type: 'quiz', text, count: 10, difficulty: 'medium', ...opts })

export const generateMockExam = (text, opts = {}) =>
  callFunction('generate', { type: 'mockexam', text, count: 25, difficulty: 'mixed', ...opts })

export const generateStudyPlan = (text, opts = {}) =>
  callFunction('generate', { type: 'studyplan', text, ...opts })

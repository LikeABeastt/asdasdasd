/**
 * extract.js — Netlify Function
 * Receives a file (base64 encoded), extracts plain text from it,
 * then returns the text to the client to save in Firestore.
 *
 * Supported: PDF, DOCX, PPTX, TXT
 * No Firebase Storage needed — text only goes to Firestore.
 */

const MAX_CHARS = 40000   // ~10k tokens — enough for any student notes

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 200,
      headers: corsHeaders(),
      body: '',
    }
  }

  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers: corsHeaders(), body: 'Method Not Allowed' }
  }

  let body
  try {
    body = JSON.parse(event.body)
  } catch {
    return { statusCode: 400, headers: corsHeaders(), body: JSON.stringify({ error: 'Invalid JSON' }) }
  }

  const { fileBase64, fileType, fileName } = body

  if (!fileBase64 || !fileType) {
    return {
      statusCode: 400,
      headers: corsHeaders(),
      body: JSON.stringify({ error: 'Missing fileBase64 or fileType' }),
    }
  }

  try {
    const buffer = Buffer.from(fileBase64, 'base64')
    let text     = ''

    if (fileType === 'txt') {
      text = buffer.toString('utf-8')
    }
    else if (fileType === 'pdf') {
      const pdfParse = require('pdf-parse')
      const result   = await pdfParse(buffer)
      text           = result.text
    }
    else if (fileType === 'docx') {
      const mammoth = require('mammoth')
      const result  = await mammoth.extractRawText({ buffer })
      text          = result.value
    }
    else if (fileType === 'pptx') {
      // PPTX is a ZIP — extract text from slide XML files
      const JSZip  = require('jszip')
      const zip    = await JSZip.loadAsync(buffer)
      const slides = Object.keys(zip.files)
        .filter(n => n.match(/^ppt\/slides\/slide\d+\.xml$/))
        .sort()
      for (const slideName of slides) {
        const xml  = await zip.files[slideName].async('text')
        // Strip XML tags and get readable text
        const cleaned = xml
          .replace(/<a:t>/g, ' ')
          .replace(/<[^>]+>/g, '')
          .replace(/\s+/g, ' ')
          .trim()
        text += cleaned + '\n'
      }
    }
    else {
      return {
        statusCode: 400,
        headers: corsHeaders(),
        body: JSON.stringify({ error: `Unsupported file type: ${fileType}` }),
      }
    }

    // Clean up the text
    text = text
      .replace(/\r\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
      .slice(0, MAX_CHARS)

    const wordCount = text.split(/\s+/).filter(Boolean).length

    if (wordCount < 20) {
      return {
        statusCode: 422,
        headers: corsHeaders(),
        body: JSON.stringify({
          error: 'File has too little readable text (less than 20 words). Try a different file.',
        }),
      }
    }

    return {
      statusCode: 200,
      headers: corsHeaders(),
      body: JSON.stringify({
        success:   true,
        text,
        wordCount,
        charCount: text.length,
      }),
    }
  } catch (err) {
    console.error('Extract error:', err)
    return {
      statusCode: 500,
      headers: corsHeaders(),
      body: JSON.stringify({ error: `Extraction failed: ${err.message}` }),
    }
  }
}

function corsHeaders() {
  return {
    'Access-Control-Allow-Origin':  '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Content-Type':                 'application/json',
  }
}

/**
 * generate.js — Netlify Function
 * Receives extracted text + generation type, calls Anthropic API,
 * returns structured JSON. API key stays 100% server-side.
 */

const ANTHROPIC_URL = 'https://api.anthropic.com/v1/messages'

const PROMPTS = {
  reviewer: (text, opts) => `You are an expert educator creating study materials for ${opts.gradeLevel || 'college'} students.
Analyze the study material and return ONLY valid JSON — no markdown, no extra text, no code fences.

Required schema:
{"summary":"2-3 paragraph overview of the material","keyConcepts":[{"term":"","definition":"","importance":"high|medium|low"}],"importantFacts":["fact1","fact2","fact3"],"examTips":["tip1","tip2","tip3"],"faqs":[{"question":"","answer":""}]}

Rules:
- summary: 2-3 clear paragraphs
- keyConcepts: 6-10 items, sorted by importance
- importantFacts: 6-10 bullet facts students must memorize
- examTips: 4-6 practical tips for exams
- faqs: 4-6 common student questions with clear answers

Study Material:
${text.slice(0, 9000)}`,

  flashcards: (text, opts) => `You are a spaced-repetition flashcard expert.
Create ${opts.count || 12} high-quality flashcards from the material below.
Each card tests exactly ONE concept. Front = question or term. Back = concise answer (1-2 sentences max).
Return ONLY valid JSON — no markdown, no extra text.

Required schema:
{"cards":[{"front":"question or term here","back":"clear concise answer here","difficulty":"easy|medium|hard","topic":"topic name","hint":"optional short hint"}]}

Study Material:
${text.slice(0, 9000)}`,

  quiz: (text, opts) => `You are an expert exam writer creating a ${opts.difficulty || 'medium'} difficulty quiz.
Create exactly ${opts.count || 10} questions from the material below.
Mix: 60% multiple choice (mc), 20% true/false (tf), 20% identification (id).
Return ONLY valid JSON — no markdown, no extra text.

Required schema:
{"questions":[{"type":"mc|tf|id","text":"question text","options":["A","B","C","D"],"correctIndex":0,"explanation":"why this answer is correct","topic":"topic name","difficulty":"easy|medium|hard"}]}

Rules:
- mc: 4 options, correctIndex 0-3
- tf: options=["True","False"], correctIndex=0 or 1
- id: options=[], correctIndex=-1, add "answer":"the correct answer string"
- Every question MUST have a non-empty explanation

Study Material:
${text.slice(0, 9000)}`,

  mockexam: (text, opts) => `You are creating a comprehensive mock examination.
Generate exactly ${opts.count || 25} questions at ${opts.difficulty || 'mixed'} difficulty.
Mix all types: multiple choice (mc), true/false (tf), identification (id).
Return ONLY valid JSON — no markdown, no extra text.

Required schema:
{"questions":[{"type":"mc|tf|id","text":"question","options":["A","B","C","D"],"correctIndex":0,"explanation":"explanation","topic":"topic name","difficulty":"easy|medium|hard"}],"examTitle":"Title of Exam","totalPoints":${opts.count || 25}}

Study Material:
${text.slice(0, 12000)}`,

  studyplan: (text, opts) => `You are a personal academic coach.
Create a focused 7-day study plan based on the material and student info below.
Return ONLY valid JSON — no markdown, no extra text.

Required schema:
{"plan":[{"day":1,"label":"Day 1 - Monday","focus":"main topic for this day","tasks":[{"type":"review|flashcards|quiz|practice","label":"task description","durationMin":30,"topic":"topic name","priority":"high|medium|low"}],"tip":"motivational or practical tip for this day"}],"weekGoal":"overall goal for the week","estimatedTotalHours":5}

Student context:
- Difficulty preference: ${opts.difficulty || 'medium'}
- Daily study time available: ${opts.dailyMinutes || 60} minutes
- Weak topics: ${opts.weakTopics || 'not specified'}

Study Material Summary:
${text.slice(0, 5000)}`,
}

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers: corsHeaders(), body: '' }
  }
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers: corsHeaders(), body: 'Method Not Allowed' }
  }

  let body
  try {
    body = JSON.parse(event.body)
  } catch {
    return { statusCode: 400, headers: corsHeaders(), body: JSON.stringify({ error: 'Invalid JSON body' }) }
  }

  const { type, text, ...opts } = body

  if (!type || !text) {
    return { statusCode: 400, headers: corsHeaders(), body: JSON.stringify({ error: 'Missing type or text' }) }
  }

  if (!PROMPTS[type]) {
    return { statusCode: 400, headers: corsHeaders(), body: JSON.stringify({ error: `Unknown type: ${type}` }) }
  }

  if (!process.env.ANTHROPIC_API_KEY) {
    return { statusCode: 500, headers: corsHeaders(), body: JSON.stringify({ error: 'ANTHROPIC_API_KEY not set in environment variables' }) }
  }

  const prompt = PROMPTS[type](text, opts)

  try {
    const response = await fetch(ANTHROPIC_URL, {
      method: 'POST',
      headers: {
        'Content-Type':      'application/json',
        'x-api-key':         process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model:      'claude-sonnet-4-20250514',
        max_tokens: 4096,
        messages:   [{ role: 'user', content: prompt }],
      }),
    })

    if (!response.ok) {
      const errText = await response.text()
      console.error('Anthropic API error:', errText)
      return {
        statusCode: 502,
        headers: corsHeaders(),
        body: JSON.stringify({ error: 'AI provider returned an error. Try again shortly.' }),
      }
    }

    const apiData = await response.json()
    const rawText = apiData.content?.[0]?.text || ''

    // Robustly parse JSON — strip markdown fences if present
    let parsed
    try {
      const cleaned = rawText
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/,      '')
        .replace(/\s*```$/,      '')
        .trim()
      parsed = JSON.parse(cleaned)
    } catch (parseErr) {
      console.error('JSON parse failed. Raw output:', rawText.slice(0, 300))
      return {
        statusCode: 500,
        headers: corsHeaders(),
        body: JSON.stringify({ error: 'AI returned malformed JSON. Please try again.' }),
      }
    }

    return {
      statusCode: 200,
      headers: corsHeaders(),
      body: JSON.stringify({ success: true, data: parsed, type }),
    }
  } catch (err) {
    console.error('Function runtime error:', err)
    return {
      statusCode: 500,
      headers: corsHeaders(),
      body: JSON.stringify({ error: `Server error: ${err.message}` }),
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

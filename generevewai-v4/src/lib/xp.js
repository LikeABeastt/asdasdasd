// XP required to reach a given level: 500 * level^1.4
export function xpForLevel(level) {
  return Math.round(500 * Math.pow(level, 1.4))
}
export function levelFromXP(xp) {
  let level = 1
  while (xpForLevel(level + 1) <= xp) level++
  return level
}
export function levelProgress(xp) {
  const level   = levelFromXP(xp)
  const current = xpForLevel(level)
  const next    = xpForLevel(level + 1)
  return (xp - current) / (next - current)
}
export function xpToNextLevel(xp) {
  return xpForLevel(levelFromXP(xp) + 1) - xp
}

export const XP_AWARDS = {
  upload: 20, reviewer: 50, flashcards: 30, quiz: 40,
  mockExam: 150, dailyLogin: 10, perfectScore: 100,
  session5min: 10, session15min: 25, session30min: 50, session60min: 80,
}

export function calcQuizXP(score, total) {
  const accuracy = score / total
  const bonus    = accuracy === 1 ? XP_AWARDS.perfectScore : 0
  return XP_AWARDS.quiz + Math.round(accuracy * 20) + bonus
}

export function calcSessionXP(seconds) {
  const m = seconds / 60
  if (m < 5)  return 0
  if (m < 15) return XP_AWARDS.session5min
  if (m < 30) return XP_AWARDS.session15min
  if (m < 60) return XP_AWARDS.session30min
  return XP_AWARDS.session60min
}

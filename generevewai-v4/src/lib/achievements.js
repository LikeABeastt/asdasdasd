export const ACHIEVEMENTS = [
  { id: 'first_upload',     icon: '📤', name: 'First Upload',      desc: 'Upload your first study file',        xp: 50  },
  { id: 'first_reviewer',   icon: '📖', name: 'First Reviewer',    desc: 'Generate your first AI reviewer',     xp: 50  },
  { id: 'quiz_master',      icon: '🧠', name: 'Quiz Master',       desc: 'Complete 25 quizzes',                 xp: 100 },
  { id: 'streak_7',         icon: '🔥', name: 'On Fire',           desc: 'Maintain a 7-day streak',             xp: 75  },
  { id: 'streak_14',        icon: '🌟', name: 'Unstoppable',       desc: 'Maintain a 14-day streak',            xp: 150 },
  { id: 'streak_30',        icon: '👑', name: 'Legendary',         desc: 'Maintain a 30-day streak',            xp: 300 },
  { id: 'flashcard_expert', icon: '🃏', name: 'Flashcard Expert',  desc: 'Complete 10 flashcard sessions',      xp: 75  },
  { id: 'exam_warrior',     icon: '⚔️', name: 'Exam Warrior',      desc: 'Complete 5 mock exams',               xp: 100 },
  { id: 'perfect_score',    icon: '💯', name: 'Perfect Score',     desc: 'Get 100% on any quiz',                xp: 100 },
  { id: 'bookworm',         icon: '📚', name: 'Bookworm',          desc: 'Upload 20 files',                     xp: 100 },
  { id: 'level_10',         icon: '🏅', name: 'Rising Star',       desc: 'Reach Level 10',                      xp: 100 },
  { id: 'level_25',         icon: '🥈', name: 'Scholar',           desc: 'Reach Level 25',                      xp: 200 },
  { id: 'level_50',         icon: '🥇', name: 'Academic',          desc: 'Reach Level 50',                      xp: 500 },
]

export function checkUnlocks(stats, alreadyUnlocked) {
  const unlocked = []
  const check = (id, condition) => {
    if (condition && !alreadyUnlocked.includes(id)) {
      unlocked.push(ACHIEVEMENTS.find(a => a.id === id))
    }
  }
  check('first_upload',     stats.filesUploaded >= 1)
  check('first_reviewer',   stats.reviewersCreated >= 1)
  check('quiz_master',      stats.quizzesCompleted >= 25)
  check('streak_7',         stats.currentStreak >= 7)
  check('streak_14',        stats.currentStreak >= 14)
  check('streak_30',        stats.currentStreak >= 30)
  check('flashcard_expert', stats.flashcardSessions >= 10)
  check('exam_warrior',     stats.mockExamsCompleted >= 5)
  check('perfect_score',    stats.perfectScores >= 1)
  check('bookworm',         stats.filesUploaded >= 20)
  check('level_10',         stats.level >= 10)
  check('level_25',         stats.level >= 25)
  check('level_50',         stats.level >= 50)
  return unlocked
}

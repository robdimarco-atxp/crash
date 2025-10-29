import { PlayerAnswer } from "@prisma/client"

export interface AnswerCount {
  answer: string
  count: number
  isCorrect: boolean
}

export interface PlayerScore {
  playerId: string
  playerName: string
  answer: string
  points: number
  isCorrect: boolean
}

export interface AnswerGroup {
  canonical: string
  variants: string[]
}

/**
 * Normalize an answer for comparison (case-insensitive, trimmed)
 */
function normalizeAnswer(answer: string): string {
  return answer.toLowerCase().trim()
}

/**
 * Find which answer group a player's answer belongs to
 * Returns the canonical answer if found, null otherwise
 */
function findCanonicalAnswer(
  playerAnswer: string,
  answerGroups: AnswerGroup[]
): string | null {
  const normalized = normalizeAnswer(playerAnswer)

  for (const group of answerGroups) {
    // Check if the answer matches any variant in this group
    if (group.variants.some(variant => normalizeAnswer(variant) === normalized)) {
      return group.canonical
    }
  }

  return null
}

/**
 * Calculate points for the Crash game according to the rules:
 * - If you guess a correct answer, you get points equal to the number of players who chose the same answer
 * - If you guess a wrong answer, you get the highest correct answer count + 5 penalty points
 * - Lower score wins!
 *
 * Supports answer groups to treat variants like "Erie" and "Lake Erie" as the same answer
 */
export function calculateQuestionScores(
  playerAnswers: Array<{
    gamePlayerId: string
    answer: string
    gamePlayer: { displayName: string }
  }>,
  correctAnswers: string[],
  answerGroups?: AnswerGroup[]
): PlayerScore[] {
  // Count how many players chose each answer (grouped by canonical answer)
  const answerCounts = new Map<string, AnswerCount>()

  playerAnswers.forEach(({ answer }) => {
    let canonicalAnswer: string
    let isCorrect: boolean

    if (answerGroups && answerGroups.length > 0) {
      // Use answer groups to find canonical answer
      const found = findCanonicalAnswer(answer, answerGroups)
      canonicalAnswer = found || normalizeAnswer(answer)
      isCorrect = found !== null
    } else {
      // Fallback to simple normalization for backwards compatibility
      canonicalAnswer = normalizeAnswer(answer)
      const normalizedCorrectAnswers = correctAnswers.map((a) => normalizeAnswer(a))
      isCorrect = normalizedCorrectAnswers.includes(canonicalAnswer)
    }

    if (answerCounts.has(canonicalAnswer)) {
      const existing = answerCounts.get(canonicalAnswer)!
      existing.count++
    } else {
      answerCounts.set(canonicalAnswer, {
        answer: canonicalAnswer,
        count: 1,
        isCorrect,
      })
    }
  })

  // Find the highest count among correct answers
  let highestCorrectCount = 0
  answerCounts.forEach((value) => {
    if (value.isCorrect && value.count > highestCorrectCount) {
      highestCorrectCount = value.count
    }
  })

  // If no one got a correct answer, penalty should still be 5
  const wrongAnswerPoints = highestCorrectCount + 5

  // Calculate points for each player
  return playerAnswers.map((pa) => {
    let canonicalAnswer: string

    if (answerGroups && answerGroups.length > 0) {
      const found = findCanonicalAnswer(pa.answer, answerGroups)
      canonicalAnswer = found || normalizeAnswer(pa.answer)
    } else {
      canonicalAnswer = normalizeAnswer(pa.answer)
    }

    const answerInfo = answerCounts.get(canonicalAnswer)!
    const isCorrect = answerInfo.isCorrect
    const points = isCorrect ? answerInfo.count : wrongAnswerPoints

    return {
      playerId: pa.gamePlayerId,
      playerName: pa.gamePlayer.displayName,
      answer: pa.answer,
      points,
      isCorrect,
    }
  })
}

/**
 * Calculate final game scores by summing all question scores for each player
 */
export function calculateFinalScores(
  allPlayerAnswers: Array<{
    gamePlayerId: string
    points: number
    gamePlayer: { displayName: string }
  }>
): Array<{ playerId: string; playerName: string; totalScore: number }> {
  const playerScores = new Map<
    string,
    { playerId: string; playerName: string; totalScore: number }
  >()

  allPlayerAnswers.forEach((answer) => {
    if (playerScores.has(answer.gamePlayerId)) {
      const existing = playerScores.get(answer.gamePlayerId)!
      existing.totalScore += answer.points
    } else {
      playerScores.set(answer.gamePlayerId, {
        playerId: answer.gamePlayerId,
        playerName: answer.gamePlayer.displayName,
        totalScore: answer.points,
      })
    }
  })

  // Sort by score (lowest wins)
  return Array.from(playerScores.values()).sort(
    (a, b) => a.totalScore - b.totalScore
  )
}

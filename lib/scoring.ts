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

/**
 * Calculate points for the Crash game according to the rules:
 * - If you guess a correct answer, you get points equal to the number of players who chose the same answer
 * - If you guess a wrong answer, you get the highest correct answer count + 5 penalty points
 * - Lower score wins!
 */
export function calculateQuestionScores(
  playerAnswers: Array<{
    gamePlayerId: string
    answer: string
    gamePlayer: { displayName: string }
  }>,
  correctAnswers: string[]
): PlayerScore[] {
  // Normalize correct answers for case-insensitive comparison
  const normalizedCorrectAnswers = correctAnswers.map((a) => a.toLowerCase().trim())

  // Count how many players chose each answer
  const answerCounts = new Map<string, AnswerCount>()

  playerAnswers.forEach(({ answer }) => {
    const normalizedAnswer = answer.toLowerCase().trim()
    const isCorrect = normalizedCorrectAnswers.includes(normalizedAnswer)

    if (answerCounts.has(normalizedAnswer)) {
      const existing = answerCounts.get(normalizedAnswer)!
      existing.count++
    } else {
      answerCounts.set(normalizedAnswer, {
        answer: normalizedAnswer,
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
    const normalizedAnswer = pa.answer.toLowerCase().trim()
    const answerInfo = answerCounts.get(normalizedAnswer)!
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

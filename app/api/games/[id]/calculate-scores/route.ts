import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { calculateQuestionScores } from "@/lib/scoring"

export async function POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      )
    }

    const body = await request.json()
    const { gameQuestionId } = body

    if (!gameQuestionId) {
      return NextResponse.json(
        { error: "Game question ID is required" },
        { status: 400 }
      )
    }

    // Get the game question with all player answers
    const gameQuestion = await prisma.gameQuestion.findUnique({
      where: { id: gameQuestionId },
      include: {
        question: true,
        playerAnswers: {
          include: {
            gamePlayer: true,
          },
        },
      },
    })

    if (!gameQuestion) {
      return NextResponse.json(
        { error: "Question not found" },
        { status: 404 }
      )
    }

    // Calculate scores for this question
    const scores = calculateQuestionScores(
      gameQuestion.playerAnswers,
      gameQuestion.question.correctAnswers,
      gameQuestion.question.answerGroups as any
    )

    // Update player answers with calculated points
    await Promise.all(
      scores.map((score) =>
        prisma.playerAnswer.updateMany({
          where: {
            gamePlayerId: score.playerId,
            gameQuestionId,
          },
          data: {
            points: score.points,
          },
        })
      )
    )

    // Update player total scores
    await Promise.all(
      scores.map(async (score) => {
        const playerAnswers = await prisma.playerAnswer.findMany({
          where: {
            gamePlayerId: score.playerId,
          },
        })

        const totalScore = playerAnswers.reduce(
          (sum, answer) => sum + answer.points,
          0
        )

        return prisma.gamePlayer.update({
          where: { id: score.playerId },
          data: { score: totalScore },
        })
      })
    )

    return NextResponse.json({
      success: true,
      scores,
    })
  } catch (error) {
    console.error("Error calculating scores:", error)
    return NextResponse.json(
      { error: "Failed to calculate scores" },
      { status: 500 }
    )
  }
}

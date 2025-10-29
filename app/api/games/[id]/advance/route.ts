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

    const game = await prisma.game.findUnique({
      where: { id: params.id },
      include: {
        questions: {
          orderBy: { order: "asc" },
          include: {
            question: true,
            playerAnswers: {
              include: {
                gamePlayer: true,
              },
            },
          },
        },
        players: true,
      },
    })

    if (!game) {
      return NextResponse.json(
        { error: "Game not found" },
        { status: 404 }
      )
    }

    // Only game creator can advance
    if (game.createdById !== session.user.id) {
      return NextResponse.json(
        { error: "Only the game creator can advance questions" },
        { status: 403 }
      )
    }

    const currentQuestionIndex = game.currentQuestion
    const currentGameQuestion = game.questions[currentQuestionIndex]

    if (!currentGameQuestion) {
      return NextResponse.json(
        { error: "No current question" },
        { status: 400 }
      )
    }

    // Auto-submit blank answers for players who didn't answer
    for (const player of game.players) {
      const hasAnswered = currentGameQuestion.playerAnswers.some(
        (answer) => answer.gamePlayerId === player.id
      )

      if (!hasAnswered) {
        await prisma.playerAnswer.create({
          data: {
            gamePlayerId: player.id,
            gameQuestionId: currentGameQuestion.id,
            answer: "",
            isCorrect: false,
          },
        })
      }
    }

    // Recalculate scores for this question
    const allAnswers = await prisma.playerAnswer.findMany({
      where: {
        gameQuestionId: currentGameQuestion.id,
      },
      include: {
        gamePlayer: true,
      },
    })

    const scores = calculateQuestionScores(
      allAnswers,
      currentGameQuestion.question.correctAnswers,
      currentGameQuestion.question.answerGroups as any
    )

    // Update player answers with calculated points
    await Promise.all(
      scores.map((score) =>
        prisma.playerAnswer.updateMany({
          where: {
            gamePlayerId: score.playerId,
            gameQuestionId: currentGameQuestion.id,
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

    // Check if there are more questions
    const nextQuestionIndex = currentQuestionIndex + 1
    const isLastQuestion = nextQuestionIndex >= game.questions.length

    if (isLastQuestion) {
      // Game is complete
      await prisma.game.update({
        where: { id: params.id },
        data: {
          status: "completed",
        },
      })

      return NextResponse.json({
        status: "completed",
        scores,
      })
    } else {
      // Advance to next question
      await prisma.game.update({
        where: { id: params.id },
        data: {
          currentQuestion: nextQuestionIndex,
        },
      })

      return NextResponse.json({
        status: "next_question",
        questionIndex: nextQuestionIndex,
        scores,
      })
    }
  } catch (error) {
    console.error("Error advancing game:", error)
    return NextResponse.json(
      { error: "Failed to advance game" },
      { status: 500 }
    )
  }
}

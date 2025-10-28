import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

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
    const { gameQuestionId, answer } = body

    if (!gameQuestionId || !answer) {
      return NextResponse.json(
        { error: "Game question ID and answer are required" },
        { status: 400 }
      )
    }

    // Find game player
    const gamePlayer = await prisma.gamePlayer.findFirst({
      where: {
        gameId: params.id,
        userId: session.user.id,
      },
    })

    if (!gamePlayer) {
      return NextResponse.json(
        { error: "Player not in game" },
        { status: 403 }
      )
    }

    // Get the question to check correct answers
    const gameQuestion = await prisma.gameQuestion.findUnique({
      where: { id: gameQuestionId },
      include: {
        question: true,
      },
    })

    if (!gameQuestion) {
      return NextResponse.json(
        { error: "Question not found" },
        { status: 404 }
      )
    }

    // Check if answer is correct (case-insensitive)
    const normalizedAnswer = answer.toLowerCase().trim()
    const isCorrect = gameQuestion.question.correctAnswers.some(
      (correctAnswer) => correctAnswer.toLowerCase().trim() === normalizedAnswer
    )

    // Create or update player answer
    const playerAnswer = await prisma.playerAnswer.upsert({
      where: {
        gamePlayerId_gameQuestionId: {
          gamePlayerId: gamePlayer.id,
          gameQuestionId,
        },
      },
      update: {
        answer,
        isCorrect,
      },
      create: {
        gamePlayerId: gamePlayer.id,
        gameQuestionId,
        answer,
        isCorrect,
      },
    })

    return NextResponse.json({
      success: true,
      answerId: playerAnswer.id,
    })
  } catch (error) {
    console.error("Error submitting answer:", error)
    return NextResponse.json(
      { error: "Failed to submit answer" },
      { status: 500 }
    )
  }
}

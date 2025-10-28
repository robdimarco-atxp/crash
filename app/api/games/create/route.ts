import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { generateGameCode, selectRandomQuestions } from "@/lib/game-utils"

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      )
    }

    // Generate unique game code
    let code = generateGameCode()
    let existing = await prisma.game.findUnique({ where: { code } })
    while (existing) {
      code = generateGameCode()
      existing = await prisma.game.findUnique({ where: { code } })
    }

    // Select 10 random questions
    const questionIds = await selectRandomQuestions(prisma, 10)

    // Create game with questions
    const game = await prisma.game.create({
      data: {
        code,
        status: "pending",
        createdById: session.user.id,
        questions: {
          create: questionIds.map((questionId, index) => ({
            questionId,
            order: index,
          })),
        },
      },
      include: {
        questions: {
          include: {
            question: true,
          },
          orderBy: {
            order: "asc",
          },
        },
      },
    })

    return NextResponse.json({
      gameId: game.id,
      code: game.code,
    })
  } catch (error) {
    console.error("Error creating game:", error)
    return NextResponse.json(
      { error: "Failed to create game" },
      { status: 500 }
    )
  }
}

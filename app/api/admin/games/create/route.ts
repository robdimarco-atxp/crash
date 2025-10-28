import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { generateGameCode } from "@/lib/game-utils"

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      )
    }

    // Check if user is admin
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
    })

    if (user?.role !== "admin") {
      return NextResponse.json(
        { error: "Admin access required" },
        { status: 403 }
      )
    }

    const body = await request.json()
    const { questionIds } = body

    if (!questionIds || !Array.isArray(questionIds) || questionIds.length === 0) {
      return NextResponse.json(
        { error: "Question IDs are required" },
        { status: 400 }
      )
    }

    // Generate unique game code
    let code = generateGameCode()
    let existing = await prisma.game.findUnique({ where: { code } })
    while (existing) {
      code = generateGameCode()
      existing = await prisma.game.findUnique({ where: { code } })
    }

    // Create game with selected questions
    const game = await prisma.game.create({
      data: {
        code,
        status: "pending",
        createdById: session.user.id,
        questions: {
          create: questionIds.map((questionId: string, index: number) => ({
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

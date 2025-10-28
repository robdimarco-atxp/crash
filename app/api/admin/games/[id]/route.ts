import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

async function checkAdmin() {
  const session = await getServerSession(authOptions)

  if (!session?.user?.id) {
    return { error: "Unauthorized", status: 401 }
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
  })

  if (user?.role !== "admin") {
    return { error: "Admin access required", status: 403 }
  }

  return { user }
}

// GET game details
export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await checkAdmin()
    if ("error" in auth) {
      return NextResponse.json(
        { error: auth.error },
        { status: auth.status }
      )
    }

    const game = await prisma.game.findUnique({
      where: { id: params.id },
      include: {
        createdBy: {
          select: {
            name: true,
            email: true,
          },
        },
        players: {
          include: {
            user: {
              select: {
                name: true,
                email: true,
              },
            },
          },
        },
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

    if (!game) {
      return NextResponse.json(
        { error: "Game not found" },
        { status: 404 }
      )
    }

    return NextResponse.json(game)
  } catch (error) {
    console.error("Error fetching game:", error)
    return NextResponse.json(
      { error: "Failed to fetch game" },
      { status: 500 }
    )
  }
}

// UPDATE game (status, questions, etc.)
export async function PUT(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await checkAdmin()
    if ("error" in auth) {
      return NextResponse.json(
        { error: auth.error },
        { status: auth.status }
      )
    }

    const body = await request.json()
    const { status, questionIds } = body

    const game = await prisma.game.findUnique({
      where: { id: params.id },
    })

    if (!game) {
      return NextResponse.json(
        { error: "Game not found" },
        { status: 404 }
      )
    }

    // Update game status if provided
    if (status) {
      await prisma.game.update({
        where: { id: params.id },
        data: { status },
      })
    }

    // Update questions if provided
    if (questionIds && Array.isArray(questionIds)) {
      // Delete existing questions
      await prisma.gameQuestion.deleteMany({
        where: { gameId: params.id },
      })

      // Add new questions
      await prisma.gameQuestion.createMany({
        data: questionIds.map((questionId: string, index: number) => ({
          gameId: params.id,
          questionId,
          order: index,
        })),
      })
    }

    // Fetch updated game
    const updatedGame = await prisma.game.findUnique({
      where: { id: params.id },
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

    return NextResponse.json(updatedGame)
  } catch (error) {
    console.error("Error updating game:", error)
    return NextResponse.json(
      { error: "Failed to update game" },
      { status: 500 }
    )
  }
}

// DELETE game
export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await checkAdmin()
    if ("error" in auth) {
      return NextResponse.json(
        { error: auth.error },
        { status: auth.status }
      )
    }

    await prisma.game.delete({
      where: { id: params.id },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting game:", error)
    return NextResponse.json(
      { error: "Failed to delete game" },
      { status: 500 }
    )
  }
}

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

    const game = await prisma.game.findUnique({
      where: { id: params.id },
      include: {
        createdBy: true,
        players: true,
      },
    })

    if (!game) {
      return NextResponse.json(
        { error: "Game not found" },
        { status: 404 }
      )
    }

    // Only game creator can start the game
    if (game.createdById !== session.user.id) {
      return NextResponse.json(
        { error: "Only the game creator can start the game" },
        { status: 403 }
      )
    }

    if (game.status !== "waiting" && game.status !== "pending") {
      return NextResponse.json(
        { error: "Game has already started" },
        { status: 400 }
      )
    }

    if (game.players.length === 0) {
      return NextResponse.json(
        { error: "Need at least one player to start" },
        { status: 400 }
      )
    }

    // Update game status
    const updatedGame = await prisma.game.update({
      where: { id: params.id },
      data: {
        status: "in_progress",
      },
    })

    return NextResponse.json({
      success: true,
      game: updatedGame,
    })
  } catch (error) {
    console.error("Error starting game:", error)
    return NextResponse.json(
      { error: "Failed to start game" },
      { status: 500 }
    )
  }
}

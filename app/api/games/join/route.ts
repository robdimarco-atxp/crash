import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      )
    }

    const body = await request.json()
    const { code, displayName } = body

    if (!code || !displayName) {
      return NextResponse.json(
        { error: "Game code and display name are required" },
        { status: 400 }
      )
    }

    // Find game by code
    const game = await prisma.game.findUnique({
      where: { code: code.toUpperCase() },
      include: {
        players: true,
      },
    })

    if (!game) {
      return NextResponse.json(
        { error: "Game not found" },
        { status: 404 }
      )
    }

    if (game.status !== "waiting" && game.status !== "pending") {
      return NextResponse.json(
        { error: "Game has already started" },
        { status: 400 }
      )
    }

    // Check if player already joined
    const existingPlayer = game.players.find(
      (p) => p.userId === session.user.id
    )

    if (existingPlayer) {
      return NextResponse.json({
        gameId: game.id,
        playerId: existingPlayer.id,
        message: "Already joined",
      })
    }

    // Add player to game
    const gamePlayer = await prisma.gamePlayer.create({
      data: {
        gameId: game.id,
        userId: session.user.id,
        displayName,
      },
    })

    return NextResponse.json({
      gameId: game.id,
      playerId: gamePlayer.id,
    })
  } catch (error) {
    console.error("Error joining game:", error)
    return NextResponse.json(
      { error: "Failed to join game" },
      { status: 500 }
    )
  }
}

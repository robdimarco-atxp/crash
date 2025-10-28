"use client"

import { useState, useEffect } from "react"
import { useSession } from "next-auth/react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

interface Game {
  id: string
  code: string
  status: string
  currentQuestion: number
  createdAt: string
  createdBy: {
    name: string
    email: string
  }
  players: Array<{
    id: string
    displayName: string
    score: number
  }>
  questions: Array<{
    question: {
      question: string
    }
  }>
}

export default function AdminGamesPage() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const [games, setGames] = useState<Game[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/")
    } else if (status === "authenticated") {
      fetchGames()
    }
  }, [status, router])

  const fetchGames = async () => {
    try {
      const response = await fetch("/api/admin/games")
      if (response.ok) {
        const data = await response.json()
        setGames(data)
      }
    } catch (error) {
      console.error("Error fetching games:", error)
    } finally {
      setLoading(false)
    }
  }

  const handleDeleteGame = async (gameId: string) => {
    if (!confirm("Are you sure you want to delete this game?")) return

    try {
      const response = await fetch(`/api/admin/games/${gameId}`, {
        method: "DELETE",
      })

      if (response.ok) {
        fetchGames()
      }
    } catch (error) {
      console.error("Error deleting game:", error)
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case "waiting":
      case "pending":
        return "bg-yellow-100 text-yellow-800"
      case "in_progress":
        return "bg-blue-100 text-blue-800"
      case "completed":
        return "bg-green-100 text-green-800"
      default:
        return "bg-gray-100 text-gray-800"
    }
  }

  const getStatusLabel = (status: string) => {
    switch (status) {
      case "waiting":
        return "Pending"
      case "pending":
        return "Pending"
      case "in_progress":
        return "In Progress"
      case "completed":
        return "Completed"
      default:
        return status
    }
  }

  if (status === "loading" || loading) {
    return <div className="p-8">Loading...</div>
  }

  return (
    <div className="container mx-auto p-8">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-4xl font-bold">Game Management</h1>
          <p className="text-muted-foreground mt-2">
            View and manage all trivia games
          </p>
        </div>
        <div className="flex gap-4">
          <Button
            variant="outline"
            onClick={() => router.push("/admin")}
          >
            Manage Questions
          </Button>
          <Button
            onClick={() => router.push("/admin/games/create")}
          >
            Create Game
          </Button>
        </div>
      </div>

      <div className="grid gap-4">
        {games.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center text-muted-foreground">
              No games found. Create your first game to get started!
            </CardContent>
          </Card>
        ) : (
          games.map((game) => (
            <Card key={game.id}>
              <CardHeader>
                <div className="flex justify-between items-start">
                  <div>
                    <CardTitle className="flex items-center gap-3">
                      <span>Game Code: {game.code}</span>
                      <span
                        className={`text-xs px-2 py-1 rounded ${getStatusColor(
                          game.status
                        )}`}
                      >
                        {getStatusLabel(game.status)}
                      </span>
                    </CardTitle>
                    <CardDescription className="mt-2">
                      Created by {game.createdBy.name} •{" "}
                      {new Date(game.createdAt).toLocaleString()}
                    </CardDescription>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => router.push(`/admin/games/${game.id}`)}
                    >
                      Edit
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => router.push(`/game/${game.id}`)}
                    >
                      View
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => handleDeleteGame(game.id)}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-3 gap-4 text-sm">
                  <div>
                    <div className="text-muted-foreground">Players</div>
                    <div className="font-semibold">{game.players.length}</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground">Questions</div>
                    <div className="font-semibold">{game.questions.length}</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground">Progress</div>
                    <div className="font-semibold">
                      {game.currentQuestion} / {game.questions.length}
                    </div>
                  </div>
                </div>
                {game.players.length > 0 && (
                  <div className="mt-4">
                    <div className="text-sm text-muted-foreground mb-2">
                      Players:
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {game.players.map((player) => (
                        <span
                          key={player.id}
                          className="px-2 py-1 bg-gray-100 rounded text-xs"
                        >
                          {player.displayName} ({player.score} pts)
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  )
}

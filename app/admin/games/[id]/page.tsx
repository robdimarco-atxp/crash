"use client"

import { useState, useEffect } from "react"
import { useSession } from "next-auth/react"
import { useParams, useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

interface Question {
  id: string
  question: string
  correctAnswers: string[]
  category: string | null
  difficulty: string | null
}

interface GameQuestion {
  id: string
  order: number
  question: Question
}

interface Game {
  id: string
  code: string
  status: string
  questions: GameQuestion[]
  players: Array<{
    displayName: string
    score: number
  }>
}

export default function EditGamePage() {
  const { data: session, status } = useSession()
  const params = useParams()
  const router = useRouter()
  const [game, setGame] = useState<Game | null>(null)
  const [allQuestions, setAllQuestions] = useState<Question[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/")
    } else if (status === "authenticated") {
      fetchGame()
      fetchAllQuestions()
    }
  }, [status, router])

  const fetchGame = async () => {
    try {
      const response = await fetch(`/api/admin/games/${params.id}`)
      if (response.ok) {
        const data = await response.json()
        setGame(data)
      }
    } catch (error) {
      console.error("Error fetching game:", error)
    } finally {
      setLoading(false)
    }
  }

  const fetchAllQuestions = async () => {
    try {
      const response = await fetch("/api/admin/questions")
      if (response.ok) {
        const data = await response.json()
        setAllQuestions(data)
      }
    } catch (error) {
      console.error("Error fetching questions:", error)
    }
  }

  const handleRemoveQuestion = (questionId: string) => {
    if (!game) return
    const updated = {
      ...game,
      questions: game.questions.filter((q) => q.question.id !== questionId),
    }
    setGame(updated)
  }

  const handleAddQuestion = (questionId: string) => {
    if (!game) return
    const question = allQuestions.find((q) => q.id === questionId)
    if (!question) return

    const newGameQuestion: GameQuestion = {
      id: `temp-${Date.now()}`,
      order: game.questions.length,
      question,
    }

    setGame({
      ...game,
      questions: [...game.questions, newGameQuestion],
    })
  }

  const handleSave = async () => {
    if (!game) return

    setSaving(true)
    try {
      const questionIds = game.questions.map((q) => q.question.id)
      const response = await fetch(`/api/admin/games/${game.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionIds }),
      })

      if (response.ok) {
        router.push("/admin/games")
      } else {
        alert("Failed to update game")
      }
    } catch (error) {
      console.error("Error updating game:", error)
      alert("Failed to update game")
    } finally {
      setSaving(false)
    }
  }

  const handleChangeStatus = async (newStatus: string) => {
    if (!game) return

    try {
      const response = await fetch(`/api/admin/games/${game.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      })

      if (response.ok) {
        fetchGame()
      }
    } catch (error) {
      console.error("Error updating status:", error)
    }
  }

  if (status === "loading" || loading) {
    return <div className="p-8">Loading...</div>
  }

  if (!game) {
    return <div className="p-8">Game not found</div>
  }

  const availableQuestions = allQuestions.filter(
    (q) => !game.questions.some((gq) => gq.question.id === q.id)
  )

  const canEdit = game.status === "waiting" || game.status === "pending"

  return (
    <div className="container mx-auto p-8 max-w-6xl">
      <div className="mb-8">
        <Button
          variant="outline"
          onClick={() => router.push("/admin/games")}
          className="mb-4"
        >
          ← Back to Games
        </Button>
        <div className="flex justify-between items-start">
          <div>
            <h1 className="text-4xl font-bold">Edit Game: {game.code}</h1>
            <p className="text-muted-foreground mt-2">
              Status: {game.status} • {game.players.length} players •{" "}
              {game.questions.length} questions
            </p>
          </div>
          <div className="flex gap-2">
            {game.status === "pending" && (
              <Button
                variant="outline"
                onClick={() => handleChangeStatus("in_progress")}
              >
                Start Game
              </Button>
            )}
            <Button
              variant="outline"
              onClick={() => router.push(`/game/${game.id}`)}
            >
              View Game
            </Button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-6">
        <div className="col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Game Questions ({game.questions.length})</CardTitle>
              <CardDescription>
                {canEdit
                  ? "Manage questions for this game"
                  : "Game has started - questions cannot be edited"}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {game.questions.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    No questions yet. Add some from the available questions.
                  </div>
                ) : (
                  game.questions.map((gq, index) => (
                    <div
                      key={gq.id}
                      className="border rounded-lg p-3 flex items-start gap-3"
                    >
                      <div className="text-sm font-semibold text-muted-foreground w-8">
                        #{index + 1}
                      </div>
                      <div className="flex-1">
                        <div className="font-medium">{gq.question.question}</div>
                        <div className="text-xs text-muted-foreground mt-1">
                          Answers: {gq.question.correctAnswers.join(", ")}
                        </div>
                      </div>
                      {canEdit && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleRemoveQuestion(gq.question.id)}
                        >
                          Remove
                        </Button>
                      )}
                    </div>
                  ))
                )}
              </div>

              {canEdit && (
                <Button
                  className="w-full mt-4"
                  onClick={handleSave}
                  disabled={saving || game.questions.length === 0}
                >
                  {saving ? "Saving..." : "Save Changes"}
                </Button>
              )}
            </CardContent>
          </Card>
        </div>

        {canEdit && (
          <div className="col-span-1">
            <Card className="sticky top-8">
              <CardHeader>
                <CardTitle>Add Questions</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {availableQuestions.length === 0 ? (
                    <div className="text-sm text-muted-foreground text-center py-4">
                      No more questions available
                    </div>
                  ) : (
                    availableQuestions.map((q) => (
                      <div
                        key={q.id}
                        className="border rounded p-2 cursor-pointer hover:border-primary"
                        onClick={() => handleAddQuestion(q.id)}
                      >
                        <div className="text-sm font-medium">
                          {q.question.substring(0, 60)}...
                        </div>
                        <div className="flex gap-1 mt-1">
                          {q.category && (
                            <span className="text-xs px-1 py-0.5 bg-blue-100 text-blue-800 rounded">
                              {q.category}
                            </span>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  )
}

"use client"

import { useState, useEffect } from "react"
import { useSession } from "next-auth/react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"

interface Question {
  id: string
  question: string
  correctAnswers: string[]
  category: string | null
  difficulty: string | null
}

export default function CreateGamePage() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const [questions, setQuestions] = useState<Question[]>([])
  const [selectedQuestions, setSelectedQuestions] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)
  const [searchTerm, setSearchTerm] = useState("")
  const [filterCategory, setFilterCategory] = useState<string>("")

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/")
    } else if (status === "authenticated") {
      fetchQuestions()
    }
  }, [status, router])

  const fetchQuestions = async () => {
    try {
      const response = await fetch("/api/admin/questions")
      if (response.ok) {
        const data = await response.json()
        setQuestions(data)
      }
    } catch (error) {
      console.error("Error fetching questions:", error)
    } finally {
      setLoading(false)
    }
  }

  const toggleQuestion = (questionId: string) => {
    setSelectedQuestions((prev) =>
      prev.includes(questionId)
        ? prev.filter((id) => id !== questionId)
        : [...prev, questionId]
    )
  }

  const selectRandom = (count: number) => {
    const shuffled = [...questions].sort(() => Math.random() - 0.5)
    const selected = shuffled.slice(0, count).map((q) => q.id)
    setSelectedQuestions(selected)
  }

  const handleCreateGame = async () => {
    if (selectedQuestions.length === 0) {
      alert("Please select at least one question")
      return
    }

    setCreating(true)
    try {
      const response = await fetch("/api/admin/games/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questionIds: selectedQuestions,
        }),
      })

      if (response.ok) {
        const data = await response.json()
        router.push(`/admin/games/${data.gameId}`)
      } else {
        alert("Failed to create game")
      }
    } catch (error) {
      console.error("Error creating game:", error)
      alert("Failed to create game")
    } finally {
      setCreating(false)
    }
  }

  const categories = Array.from(
    new Set(questions.map((q) => q.category).filter(Boolean))
  )

  const filteredQuestions = questions.filter((q) => {
    const matchesSearch = q.question
      .toLowerCase()
      .includes(searchTerm.toLowerCase())
    const matchesCategory = !filterCategory || q.category === filterCategory
    return matchesSearch && matchesCategory
  })

  if (status === "loading" || loading) {
    return <div className="p-8">Loading...</div>
  }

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
        <h1 className="text-4xl font-bold">Create New Game</h1>
        <p className="text-muted-foreground mt-2">
          Select questions for your trivia game
        </p>
      </div>

      <div className="grid grid-cols-3 gap-6">
        <div className="col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Select Questions ({selectedQuestions.length})</CardTitle>
              <CardDescription>
                Choose questions from your question bank
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4 mb-4">
                <div className="flex gap-2">
                  <Input
                    placeholder="Search questions..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="flex-1"
                  />
                  {categories.length > 0 && (
                    <select
                      className="rounded-md border border-input bg-background px-3 py-2 text-sm"
                      value={filterCategory}
                      onChange={(e) => setFilterCategory(e.target.value)}
                    >
                      <option value="">All Categories</option>
                      {categories.map((cat) => (
                        <option key={cat} value={cat || ""}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => selectRandom(5)}
                  >
                    Random 5
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => selectRandom(10)}
                  >
                    Random 10
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setSelectedQuestions([])}
                  >
                    Clear All
                  </Button>
                </div>
              </div>

              <div className="space-y-2 max-h-96 overflow-y-auto">
                {filteredQuestions.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    No questions found. Create some questions first!
                  </div>
                ) : (
                  filteredQuestions.map((q) => (
                    <div
                      key={q.id}
                      className={`border rounded-lg p-3 cursor-pointer transition ${
                        selectedQuestions.includes(q.id)
                          ? "border-primary bg-primary/5"
                          : "hover:border-gray-400"
                      }`}
                      onClick={() => toggleQuestion(q.id)}
                    >
                      <div className="flex items-start gap-3">
                        <input
                          type="checkbox"
                          checked={selectedQuestions.includes(q.id)}
                          onChange={() => toggleQuestion(q.id)}
                          className="mt-1"
                        />
                        <div className="flex-1">
                          <div className="font-medium">{q.question}</div>
                          <div className="text-xs text-muted-foreground mt-1">
                            Answers: {q.correctAnswers.join(", ")}
                          </div>
                          <div className="flex gap-2 mt-2">
                            {q.category && (
                              <span className="text-xs px-2 py-0.5 bg-blue-100 text-blue-800 rounded">
                                {q.category}
                              </span>
                            )}
                            {q.difficulty && (
                              <span className="text-xs px-2 py-0.5 bg-green-100 text-green-800 rounded">
                                {q.difficulty}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="col-span-1">
          <Card className="sticky top-8">
            <CardHeader>
              <CardTitle>Game Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <div className="text-sm text-muted-foreground">
                  Questions Selected
                </div>
                <div className="text-2xl font-bold">
                  {selectedQuestions.length}
                </div>
              </div>

              {selectedQuestions.length > 0 && (
                <div>
                  <div className="text-sm text-muted-foreground mb-2">
                    Selected:
                  </div>
                  <div className="space-y-1 max-h-48 overflow-y-auto">
                    {selectedQuestions.map((id, index) => {
                      const q = questions.find((q) => q.id === id)
                      return (
                        <div
                          key={id}
                          className="text-xs p-2 bg-gray-50 rounded"
                        >
                          {index + 1}. {q?.question.substring(0, 50)}...
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              <Button
                className="w-full"
                onClick={handleCreateGame}
                disabled={selectedQuestions.length === 0 || creating}
              >
                {creating ? "Creating..." : "Create Game"}
              </Button>

              <div className="text-xs text-muted-foreground">
                After creating the game, you'll get a game code that players
                can use to join.
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}

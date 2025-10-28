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
  isActive: boolean
  createdAt: string
}

export default function AdminPage() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const [questions, setQuestions] = useState<Question[]>([])
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [showInactive, setShowInactive] = useState(false)

  // Form state
  const [newQuestion, setNewQuestion] = useState({
    question: "",
    correctAnswers: "",
    category: "",
    difficulty: "medium",
  })

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/")
    } else if (status === "authenticated") {
      fetchQuestions()
    }
  }, [status, router, showInactive])

  const fetchQuestions = async () => {
    try {
      const url = `/api/admin/questions${showInactive ? "?includeInactive=true" : ""}`
      const response = await fetch(url)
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

  const handleCreateQuestion = async (e: React.FormEvent) => {
    e.preventDefault()

    const correctAnswersArray = newQuestion.correctAnswers
      .split(",")
      .map((a) => a.trim())
      .filter((a) => a.length > 0)

    try {
      const response = await fetch("/api/admin/questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: newQuestion.question,
          correctAnswers: correctAnswersArray,
          category: newQuestion.category || null,
          difficulty: newQuestion.difficulty,
        }),
      })

      if (response.ok) {
        setNewQuestion({
          question: "",
          correctAnswers: "",
          category: "",
          difficulty: "medium",
        })
        fetchQuestions()
      }
    } catch (error) {
      console.error("Error creating question:", error)
    }
  }

  const handleGenerateQuestions = async () => {
    setGenerating(true)
    try {
      const response = await fetch("/api/admin/generate-question", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: newQuestion.category || undefined,
          difficulty: newQuestion.difficulty,
          count: 5,
        }),
      })

      if (response.ok) {
        const data = await response.json()
        // Save all generated questions
        for (const q of data.questions) {
          await fetch("/api/admin/questions", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(q),
          })
        }
        fetchQuestions()
      }
    } catch (error) {
      console.error("Error generating questions:", error)
    } finally {
      setGenerating(false)
    }
  }

  const handleDeleteQuestion = async (id: string) => {
    if (!confirm("Are you sure you want to delete this question?")) return

    try {
      const response = await fetch(`/api/admin/questions/${id}`, {
        method: "DELETE",
      })

      if (response.ok) {
        fetchQuestions()
      }
    } catch (error) {
      console.error("Error deleting question:", error)
    }
  }

  const handleRestoreQuestion = async (id: string) => {
    try {
      const response = await fetch(`/api/admin/questions/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: true }),
      })

      if (response.ok) {
        fetchQuestions()
      }
    } catch (error) {
      console.error("Error restoring question:", error)
    }
  }

  if (status === "loading" || loading) {
    return <div className="p-8">Loading...</div>
  }

  return (
    <div className="container mx-auto p-8">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-4xl font-bold">Admin Dashboard</h1>
        <Button onClick={() => router.push("/admin/games")}>
          Manage Games
        </Button>
      </div>

      <Card className="mb-8">
        <CardHeader>
          <CardTitle>Create New Question</CardTitle>
          <CardDescription>
            Add a new trivia question with multiple correct answers
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreateQuestion} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-2">Question</label>
              <Input
                value={newQuestion.question}
                onChange={(e) =>
                  setNewQuestion({ ...newQuestion, question: e.target.value })
                }
                placeholder="Name one of the Beatles"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">
                Correct Answers (comma-separated)
              </label>
              <Input
                value={newQuestion.correctAnswers}
                onChange={(e) =>
                  setNewQuestion({ ...newQuestion, correctAnswers: e.target.value })
                }
                placeholder="John, Paul, George, Ringo"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-2">Category</label>
                <Input
                  value={newQuestion.category}
                  onChange={(e) =>
                    setNewQuestion({ ...newQuestion, category: e.target.value })
                  }
                  placeholder="Music"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Difficulty</label>
                <select
                  className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={newQuestion.difficulty}
                  onChange={(e) =>
                    setNewQuestion({ ...newQuestion, difficulty: e.target.value })
                  }
                >
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>
              </div>
            </div>

            <div className="flex gap-4">
              <Button type="submit">Create Question</Button>
              <Button
                type="button"
                variant="secondary"
                onClick={handleGenerateQuestions}
                disabled={generating}
              >
                {generating ? "Generating..." : "Generate with AI"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex justify-between items-center">
            <CardTitle>Questions ({questions.length})</CardTitle>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={showInactive}
                onChange={(e) => setShowInactive(e.target.checked)}
                className="rounded"
              />
              Show inactive questions
            </label>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {questions.map((q) => (
              <div
                key={q.id}
                className={`border rounded-lg p-4 hover:bg-accent transition ${
                  !q.isActive ? "opacity-60 bg-gray-50" : ""
                }`}
              >
                <div className="flex justify-between items-start">
                  <div className="flex-1">
                    <h3 className="font-semibold mb-2">{q.question}</h3>
                    <div className="text-sm text-muted-foreground mb-2">
                      Correct answers: {q.correctAnswers.join(", ")}
                    </div>
                    <div className="flex gap-2 text-xs">
                      {q.category && (
                        <span className="px-2 py-1 bg-blue-100 text-blue-800 rounded">
                          {q.category}
                        </span>
                      )}
                      {q.difficulty && (
                        <span className="px-2 py-1 bg-green-100 text-green-800 rounded">
                          {q.difficulty}
                        </span>
                      )}
                      <span
                        className={`px-2 py-1 rounded ${
                          q.isActive
                            ? "bg-green-100 text-green-800"
                            : "bg-gray-100 text-gray-800"
                        }`}
                      >
                        {q.isActive ? "Active" : "Inactive"}
                      </span>
                    </div>
                  </div>
                  {q.isActive ? (
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => handleDeleteQuestion(q.id)}
                    >
                      Delete
                    </Button>
                  ) : (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => handleRestoreQuestion(q.id)}
                    >
                      Restore
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

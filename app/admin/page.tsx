"use client"

import { useState, useEffect } from "react"
import { useSession } from "next-auth/react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"

interface AnswerGroup {
  canonical: string
  variants: string[]
}

interface Question {
  id: string
  question: string
  correctAnswers: string[]
  answerGroups?: AnswerGroup[]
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
  const [answerGroups, setAnswerGroups] = useState<AnswerGroup[]>([
    { canonical: "", variants: [""] }
  ])
  const [useAnswerGroups, setUseAnswerGroups] = useState(false)

  // AI generation state
  const [aiPrompt, setAiPrompt] = useState("")
  const [aiCount, setAiCount] = useState(5)

  // Edit state
  const [editingQuestion, setEditingQuestion] = useState<Question | null>(null)
  const [editForm, setEditForm] = useState({
    question: "",
    correctAnswers: "",
    category: "",
    difficulty: "medium",
  })
  const [editAnswerGroups, setEditAnswerGroups] = useState<AnswerGroup[]>([])
  const [editUseAnswerGroups, setEditUseAnswerGroups] = useState(false)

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

    let requestBody: any

    if (useAnswerGroups) {
      // Filter out empty answer groups
      const validAnswerGroups = answerGroups
        .filter(group => group.canonical.trim())
        .map(group => ({
          canonical: group.canonical.trim(),
          variants: group.variants
            .map(v => v.trim())
            .filter(v => v.length > 0)
        }))
        .filter(group => group.variants.length > 0)

      // Extract all variants as correctAnswers for backwards compatibility
      const allAnswers = validAnswerGroups.flatMap(g => g.variants)

      requestBody = {
        question: newQuestion.question,
        correctAnswers: allAnswers,
        answerGroups: validAnswerGroups,
        category: newQuestion.category || null,
        difficulty: newQuestion.difficulty,
      }
    } else {
      const correctAnswersArray = newQuestion.correctAnswers
        .split(",")
        .map((a) => a.trim())
        .filter((a) => a.length > 0)

      requestBody = {
        question: newQuestion.question,
        correctAnswers: correctAnswersArray,
        category: newQuestion.category || null,
        difficulty: newQuestion.difficulty,
      }
    }

    try {
      const response = await fetch("/api/admin/questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody),
      })

      if (response.ok) {
        setNewQuestion({
          question: "",
          correctAnswers: "",
          category: "",
          difficulty: "medium",
        })
        setAnswerGroups([{ canonical: "", variants: [""] }])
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
          count: aiCount,
          customPrompt: aiPrompt || undefined,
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

  const handleEditQuestion = (question: Question) => {
    setEditingQuestion(question)
    setEditForm({
      question: question.question,
      correctAnswers: question.correctAnswers.join(", "),
      category: question.category || "",
      difficulty: question.difficulty || "medium",
    })

    if (question.answerGroups && question.answerGroups.length > 0) {
      setEditAnswerGroups(question.answerGroups)
      setEditUseAnswerGroups(true)
    } else {
      setEditAnswerGroups([{ canonical: "", variants: [""] }])
      setEditUseAnswerGroups(false)
    }
  }

  const handleSaveEdit = async () => {
    if (!editingQuestion) return

    let requestBody: any

    if (editUseAnswerGroups) {
      const validAnswerGroups = editAnswerGroups
        .filter(group => group.canonical.trim())
        .map(group => ({
          canonical: group.canonical.trim(),
          variants: group.variants
            .map(v => v.trim())
            .filter(v => v.length > 0)
        }))
        .filter(group => group.variants.length > 0)

      const allAnswers = validAnswerGroups.flatMap(g => g.variants)

      requestBody = {
        question: editForm.question,
        correctAnswers: allAnswers,
        answerGroups: validAnswerGroups,
        category: editForm.category || null,
        difficulty: editForm.difficulty,
      }
    } else {
      const correctAnswersArray = editForm.correctAnswers
        .split(",")
        .map((a) => a.trim())
        .filter((a) => a.length > 0)

      requestBody = {
        question: editForm.question,
        correctAnswers: correctAnswersArray,
        answerGroups: null,
        category: editForm.category || null,
        difficulty: editForm.difficulty,
      }
    }

    try {
      const response = await fetch(`/api/admin/questions/${editingQuestion.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody),
      })

      if (response.ok) {
        setEditingQuestion(null)
        fetchQuestions()
      }
    } catch (error) {
      console.error("Error updating question:", error)
    }
  }

  const handleCancelEdit = () => {
    setEditingQuestion(null)
    setEditForm({
      question: "",
      correctAnswers: "",
      category: "",
      difficulty: "medium",
    })
    setEditAnswerGroups([{ canonical: "", variants: [""] }])
    setEditUseAnswerGroups(false)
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
              <div className="flex items-center justify-between mb-2">
                <label className="block text-sm font-medium">
                  {useAnswerGroups ? "Answer Groups (with variants)" : "Correct Answers (comma-separated)"}
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={useAnswerGroups}
                    onChange={(e) => {
                      const newValue = e.target.checked
                      if (newValue) {
                        // Converting FROM simple TO answer variants
                        const answers = newQuestion.correctAnswers
                          .split(",")
                          .map((a) => a.trim())
                          .filter((a) => a.length > 0)

                        if (answers.length > 0) {
                          const groups = answers.map(answer => ({
                            canonical: answer,
                            variants: [answer]
                          }))
                          setAnswerGroups(groups)
                        }
                      } else {
                        // Converting FROM answer variants TO simple
                        const allVariants = answerGroups
                          .flatMap(g => g.variants)
                          .filter(v => v.trim().length > 0)
                        setNewQuestion({ ...newQuestion, correctAnswers: allVariants.join(", ") })
                      }
                      setUseAnswerGroups(newValue)
                    }}
                    className="rounded"
                  />
                  Use answer variants
                </label>
              </div>

              {!useAnswerGroups ? (
                <Input
                  value={newQuestion.correctAnswers}
                  onChange={(e) =>
                    setNewQuestion({ ...newQuestion, correctAnswers: e.target.value })
                  }
                  placeholder="John, Paul, George, Ringo"
                  required
                />
              ) : (
                <div className="space-y-3">
                  <p className="text-sm text-muted-foreground">
                    Group similar answers together (e.g., "Erie" with "Lake Erie")
                  </p>
                  {answerGroups.map((group, groupIndex) => (
                    <div key={groupIndex} className="border rounded-lg p-3 space-y-2">
                      <div>
                        <label className="text-xs font-medium">Canonical Answer</label>
                        <Input
                          value={group.canonical}
                          onChange={(e) => {
                            const updated = [...answerGroups]
                            updated[groupIndex].canonical = e.target.value
                            setAnswerGroups(updated)
                          }}
                          placeholder="Erie"
                          className="text-sm"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-medium">Variants (one per line)</label>
                        {group.variants.map((variant, variantIndex) => (
                          <Input
                            key={variantIndex}
                            value={variant}
                            onChange={(e) => {
                              const updated = [...answerGroups]
                              updated[groupIndex].variants[variantIndex] = e.target.value
                              setAnswerGroups(updated)
                            }}
                            placeholder="Erie, Lake Erie, etc."
                            className="text-sm mb-1"
                          />
                        ))}
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            const updated = [...answerGroups]
                            updated[groupIndex].variants.push("")
                            setAnswerGroups(updated)
                          }}
                          className="text-xs"
                        >
                          + Add variant
                        </Button>
                      </div>
                      {answerGroups.length > 1 && (
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          onClick={() => {
                            setAnswerGroups(answerGroups.filter((_, i) => i !== groupIndex))
                          }}
                          className="text-xs"
                        >
                          Remove group
                        </Button>
                      )}
                    </div>
                  ))}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setAnswerGroups([...answerGroups, { canonical: "", variants: [""] }])
                    }}
                  >
                    + Add Answer Group
                  </Button>
                </div>
              )}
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

            <div className="border-t pt-4 space-y-4">
              <h3 className="text-sm font-semibold">AI Generation Options</h3>
              <div>
                <label className="block text-sm font-medium mb-2">
                  Custom Prompt (optional)
                </label>
                <Input
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder="e.g., Questions about famous inventors, or questions about US geography"
                />
                <p className="text-xs text-muted-foreground mt-1">
                  Provide additional context or specific requirements for the AI
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">
                  Number of Questions
                </label>
                <Input
                  type="number"
                  min="1"
                  max="10"
                  value={aiCount}
                  onChange={(e) => setAiCount(parseInt(e.target.value) || 5)}
                />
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

      {editingQuestion && (
        <Card className="mb-8 border-blue-500">
          <CardHeader>
            <div className="flex justify-between items-center">
              <CardTitle>Edit Question</CardTitle>
              <Button variant="ghost" size="sm" onClick={handleCancelEdit}>
                Cancel
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Question</label>
                <Input
                  value={editForm.question}
                  onChange={(e) =>
                    setEditForm({ ...editForm, question: e.target.value })
                  }
                  required
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-sm font-medium">
                    {editUseAnswerGroups ? "Answer Groups (with variants)" : "Correct Answers (comma-separated)"}
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={editUseAnswerGroups}
                      onChange={(e) => {
                        const newValue = e.target.checked
                        if (newValue) {
                          // Converting FROM simple TO answer variants
                          const answers = editForm.correctAnswers
                            .split(",")
                            .map((a) => a.trim())
                            .filter((a) => a.length > 0)

                          if (answers.length > 0) {
                            const groups = answers.map(answer => ({
                              canonical: answer,
                              variants: [answer]
                            }))
                            setEditAnswerGroups(groups)
                          }
                        } else {
                          // Converting FROM answer variants TO simple
                          const allVariants = editAnswerGroups
                            .flatMap(g => g.variants)
                            .filter(v => v.trim().length > 0)
                          setEditForm({ ...editForm, correctAnswers: allVariants.join(", ") })
                        }
                        setEditUseAnswerGroups(newValue)
                      }}
                      className="rounded"
                    />
                    Use answer variants
                  </label>
                </div>

                {!editUseAnswerGroups ? (
                  <Input
                    value={editForm.correctAnswers}
                    onChange={(e) =>
                      setEditForm({ ...editForm, correctAnswers: e.target.value })
                    }
                    required
                  />
                ) : (
                  <div className="space-y-3">
                    {editAnswerGroups.map((group, groupIndex) => (
                      <div key={groupIndex} className="border rounded-lg p-3 space-y-2">
                        <div>
                          <label className="text-xs font-medium">Canonical Answer</label>
                          <Input
                            value={group.canonical}
                            onChange={(e) => {
                              const updated = [...editAnswerGroups]
                              updated[groupIndex].canonical = e.target.value
                              setEditAnswerGroups(updated)
                            }}
                            className="text-sm"
                          />
                        </div>
                        <div>
                          <label className="text-xs font-medium">Variants</label>
                          {group.variants.map((variant, variantIndex) => (
                            <Input
                              key={variantIndex}
                              value={variant}
                              onChange={(e) => {
                                const updated = [...editAnswerGroups]
                                updated[groupIndex].variants[variantIndex] = e.target.value
                                setEditAnswerGroups(updated)
                              }}
                              className="text-sm mb-1"
                            />
                          ))}
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              const updated = [...editAnswerGroups]
                              updated[groupIndex].variants.push("")
                              setEditAnswerGroups(updated)
                            }}
                            className="text-xs"
                          >
                            + Add variant
                          </Button>
                        </div>
                        {editAnswerGroups.length > 1 && (
                          <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            onClick={() => {
                              setEditAnswerGroups(editAnswerGroups.filter((_, i) => i !== groupIndex))
                            }}
                            className="text-xs"
                          >
                            Remove group
                          </Button>
                        )}
                      </div>
                    ))}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setEditAnswerGroups([...editAnswerGroups, { canonical: "", variants: [""] }])
                      }}
                    >
                      + Add Answer Group
                    </Button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Category</label>
                  <Input
                    value={editForm.category}
                    onChange={(e) =>
                      setEditForm({ ...editForm, category: e.target.value })
                    }
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">Difficulty</label>
                  <select
                    className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
                    value={editForm.difficulty}
                    onChange={(e) =>
                      setEditForm({ ...editForm, difficulty: e.target.value })
                    }
                  >
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                </div>
              </div>

              <div className="flex gap-2">
                <Button onClick={handleSaveEdit} className="flex-1">
                  Save Changes
                </Button>
                <Button variant="outline" onClick={handleCancelEdit}>
                  Cancel
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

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
                      {q.answerGroups && q.answerGroups.length > 0 ? (
                        <div>
                          <strong>Answer groups:</strong>
                          <ul className="ml-4 mt-1">
                            {q.answerGroups.map((group, idx) => (
                              <li key={idx}>
                                <span className="font-medium">{group.canonical}</span>
                                {" "}({group.variants.join(", ")})
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : (
                        <div>Correct answers: {q.correctAnswers.join(", ")}</div>
                      )}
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
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleEditQuestion(q)}
                    >
                      Edit
                    </Button>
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
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

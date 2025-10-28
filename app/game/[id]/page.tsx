"use client"

import { useState, useEffect, useRef } from "react"
import { useSession } from "next-auth/react"
import { useParams, useRouter } from "next/navigation"
import { useSocket } from "@/lib/socket"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"

interface Game {
  id: string
  code: string
  status: string
  currentQuestion: number
  players: Array<{
    id: string
    displayName: string
    score: number
  }>
  questions: Array<{
    id: string
    order: number
    question: {
      id: string
      question: string
      correctAnswers: string[]
    }
  }>
}

export default function GamePage() {
  const params = useParams()
  const router = useRouter()
  const { data: session } = useSession()
  const { socket, isConnected } = useSocket()

  const [game, setGame] = useState<Game | null>(null)
  const [loading, setLoading] = useState(true)
  const [currentAnswer, setCurrentAnswer] = useState("")
  const [hasAnswered, setHasAnswered] = useState(false)
  const [timeLeft, setTimeLeft] = useState<number | null>(null)
  const [revealedAnswers, setRevealedAnswers] = useState<any>(null)
  const [isAdvancing, setIsAdvancing] = useState(false)
  const hasJoinedRoom = useRef(false)

  useEffect(() => {
    if (session) {
      fetchGame()
    }
  }, [session])

  useEffect(() => {
    if (socket && game && !hasJoinedRoom.current) {
      console.log(`Joining game room: ${game.id}`)
      socket.emit("join-game", game.id)
      hasJoinedRoom.current = true

      socket.on("game-started", () => {
        fetchGame()
      })

      socket.on("player-joined", () => {
        fetchGame()
      })

      socket.on("question-revealed", ({ questionNumber, question }) => {
        setHasAnswered(false)
        setCurrentAnswer("")
        fetchGame()
      })

      socket.on("timer-started", ({ duration }) => {
        setTimeLeft(duration)
      })

      socket.on("time-expired", () => {
        setTimeLeft(0)
      })

      socket.on("reveal-phase-started", () => {
        fetchGame()
      })

      socket.on("answers-revealed", ({ answers, scores }) => {
        setRevealedAnswers({ answers, scores })
      })

      socket.on("game-ended", ({ finalScores }) => {
        fetchGame()
      })

      return () => {
        console.log(`Leaving game room: ${game.id}`)
        socket.emit("leave-game", game.id)
        hasJoinedRoom.current = false
        socket.off("game-started")
        socket.off("player-joined")
        socket.off("question-revealed")
        socket.off("timer-started")
        socket.off("time-expired")
        socket.off("reveal-phase-started")
        socket.off("answers-revealed")
        socket.off("game-ended")
      }
    }
  }, [socket, game?.id])

  useEffect(() => {
    const isGameCreator = session?.user?.id === (game as any)?.createdById

    if (timeLeft !== null && timeLeft > 0) {
      const timer = setTimeout(() => {
        setTimeLeft(timeLeft - 1)
      }, 1000)
      return () => clearTimeout(timer)
    } else if (timeLeft === 0 && isGameCreator && game?.status === "in_progress") {
      // Timer expired - host advances to next question
      handleAdvanceQuestion()
    }
  }, [timeLeft, session?.user?.id, game?.status])

  const fetchGame = async () => {
    try {
      const response = await fetch(`/api/games/${params.id}`)
      if (response.ok) {
        const data = await response.json()
        setGame(data)
        return data
      }
    } catch (error) {
      console.error("Error fetching game:", error)
    } finally {
      setLoading(false)
    }
    return null
  }

  const handleStartGame = async () => {
    try {
      const response = await fetch(`/api/games/${params.id}/start`, {
        method: "POST",
      })
      if (response.ok && socket) {
        socket.emit("start-game", game?.id)
        // Show first question
        if (game?.questions[0]) {
          socket.emit("show-question", {
            gameId: game.id,
            questionNumber: 0,
            question: game.questions[0].question,
          })
          socket.emit("start-timer", { gameId: game.id, duration: 15 })
        }
      }
    } catch (error) {
      console.error("Error starting game:", error)
    }
  }

  const handleSubmitAnswer = async () => {
    if (!currentAnswer.trim() || !game) return

    const currentQuestion = game.questions[game.currentQuestion]
    if (!currentQuestion) return

    try {
      const response = await fetch(`/api/games/${game.id}/submit-answer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gameQuestionId: currentQuestion.id,
          answer: currentAnswer,
        }),
      })

      if (response.ok && socket) {
        setHasAnswered(true)
        const currentPlayer = game.players.find(
          (p) => p.id === session?.user?.id
        )
        socket.emit("answer-submitted", {
          gameId: game.id,
          playerId: session?.user?.id,
          playerName: currentPlayer?.displayName || "Player",
        })
      }
    } catch (error) {
      console.error("Error submitting answer:", error)
    }
  }

  const handleAdvanceQuestion = async () => {
    if (!game || isAdvancing) {
      console.log("Skipping advance - already advancing or no game")
      return
    }

    console.log(`Advancing from question ${game.currentQuestion + 1} of ${game.questions.length}`)
    setIsAdvancing(true)

    try {
      const response = await fetch(`/api/games/${game.id}/advance`, {
        method: "POST",
      })

      if (response.ok && socket) {
        const data = await response.json()
        console.log("Advance response:", data)

        // Emit reveal phase with scores
        socket.emit("reveal-answers", {
          gameId: game.id,
          answers: data.scores,
          scores: data.scores,
        })

        // Wait 5 seconds to show results
        setTimeout(async () => {
          if (data.status === "completed") {
            // Game complete
            console.log("Game completed!")
            socket.emit("game-complete", {
              gameId: game.id,
              finalScores: data.scores,
            })
            await fetchGame()
            setIsAdvancing(false)
          } else if (data.status === "next_question") {
            // Move to next question and get updated game state
            console.log(`Moving to question ${data.questionIndex + 1}`)
            const updatedGame = await fetchGame()
            if (updatedGame) {
              const nextQuestion = updatedGame.questions[data.questionIndex]
              if (nextQuestion && socket) {
                setHasAnswered(false)
                setCurrentAnswer("")
                setRevealedAnswers(null)
                socket.emit("show-question", {
                  gameId: updatedGame.id,
                  questionNumber: data.questionIndex,
                  question: nextQuestion.question,
                })
                socket.emit("start-timer", { gameId: updatedGame.id, duration: 15 })
              }
            }
            setIsAdvancing(false)
          }
        }, 5000)
      }
    } catch (error) {
      console.error("Error advancing question:", error)
      setIsAdvancing(false)
    }
  }

  if (loading) {
    return <div className="p-8">Loading...</div>
  }

  if (!game) {
    return <div className="p-8">Game not found</div>
  }

  const isCreator = session?.user?.id === (game as any).createdById
  const currentQuestion =
    game.questions[game.currentQuestion]?.question

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-50 p-8">
      <div className="max-w-4xl mx-auto">
        <Card className="mb-6">
          <CardHeader>
            <div className="flex justify-between items-center">
              <CardTitle className="text-2xl">Game Code: {game.code}</CardTitle>
              <div className="text-sm">
                <span className={isConnected ? "text-green-600" : "text-red-600"}>
                  {isConnected ? "● Connected" : "● Disconnected"}
                </span>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="mb-4">
              <h3 className="font-semibold mb-2">Players ({game.players.length})</h3>
              <div className="flex flex-wrap gap-2">
                {game.players.map((player) => (
                  <div
                    key={player.id}
                    className="px-3 py-2 bg-blue-100 rounded-lg"
                  >
                    {player.displayName}
                    {game.status === "completed" && ` - ${player.score} pts`}
                  </div>
                ))}
              </div>
            </div>

            {(game.status === "waiting" || game.status === "pending") && isCreator && (
              <Button onClick={handleStartGame} className="w-full">
                Start Game
              </Button>
            )}

            {(game.status === "waiting" || game.status === "pending") && !isCreator && (
              <div className="text-center text-muted-foreground">
                Waiting for host to start the game...
              </div>
            )}
          </CardContent>
        </Card>

        {game.status === "in_progress" && currentQuestion && (
          <Card>
            <CardHeader>
              <CardTitle>
                Question {game.currentQuestion + 1} of {game.questions.length}
              </CardTitle>
              {timeLeft !== null && (
                <div className="text-2xl font-bold text-center mt-4">
                  {timeLeft}s
                </div>
              )}
            </CardHeader>
            <CardContent>
              <div className="text-xl mb-6 text-center">
                {currentQuestion.question}
              </div>

              {!hasAnswered ? (
                <div className="space-y-4">
                  <Input
                    value={currentAnswer}
                    onChange={(e) => setCurrentAnswer(e.target.value)}
                    placeholder="Your answer..."
                    onKeyPress={(e) => {
                      if (e.key === "Enter") handleSubmitAnswer()
                    }}
                  />
                  <Button
                    onClick={handleSubmitAnswer}
                    className="w-full"
                    disabled={!currentAnswer.trim()}
                  >
                    Submit Answer
                  </Button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="text-center text-green-600 font-semibold">
                    Answer submitted! Waiting for other players...
                  </div>
                  {isCreator && (
                    <Button
                      onClick={handleAdvanceQuestion}
                      className="w-full"
                      variant="secondary"
                      disabled={isAdvancing}
                    >
                      {isAdvancing ? "Advancing..." : "Continue to Next Question"}
                    </Button>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {revealedAnswers && (
          <Card>
            <CardHeader>
              <CardTitle>Question Results</CardTitle>
              <CardDescription>Next question in a moment...</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {revealedAnswers.scores.map((score: any) => (
                  <div
                    key={score.playerId}
                    className="p-4 border rounded-lg"
                  >
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="font-semibold">{score.playerName}</div>
                        <div className="text-sm">
                          Answer: {score.answer || "(no answer)"}
                        </div>
                      </div>
                      <div className="text-right">
                        <div
                          className={`font-semibold ${
                            score.isCorrect ? "text-green-600" : "text-red-600"
                          }`}
                        >
                          {score.isCorrect ? "✓ Correct" : "✗ Wrong"}
                        </div>
                        <div className="text-lg font-bold">{score.points} pts</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {game.status === "completed" && (
          <>
            <Card className="mb-6">
              <CardHeader>
                <CardTitle className="text-center text-3xl">
                  Game Over!
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {[...game.players]
                    .sort((a, b) => a.score - b.score)
                    .map((player, index) => (
                      <div
                        key={player.id}
                        className={`p-4 rounded-lg ${
                          index === 0
                            ? "bg-yellow-100 border-2 border-yellow-400"
                            : "bg-gray-100"
                        }`}
                      >
                        <div className="flex justify-between items-center">
                          <span className="font-semibold">
                            {index + 1}. {player.displayName}
                          </span>
                          <span className="text-xl">{player.score} points</span>
                        </div>
                      </div>
                    ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Question Review</CardTitle>
                <CardDescription>See how everyone answered each question</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-6">
                  {game.questions.map((gameQuestion, index) => {
                    // Get all answers for this question
                    const questionAnswers = game.players.map((player) => {
                      const answer = (player as any).answers?.find(
                        (a: any) => a.gameQuestionId === gameQuestion.id
                      )
                      return {
                        playerName: player.displayName,
                        answer: answer?.answer || "(no answer)",
                        isCorrect: answer?.isCorrect || false,
                        points: answer?.points || 0,
                      }
                    })

                    return (
                      <div key={gameQuestion.id} className="border rounded-lg p-4">
                        <h3 className="font-semibold text-lg mb-3">
                          Question {index + 1}: {gameQuestion.question.question}
                        </h3>
                        <div className="text-sm text-muted-foreground mb-4">
                          Correct answers: {gameQuestion.question.correctAnswers.join(", ")}
                        </div>
                        <div className="space-y-2">
                          {questionAnswers.map((qa, i) => (
                            <div
                              key={i}
                              className="flex justify-between items-center p-3 bg-gray-50 rounded"
                            >
                              <div>
                                <div className="font-medium">{qa.playerName}</div>
                                <div className="text-sm">{qa.answer}</div>
                              </div>
                              <div className="text-right">
                                <div
                                  className={`text-sm font-semibold ${
                                    qa.isCorrect ? "text-green-600" : "text-red-600"
                                  }`}
                                >
                                  {qa.isCorrect ? "✓ Correct" : "✗ Wrong"}
                                </div>
                                <div className="text-lg font-bold">{qa.points} pts</div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </div>
  )
}

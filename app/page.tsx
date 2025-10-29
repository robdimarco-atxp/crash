"use client"

import { useState } from "react"
import { useSession, signIn } from "next-auth/react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

export default function Home() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const [joinCode, setJoinCode] = useState("")
  const [displayName, setDisplayName] = useState("")
  const [showJoinForm, setShowJoinForm] = useState(false)
  const [loading, setLoading] = useState(false)

  const handleCreateGame = async () => {
    if (!session) {
      signIn()
      return
    }

    setLoading(true)
    try {
      const response = await fetch("/api/games/create", {
        method: "POST",
      })

      if (response.ok) {
        const data = await response.json()
        // Join the game
        const joinResponse = await fetch("/api/games/join", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            code: data.code,
            displayName: session.user?.name || "Player",
          }),
        })

        if (joinResponse.ok) {
          router.push(`/game/${data.gameId}`)
        }
      }
    } catch (error) {
      console.error("Error creating game:", error)
    } finally {
      setLoading(false)
    }
  }

  const handleJoinGame = async () => {
    if (!session) {
      signIn()
      return
    }

    if (!joinCode || !displayName) return

    setLoading(true)
    try {
      const response = await fetch("/api/games/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: joinCode.toUpperCase(),
          displayName,
        }),
      })

      if (response.ok) {
        const data = await response.json()
        router.push(`/game/${data.gameId}`)
      } else {
        const error = await response.json()
        alert(error.error || "Failed to join game")
      }
    } catch (error) {
      console.error("Error joining game:", error)
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-8 bg-gradient-to-br from-blue-50 to-purple-50">
      <div className="max-w-2xl w-full">
        <div className="text-center mb-12">
          <h1 className="text-6xl font-bold mb-4 bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
            Crash
          </h1>
          <p className="text-xl text-muted-foreground">
            The trivia game where the lowest score wins
          </p>
        </div>

        {!session ? (
          <Card>
            <CardHeader>
              <CardTitle>Welcome to Crash!</CardTitle>
              <CardDescription>Sign in to create or join a game</CardDescription>
            </CardHeader>
            <CardContent>
              <Button onClick={() => signIn()} className="w-full">
                Sign In
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Create New Game</CardTitle>
                <CardDescription>
                  Start a new game and invite your friends
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button
                  onClick={handleCreateGame}
                  className="w-full"
                  disabled={loading}
                >
                  {loading ? "Creating..." : "Create Game"}
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Join Game</CardTitle>
                <CardDescription>
                  Enter a game code to join an existing game
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-2">
                    Game Code
                  </label>
                  <Input
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="ABCD12"
                    maxLength={6}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">
                    Your Display Name
                  </label>
                  <Input
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder={session.user?.name || "Enter your name"}
                  />
                </div>

                <Button
                  onClick={handleJoinGame}
                  className="w-full"
                  disabled={!joinCode || !displayName || loading}
                >
                  {loading ? "Joining..." : "Join Game"}
                </Button>
              </CardContent>
            </Card>

            {(session.user as any)?.role === "admin" && (
              <div className="text-center">
                <Button
                  variant="link"
                  onClick={() => router.push("/admin")}
                >
                  Admin Dashboard
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  )
}

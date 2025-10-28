const { createServer } = require("http")
const { parse } = require("url")
const next = require("next")
const { Server } = require("socket.io")

const dev = process.env.NODE_ENV !== "production"
const hostname = "localhost"
const port = process.env.PORT || 3000

const app = next({ dev, hostname, port })
const handle = app.getRequestHandler()

app.prepare().then(() => {
  const httpServer = createServer(async (req, res) => {
    try {
      const parsedUrl = parse(req.url, true)
      await handle(req, res, parsedUrl)
    } catch (err) {
      console.error("Error occurred handling", req.url, err)
      res.statusCode = 500
      res.end("internal server error")
    }
  })

  const io = new Server(httpServer, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"],
    },
  })

  io.on("connection", (socket) => {
    console.log("Client connected:", socket.id)

    // Join a game room
    socket.on("join-game", (gameId) => {
      socket.join(gameId)
      console.log(`Socket ${socket.id} joined game ${gameId}`)
      io.to(gameId).emit("player-joined", { socketId: socket.id })
    })

    // Leave a game room
    socket.on("leave-game", (gameId) => {
      socket.leave(gameId)
      console.log(`Socket ${socket.id} left game ${gameId}`)
    })

    // Game started event
    socket.on("start-game", (gameId) => {
      io.to(gameId).emit("game-started")
      console.log(`Game ${gameId} started`)
    })

    // Show question to all players
    socket.on("show-question", ({ gameId, questionNumber, question }) => {
      io.to(gameId).emit("question-revealed", { questionNumber, question })
      console.log(`Question ${questionNumber} revealed in game ${gameId}`)
    })

    // Start timer
    socket.on("start-timer", ({ gameId, duration }) => {
      io.to(gameId).emit("timer-started", { duration })
    })

    // Time's up
    socket.on("times-up", (gameId) => {
      io.to(gameId).emit("time-expired")
      console.log(`Time expired for game ${gameId}`)
    })

    // Answer submitted (broadcast to room so everyone knows)
    socket.on("answer-submitted", ({ gameId, playerId, playerName }) => {
      io.to(gameId).emit("player-answered", { playerId, playerName })
      console.log(`Player ${playerName} submitted answer in game ${gameId}`)
    })

    // Start reveal phase
    socket.on("start-reveal", ({ gameId, questionNumber }) => {
      io.to(gameId).emit("reveal-phase-started", { questionNumber })
      console.log(`Reveal phase started for question ${questionNumber} in game ${gameId}`)
    })

    // Show answers during reveal
    socket.on("reveal-answers", ({ gameId, answers, scores }) => {
      io.to(gameId).emit("answers-revealed", { answers, scores })
      console.log(`Answers revealed in game ${gameId}`)
    })

    // Game completed
    socket.on("game-complete", ({ gameId, finalScores }) => {
      io.to(gameId).emit("game-ended", { finalScores })
      console.log(`Game ${gameId} completed`)
    })

    socket.on("disconnect", () => {
      console.log("Client disconnected:", socket.id)
    })
  })

  httpServer
    .once("error", (err) => {
      console.error(err)
      process.exit(1)
    })
    .listen(port, () => {
      console.log(`> Ready on http://${hostname}:${port}`)
    })
})

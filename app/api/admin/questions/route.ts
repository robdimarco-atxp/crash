import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

// GET all questions
export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      )
    }

    // Check if user is admin
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
    })

    if (user?.role !== "admin") {
      return NextResponse.json(
        { error: "Admin access required" },
        { status: 403 }
      )
    }

    const { searchParams } = new URL(request.url)
    const category = searchParams.get("category")
    const difficulty = searchParams.get("difficulty")
    const includeInactive = searchParams.get("includeInactive") === "true"

    const questions = await prisma.question.findMany({
      where: {
        ...(category && { category }),
        ...(difficulty && { difficulty }),
        // By default, only show active questions
        ...(!includeInactive && { isActive: true }),
      },
      orderBy: {
        createdAt: "desc",
      },
    })

    return NextResponse.json(questions)
  } catch (error) {
    console.error("Error fetching questions:", error)
    return NextResponse.json(
      { error: "Failed to fetch questions" },
      { status: 500 }
    )
  }
}

// CREATE new question
export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      )
    }

    // Check if user is admin
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
    })

    if (user?.role !== "admin") {
      return NextResponse.json(
        { error: "Admin access required" },
        { status: 403 }
      )
    }

    const body = await request.json()
    const { question, correctAnswers, answerGroups, category, difficulty } = body

    if (!question || !correctAnswers || correctAnswers.length === 0) {
      return NextResponse.json(
        { error: "Question and at least one correct answer are required" },
        { status: 400 }
      )
    }

    const newQuestion = await prisma.question.create({
      data: {
        question,
        correctAnswers,
        answerGroups: answerGroups || undefined,
        category,
        difficulty,
        createdBy: session.user.id,
      },
    })

    return NextResponse.json(newQuestion)
  } catch (error) {
    console.error("Error creating question:", error)
    return NextResponse.json(
      { error: "Failed to create question" },
      { status: 500 }
    )
  }
}

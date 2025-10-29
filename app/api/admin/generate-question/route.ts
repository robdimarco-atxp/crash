import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { createOpenAICompatible } from "@ai-sdk/openai-compatible"
import { generateText } from "ai"

const ATXP_CONNECTION_STRING = process.env.ATXP_CONNECTION_STRING || ""

const atxp = createOpenAICompatible({
  name: "atxp-llm",
  apiKey: ATXP_CONNECTION_STRING,
  baseURL: "https://llm.atxp.ai/v1",
})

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

    if (!ATXP_CONNECTION_STRING) {
      return NextResponse.json(
        { error: "ATXP_CONNECTION_STRING environment variable is not configured" },
        { status: 500 }
      )
    }

    const body = await request.json()
    const { category, difficulty, count = 5, customPrompt } = body

    const prompt = `You are a trivia question generator. Return only valid JSON, no markdown formatting or explanations.

Generate ${count} trivia questions for a game where players need to name common answers. Each question should have multiple correct answers (like "Name a Beatle" could have John, Paul, George, or Ringo as correct answers).

${category ? `Category: ${category}` : ""}
${difficulty ? `Difficulty: ${difficulty}` : ""}
${customPrompt ? `Additional context: ${customPrompt}` : ""}

Return a JSON object with a "questions" array in this format:
{
  "questions": [
    {
      "question": "Name one of the Great Lakes",
      "correctAnswers": ["Superior", "Michigan", "Huron", "Erie", "Ontario", "Lake Superior", "Lake Michigan", "Lake Huron", "Lake Erie", "Lake Ontario"],
      "answerGroups": [
        {
          "canonical": "Superior",
          "variants": ["Superior", "Lake Superior"]
        },
        {
          "canonical": "Michigan",
          "variants": ["Michigan", "Lake Michigan"]
        },
        {
          "canonical": "Huron",
          "variants": ["Huron", "Lake Huron"]
        },
        {
          "canonical": "Erie",
          "variants": ["Erie", "Lake Erie"]
        },
        {
          "canonical": "Ontario",
          "variants": ["Ontario", "Lake Ontario"]
        }
      ],
      "category": "Geography",
      "difficulty": "easy"
    }
  ]
}

Requirements:
- Each question should have 3-6 correct answers
- Include answerGroups to group similar answer variants (e.g., "Erie" and "Lake Erie" should be the same answer)
- For each answer, provide common variants (with/without prefixes like "Lake", "Mount", "The", etc.)
- Questions should be clear and unambiguous
- Correct answers should be commonly known
- Answers should be single words or short phrases`

    const { text } = await generateText({
      model: atxp("gpt-4o"),
      prompt,
    })

    // Clean up any markdown formatting
    const cleanedText = text
      .trim()
      .replace(/```json\n?/g, "")
      .replace(/```\n?/g, "")

    // Parse the JSON response
    let questions
    try {
      const parsed = JSON.parse(cleanedText)
      questions = parsed.questions || parsed
    } catch (e) {
      throw new Error("Failed to parse LLM response as JSON")
    }

    return NextResponse.json({ questions })
  } catch (error) {
    console.error("Error generating questions:", error)
    return NextResponse.json(
      {
        error: "Failed to generate questions",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    )
  }
}

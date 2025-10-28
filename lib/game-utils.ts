/**
 * Generate a random 6-character game code
 */
export function generateGameCode(): string {
  const characters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789" // Exclude similar looking characters
  let code = ""
  for (let i = 0; i < 6; i++) {
    code += characters.charAt(Math.floor(Math.random() * characters.length))
  }
  return code
}

/**
 * Select N random questions from the database
 */
export async function selectRandomQuestions(
  prisma: any,
  count: number = 10
): Promise<string[]> {
  // Get total count of active questions
  const totalQuestions = await prisma.question.count({
    where: { isActive: true },
  })

  if (totalQuestions < count) {
    throw new Error(
      `Not enough questions available. Need ${count}, have ${totalQuestions}`
    )
  }

  // Get all question IDs
  const allQuestions = await prisma.question.findMany({
    where: { isActive: true },
    select: { id: true },
  })

  // Shuffle and take first N
  const shuffled = allQuestions.sort(() => Math.random() - 0.5)
  return shuffled.slice(0, count).map((q: any) => q.id)
}

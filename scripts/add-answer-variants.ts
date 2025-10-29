import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

interface AnswerGroup {
  canonical: string
  variants: string[]
}

async function updateQuestionsWithVariants() {
  // Fetch all active questions
  const questions = await prisma.question.findMany({
    where: { isActive: true }
  })

  console.log(`Found ${questions.length} questions to process\n`)

  for (const question of questions) {
    console.log(`\nQuestion: ${question.question}`)
    console.log(`Current answers: ${question.correctAnswers.join(', ')}`)

    // Create answer groups based on the question type
    const answerGroups: AnswerGroup[] = []
    const processedCanonicals = new Set<string>()

    // Check if this looks like it needs variants (e.g., has "Lake", "Mount", etc.)
    for (const answer of question.correctAnswers) {
      const trimmed = answer.trim()
      let canonical = trimmed
      const variants: string[] = []

      // Normalize to get the base canonical form
      if (trimmed.toLowerCase().startsWith('lake ')) {
        // "Lake Erie" -> canonical = "Erie"
        canonical = trimmed.replace(/^lake\s+/i, '').trim()
      } else if (trimmed.toLowerCase().startsWith('mount ')) {
        // "Mount Everest" -> canonical = "Everest"
        canonical = trimmed.replace(/^mount\s+/i, '').trim()
      } else if (trimmed.toLowerCase().startsWith('mt ')) {
        // "Mt Everest" -> canonical = "Everest"
        canonical = trimmed.replace(/^mt\.?\s+/i, '').trim()
      }

      // Skip if we already processed this canonical answer
      const canonicalLower = canonical.toLowerCase()
      if (processedCanonicals.has(canonicalLower)) {
        continue
      }
      processedCanonicals.add(canonicalLower)

      // Add the canonical and common variants
      variants.push(canonical)

      // Add variants with prefixes for lakes
      if (question.question.toLowerCase().includes('great lake') ||
          question.question.toLowerCase().includes('lake')) {
        if (!canonical.toLowerCase().startsWith('lake ')) {
          variants.push(`Lake ${canonical}`)
        }
      }

      // Add variants with prefixes for mountains
      if (question.question.toLowerCase().includes('mountain') ||
          question.question.toLowerCase().includes('mount')) {
        if (!canonical.toLowerCase().startsWith('mount ') && !canonical.toLowerCase().startsWith('mt ')) {
          variants.push(`Mount ${canonical}`)
          variants.push(`Mt ${canonical}`)
        }
      }

      // Remove duplicates and normalize case for comparison
      const uniqueVariants = Array.from(new Set(variants))

      answerGroups.push({
        canonical,
        variants: uniqueVariants
      })
    }

    console.log('Answer groups created:')
    answerGroups.forEach((group, idx) => {
      console.log(`  ${idx + 1}. ${group.canonical}: [${group.variants.join(', ')}]`)
    })

    // Update the question
    await prisma.question.update({
      where: { id: question.id },
      data: { answerGroups: answerGroups as any }
    })

    console.log('✓ Updated')
  }

  console.log('\n✅ All questions updated!')
}

updateQuestionsWithVariants()
  .then(() => {
    console.log('\nDone!')
    process.exit(0)
  })
  .catch((error) => {
    console.error('Error:', error)
    process.exit(1)
  })

import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

const sampleQuestions = [
  {
    question: "Name one of the Beatles",
    correctAnswers: ["John", "Paul", "George", "Ringo", "John Lennon", "Paul McCartney", "George Harrison", "Ringo Starr"],
    category: "Music",
    difficulty: "easy"
  },
  {
    question: "Name a primary color",
    correctAnswers: ["Red", "Blue", "Yellow"],
    category: "General Knowledge",
    difficulty: "easy"
  },
  {
    question: "Name a US state that starts with 'C'",
    correctAnswers: ["California", "Colorado", "Connecticut"],
    category: "Geography",
    difficulty: "medium"
  },
  {
    question: "Name one of the original Avengers from the first movie",
    correctAnswers: ["Iron Man", "Captain America", "Thor", "Hulk", "Black Widow", "Hawkeye", "Tony Stark", "Steve Rogers"],
    category: "Movies",
    difficulty: "easy"
  },
  {
    question: "Name a planet in our solar system",
    correctAnswers: ["Mercury", "Venus", "Earth", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune"],
    category: "Science",
    difficulty: "easy"
  },
  {
    question: "Name one of the seven continents",
    correctAnswers: ["Africa", "Antarctica", "Asia", "Europe", "North America", "South America", "Australia", "Oceania"],
    category: "Geography",
    difficulty: "easy"
  },
  {
    question: "Name a programming language",
    correctAnswers: ["JavaScript", "Python", "Java", "C++", "C#", "Ruby", "Go", "TypeScript", "PHP", "Swift", "Kotlin", "Rust"],
    category: "Technology",
    difficulty: "medium"
  },
  {
    question: "Name one of the original starter Pokemon",
    correctAnswers: ["Bulbasaur", "Charmander", "Squirtle"],
    category: "Gaming",
    difficulty: "medium"
  },
  {
    question: "Name a day of the week",
    correctAnswers: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
    category: "General Knowledge",
    difficulty: "easy"
  },
  {
    question: "Name a country in South America",
    correctAnswers: ["Brazil", "Argentina", "Colombia", "Peru", "Chile", "Venezuela", "Ecuador", "Bolivia", "Paraguay", "Uruguay", "Guyana", "Suriname"],
    category: "Geography",
    difficulty: "medium"
  },
  {
    question: "Name one of the Great Lakes",
    correctAnswers: ["Superior", "Michigan", "Huron", "Erie", "Ontario", "Lake Superior", "Lake Michigan", "Lake Huron", "Lake Erie", "Lake Ontario"],
    category: "Geography",
    difficulty: "medium"
  },
  {
    question: "Name a Marvel superhero",
    correctAnswers: ["Spider-Man", "Iron Man", "Captain America", "Thor", "Hulk", "Black Widow", "Wolverine", "Black Panther", "Doctor Strange", "Ant-Man"],
    category: "Movies",
    difficulty: "easy"
  },
  {
    question: "Name one of the four seasons",
    correctAnswers: ["Spring", "Summer", "Fall", "Autumn", "Winter"],
    category: "General Knowledge",
    difficulty: "easy"
  },
  {
    question: "Name a Hogwarts house from Harry Potter",
    correctAnswers: ["Gryffindor", "Slytherin", "Hufflepuff", "Ravenclaw"],
    category: "Movies",
    difficulty: "easy"
  },
  {
    question: "Name a vowel",
    correctAnswers: ["A", "E", "I", "O", "U"],
    category: "General Knowledge",
    difficulty: "easy"
  }
]

async function main() {
  console.log('Start seeding...')

  for (const q of sampleQuestions) {
    const question = await prisma.question.create({
      data: q,
    })
    console.log(`Created question: ${question.question}`)
  }

  console.log('Seeding finished.')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })

import type { Metadata } from "next"
import { Inter } from "next/font/google"
import "./globals.css"
import { AuthProvider } from "@/components/providers/session-provider"
import { SocketProvider } from "@/lib/socket"

const inter = Inter({ subsets: ["latin"] })

export const metadata: Metadata = {
  title: "Crash - Trivia Game",
  description: "A unique trivia game where the lowest score wins",
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className={inter.className}>
        <AuthProvider>
          <SocketProvider>{children}</SocketProvider>
        </AuthProvider>
      </body>
    </html>
  )
}

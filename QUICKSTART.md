# Quick Start Guide

Get Crash trivia game running in 5 minutes!

## Prerequisites

- PostgreSQL installed and running
- Node.js 18+ installed

## Steps

### 1. Install Dependencies

```bash
npm install --legacy-peer-deps
```

### 2. Set Up Environment Variables

Create a `.env` file in the root directory:

```env
# Required: Database
DATABASE_URL="postgresql://user:password@localhost:5432/crash_trivia"

# Required: NextAuth
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="generate-a-secret-with-openssl-rand-base64-32"

# Required: Google OAuth
# Get these from Google Cloud Console
GOOGLE_CLIENT_ID="your-google-client-id"
GOOGLE_CLIENT_SECRET="your-google-client-secret"

# Optional: For AI question generation
ATXP_CONNECTION_STRING="your-atxp-connection-string"
```

### 3. Set Up Database

```bash
# Generate Prisma client
npm run db:generate

# Create tables
npm run db:push

# Add sample questions (optional but recommended)
npm run db:seed
```

### 4. Start the Server

```bash
npm run dev
```

Visit `http://localhost:3000`

### 5. Make Yourself Admin

1. Sign in with Google or GitHub
2. Open your database client (or use `npm run db:studio`)
3. Find your user in the `User` table
4. Update the `role` field to `"admin"`

```sql
UPDATE "User" SET role = 'admin' WHERE email = 'your-email@example.com';
```

### 6. Add Questions

1. Visit `http://localhost:3000/admin`
2. Create questions manually or use AI generation
3. Each question needs multiple correct answers

### 7. Play!

1. Go back to homepage
2. Click "Create Game"
3. Share the game code with friends
4. Have them join at `http://localhost:3000`
5. Once everyone's joined, click "Start Game"
6. Answer questions and see who wins with the lowest score!

## Getting Google OAuth Credentials

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project (or select existing one)
3. Enable Google+ API (or Google Identity Services)
4. Go to Credentials → Create Credentials → OAuth 2.0 Client ID
5. Application type: Web application
6. Authorized JavaScript origins: `http://localhost:3000`
7. Authorized redirect URIs: `http://localhost:3000/api/auth/callback/google`
8. Copy Client ID and Client Secret to `.env`

## Troubleshooting

### Database connection error

- Make sure PostgreSQL is running
- Check your `DATABASE_URL` is correct
- Try connecting with `psql` or a database client

### OAuth not working

- Double-check your OAuth credentials
- Make sure callback URLs match exactly
- For Google: Enable Google+ API

### Questions not loading

- Run `npm run db:seed` to add sample questions
- Or manually add questions via `/admin`

### Socket.io connection issues

- Make sure you're running `npm run dev` (not `next dev`)
- Check browser console for WebSocket errors
- Ensure port 3000 is not blocked by firewall

## Next Steps

- Invite friends to play!
- Create custom questions for your group
- Check out the full README for deployment options
- Consider adding more OAuth providers

## Need Help?

- Check the main README.md for detailed documentation
- Review the API routes in `/app/api`
- Open an issue on GitHub

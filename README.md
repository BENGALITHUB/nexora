# NEXORA

MERN application organized as a modular monolith with customer, provider, and admin experiences.

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS, Redux Toolkit, React Router v7, Zod
- **Backend**: Node.js, Express 5, TypeScript, MongoDB Atlas & Mongoose, Socket.IO, Zod, JWT
- **Realtime**: Socket.IO for in-app messaging and status notifications

## Environment Setup & Configuration

Detailed configuration documentation, environment variable reference tables, secret generation instructions, and MongoDB Atlas setup can be found in:

📄 **[ENVIRONMENT.md](ENVIRONMENT.md)**

### Quick Start

1. **Configure Environment Files**:

   ```bash
   # Copy example files
   cp client/.env.example client/.env
   cp server/.env.example server/.env
   ```

   Fill in `server/.env` with your MongoDB Atlas URI and cryptographically secure secrets.

2. **Start Backend**:

   ```bash
   cd server
   npm run build
   npm start
   ```

3. **Start Frontend**:
   ```bash
   cd client
   npm run dev
   ```

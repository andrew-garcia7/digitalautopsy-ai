# DigitalAutopsy AI

An AI-powered post-mortem platform for explaining **why projects failed** using LLM reasoning and heuristics (no predictive AI, no model training).

## Problem → Solution
- **Problem:** Teams struggle to piece together failure signals (logs, commits, notes) into a clear root-cause narrative.
- **Solution:** A 6-step explainable analysis pipeline that ingests project text artifacts, extracts signals, builds a timeline, surfaces root causes, scores severity, and produces an actionable report—fully auditable and role-protected.

## Architecture at a Glance
- **Frontend (Next.js 14, Tailwind, Shadcn, Recharts, Framer Motion):** Auth, dashboards, timelines, gauges, exports, admin views.
- **Backend (Express, Prisma/PostgreSQL, JWT, RBAC):** Project/file CRUD, analysis orchestration, AI call logging, admin analytics.
- **AI Layer (OpenAI gpt-4o-mini + heuristic scoring):** Prompt-chained steps for signals → categories → timeline → root causes → score → report; demo fallback for resilience.

## Demo Mode (DEMO_AI_FALLBACK)
- If OpenAI is unreachable (401/404/429/network), the pipeline auto-falls back to **realistic mocked outputs** (signals, categories, timeline, root causes, failure score, executive insight, markdown report).
- Status remains **completed** so UI charts/gauges render normally.
- Flag: `DEMO_AI_MODE` noted internally in the saved analysis report.

## Screenshots (placeholders)
- Dashboard: `/screenshots/dashboard.png`
- Project Analysis: `/screenshots/analysis.png`
- Admin Panel: `/screenshots/admin.png`

## 🎯 Features

- **Authentication**: JWT-based user authentication with role-based access (User, Admin)
- **Project Management**: Create projects, upload metadata, and multiple text files
- **AI Analysis Pipeline**: 6-step analysis workflow:
  1. **Signal Extraction**: Extract warning signals from logs & notes
  2. **Categorization**: Classify issues into Technical, Process, Communication, Management, Resource
  3. **Timeline Reconstruction**: Build chronological failure timeline
  4. **Root Cause Analysis**: Identify top 3 root causes with explanations
  5. **Failure Score**: Calculate severity score (0-100) using heuristics
  6. **AI Report**: Generate comprehensive post-mortem report
- **Dashboard**: Visualize failure scores, timelines, category breakdowns
- **Admin Panel**: View all projects, usage analytics, AI call logs

## 🛠️ Tech Stack

### Frontend
- Next.js 14 (App Router)
- TypeScript
- Tailwind CSS
- Shadcn UI
- Framer Motion
- Recharts

### Backend
- Node.js + Express
- PostgreSQL + Prisma ORM
- JWT Authentication
- OpenAI API

## 📋 Prerequisites

- Node.js 18+ and npm
- PostgreSQL database
- OpenAI API key

## 🚀 Setup Instructions

### 1. Clone and Install Dependencies

```bash
# Install root dependencies
npm install

# Install backend dependencies
cd backend
npm install

# Install frontend dependencies
cd ../frontend
npm install
```

### 2. Database Setup

1. Create a PostgreSQL database:
```sql
CREATE DATABASE digitalautopsy;
```

2. Configure database connection in `backend/.env`:
```env
DATABASE_URL="postgresql://user:password@localhost:5432/digitalautopsy?schema=public"
```

3. Run Prisma migrations:
```bash
cd backend
npx prisma migrate dev
```

### 3. Environment Variables

Create `backend/.env` file:

```env
# Database
DATABASE_URL="postgresql://user:password@localhost:5432/digitalautopsy?schema=public"

# JWT
JWT_SECRET="your-super-secret-jwt-key-change-this-in-production"
JWT_EXPIRES_IN="7d"

# OpenAI API
OPENAI_API_KEY="sk-your-openai-api-key"

# Server
PORT=5000
NODE_ENV=development

# CORS
FRONTEND_URL="http://localhost:3000"
```

Create `frontend/.env.local` file:

```env
NEXT_PUBLIC_API_URL=http://localhost:5000/api
```

### 4. Run the Application

#### Option 1: Run Both Servers Separately

Terminal 1 (Backend):
```bash
cd backend
npm run dev
```

Terminal 2 (Frontend):
```bash
cd frontend
npm run dev
```

#### Option 2: Run Both with Concurrently (from root)

```bash
npm run dev
```

### 5. Access the Application

- Frontend: http://localhost:3000
- Backend API: http://localhost:5000

## 📁 Project Structure

```
digitalautopsy-ai/
├── backend/
│   ├── middleware/
│   │   └── auth.js          # JWT authentication middleware
│   ├── routes/
│   │   ├── auth.js          # Authentication routes
│   │   ├── projects.js      # Project CRUD routes
│   │   ├── analysis.js      # Analysis routes
│   │   └── admin.js         # Admin routes
│   ├── services/
│   │   └── aiService.js     # AI analysis pipeline
│   ├── prisma/
│   │   └── schema.prisma    # Database schema
│   └── server.js            # Express server
├── frontend/
│   ├── app/                 # Next.js App Router pages
│   │   ├── dashboard/       # Dashboard pages
│   │   ├── admin/           # Admin panel
│   │   ├── login/           # Auth pages
│   │   └── register/
│   ├── components/          # React components
│   │   ├── ui/              # Shadcn UI components
│   │   ├── FailureScoreGauge.tsx
│   │   ├── TimelineChart.tsx
│   │   └── CategoryChart.tsx
│   └── lib/                 # Utilities & API client
└── README.md
```

## 🔐 Default Admin User

To create an admin user, you can either:

1. **Via Prisma Studio**:
```bash
cd backend
npx prisma studio
```
Then manually set a user's role to `ADMIN`.

2. **Via Database**:
```sql
UPDATE "User" SET role = 'ADMIN' WHERE email = 'your-email@example.com';
```

## 📊 Usage

1. **Register/Login**: Create an account or sign in
2. **Create Project**: Add project metadata (name, description, tech stack, timeline)
3. **Upload Files**: Upload text files containing:
   - Error logs
   - Git commit messages
   - Meeting notes
   - Retrospective notes
4. **Start Analysis**: Click "Start Analysis" to run the AI pipeline
5. **View Results**: Explore failure score, timeline, root causes, and AI report

## 🎨 UI Theme

- **Background**: Matte black (#000000)
- **Accents**: Gold gradients (#FFD700)
- **Style**: Glassmorphism with smooth animations
- **Charts**: Animated visualizations with Recharts

## 🔧 API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login
- `GET /api/auth/me` - Get current user

### Projects
- `GET /api/projects` - List user's projects
- `POST /api/projects` - Create project
- `GET /api/projects/:id` - Get project details
- `PUT /api/projects/:id` - Update project
- `DELETE /api/projects/:id` - Delete project
- `POST /api/projects/:id/files` - Upload files

### Analysis
- `POST /api/analysis/:projectId/start` - Start analysis
- `GET /api/analysis/:projectId` - Get analysis results

### Admin
- `GET /api/admin/projects` - All projects
- `GET /api/admin/users` - All users
- `GET /api/admin/analytics` - Usage analytics
- `GET /api/admin/ai-logs` - AI call logs

## 🚨 Important Notes

- **No Predictive AI**: This system analyzes past data only, no predictions
- **Explainable Analysis**: All insights are based on LLM reasoning + heuristics
- **No ML Training**: Uses prompt engineering, not machine learning models
- **Production Ready**: Includes error handling, validation, and security best practices

## 🐛 Troubleshooting

### Database Connection Issues
- Verify PostgreSQL is running
- Check DATABASE_URL in `.env`
- Ensure database exists

### OpenAI API Errors
- Verify API key is valid
- Check API quota/limits
- Review error logs in admin panel

### CORS Issues
- Ensure FRONTEND_URL matches your frontend URL
- Check backend CORS configuration

## 📝 License

This project is built for demonstration purposes.

## 🤝 Contributing

This is a production-ready interview project. Feel free to extend and improve!

---

**Built with ❤️ for comprehensive project failure analysis**

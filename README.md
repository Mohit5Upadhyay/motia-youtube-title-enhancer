# 🎬 motia-youtube-title-enhancer

> AI-powered YouTube title optimization using event-driven workflow automation

[![Motia](https://img.shields.io/badge/Built%20with-Motia-blue)](https://motia.dev)
[![TypeScript](https://img.shields.io/badge/Language-TypeScript-blue)](https://www.typescriptlang.org/)

## What it does

Submit a YouTube channel name and email → Get AI-optimized video titles via email

## Installation

```bash
npx motia@latest create
```

## Environment Variables

```env
YOUTUBE_API_KEY=your_youtube_api_key
OPENAI_API_KEY=your_gemini_api_key  
RESEND_API_KEY=your_resend_api_key
RESEND_FROM_EMAIL=noreply@yourdomain.com
```

## API Usage

**POST** `/submit`
```json
{
  "channel": "@channelname",
  "email": "user@example.com"
}
```

**Response:**
```json
{
  "success": true,
  "jobId": "job-123456789",
  "message": "Processing started..."
}
```

## Workflow

```
Submit → Resolve Channel → Fetch Videos → Generate AI Titles → Send Email
```

1. **Submit**: Accept channel name & email
2. **Resolve**: Get YouTube channel ID 
3. **Fetch**: Get latest 2 videos
4. **Generate**: Create optimized titles with Gemini AI
5. **Email**: Send comparison report

## Tech Stack

- **Framework**: Motia (event-driven)
- **Language**: TypeScript
- **APIs**: YouTube Data API, Google Gemini / OpenAI, Resend

## Commands

```bash
npm run dev          # Development server
npm run build        # Production build
```

## Error Handling

Failed workflows automatically send error notification emails to users.

---

Built with [Motia](https://motia.dev) framework
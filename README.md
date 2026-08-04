# ANNT — Advanced All in One Tool

[![Tauri v2](https://img.shields.io/badge/Tauri-v2.11.2-blue?logo=tauri)](https://tauri.app/)
[![Rust](https://img.shields.io/badge/Rust-1.88%2B-orange?logo=rust)](https://www.rust-lang.org/)
[![React](https://img.shields.io/badge/React-19-61dafb?logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178c6?logo=typescript)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-6.0-646cff?logo=vite)](https://vitejs.dev/)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![Platform](https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux%20%7C%20Android-lightgrey)](https://tauri.app/)

> **ANNT (Advanced All in One Tool)** is a next-generation, cross-platform IDE, AI-driven productivity suite, multi-model LLM studio, media hub, and developer workbench powered by **Tauri v2**, **Rust**, **React 19**, **Monaco Editor**, and **LangChain/LangGraph**.

---

## 📋 Table of Contents

- [Overview](#-overview)
- [Key Features & Capabilities](#-key-features--capabilities)
  - [🤖 Multi-Model AI Studio & LLM Ecosystem](#-multi-model-ai-studio--llm-ecosystem)
  - [📄 RAG & Document Intelligence](#-rag--document-intelligence)
  - [💻 Code Editor & Live Coding Workspace](#-code-editor--live-coding-workspace)
  - [📊 Document & Office Suite Generators](#-document--office-suite-generators)
  - [🐙 Version Control & GitHub Suite](#-version-control--github-suite)
  - [🎥 Media Studio & Downloader](#-media-studio--downloader)
  - [⚡ Security, Porting & Analytics](#-security-porting--analytics)
- [Architecture & Tech Stack](#-architecture--tech-stack)
- [Directory Structure](#-directory-structure)
- [Installation & Setup Guide](#-installation--setup-guide)
  - [Prerequisites](#1-prerequisites)
  - [Clone & Install Dependencies](#2-clone--install-dependencies)
  - [Running in Development Mode](#3-running-in-development-mode)
  - [Building for Production](#4-building-for-production)
  - [Android Build Instructions](#5-android-build-instructions)
- [How to Push to GitHub (Step-by-Step)](#-how-to-push-to-github-step-by-step)
- [Configuration & Environment Variables](#-configuration--environment-variables)
- [License & Authors](#-license--authors)

---

## 🚀 Overview

**ANNT** fuses modern software engineering tools with cutting-edge Artificial Intelligence capabilities into a unified desktop and mobile application. Built on top of Tauri v2 and Rust, ANNT delivers ultra-fast native performance, low memory footprint, strict security boundaries, and full offline-first capabilities alongside cloud API integrations.

Whether you are editing code, training/chatting with local AI models (via Ollama), generating office documents (PowerPoint, Word, Excel, Resumes), managing Git repositories, auditing code security, downloading videos, or utilizing RAG on local documents, ANNT provides a seamlessly integrated environment.

---

## 🌟 Key Features & Capabilities

### 🤖 Multi-Model AI Studio & LLM Ecosystem
- **Multi-Provider AI Engine**: Native support for **Google Gemini**, **OpenAI (GPT-4o)**, **Mistral AI**, and local offline **Ollama** models.
- **LangChain & LangGraph Orchestration**: Sophisticated agentic workflows, multi-step reasoning chains, stateful memory graphs, and structured JSON output generation.
- **Embedded LLM Proxy Server**: Built-in Axum & Tokio web server (`proxy_commands.rs`) with CORS support, streaming responses, and proxy request routing.
- **Persistent Agent Memory**: Stateful conversation memory across sessions with local storage persistence.
- **Islamic AI Assistant**: Specialized knowledge base and guidance system integrated into the AI suite.

### 📄 RAG & Document Intelligence
- **Retrieval-Augmented Generation (RAG)**: Ingest, vector index, and query local documents (PDF, TXT, Markdown, Code) directly within the IDE.
- **PDF Processing**: Native PDF rendering and text extraction via `pdfjs-dist`.
- **LaTeX & KaTeX Support**: Mathematical formula rendering powered by `katex`, `remark-math`, and `rehype-katex`.

### 💻 Code Editor & Live Coding Workspace
- **Monaco Editor Core**: Powered by `@monaco-editor/react`, providing VS Code-grade syntax highlighting, code completion, minimap, multi-cursor editing, and customizable themes.
- **Live Coding Environment**: Real-time evaluation, interactive playground, and live preview panels.
- **Multi-Pane Layout System**: Dynamic, resizable panes powered by `react-resizable-panels` and drag-and-drop file organization with `@dnd-kit`.
- **System Terminal & Shell Integration**: Direct execution of system shell commands securely routed through Tauri's Rust shell plugin (`tauri-plugin-shell`).

### 📊 Document & Office Suite Generators
- **PPT Maker**: Generate styled Microsoft PowerPoint (`.pptx`) presentations on the fly using `pptxgenjs`.
- **Sheet Maker**: Interactive spreadsheets, CSV handling, and Excel generation backed by `sheet_commands.rs`.
- **Word Document Manager**: Native `.docx` document builder and formatter powered by `word_commands.rs`.
- **Resume Forger**: Professional AI-driven resume editor, formatting templates, and export tools (`resume_commands.rs`).

### 🐙 Version Control & GitHub Suite
- **Native Git Integration**: Deep integration with native `git2` Rust crate and `simple-git`.
- **Repository Management**: Clone, initialize, view status, stage, commit, create/checkout branches, push to remotes, and pull updates directly inside ANNT.

### 🎥 Media Studio & Downloader
- **YouTube Recommender & Downloader**: High-speed video/audio downloading bundled with native `yt-dlp` executable integration (`ytdlp_commands.rs`).
- **Video Studio**: Media player and timeline/clip tools.
- **Speech & Audio**: Voice AI, speech recognition, and text-to-speech integration.

### ⚡ Security, Porting & Analytics
- **Code Security Audit**: Automated vulnerability scanner and code quality checker (`security`).
- **Automated Code Porting**: Tools to translate and port code between languages and frameworks (`porting`).
- **CI/CD Pipeline Manager**: Visual pipeline tracking and continuous integration status (`cicd`).
- **Analytics Dashboard**: Interactive charts, resource monitors, and telemetry visualization powered by `recharts`.

---

## 🏗️ Architecture & Tech Stack

```mermaid
graph TD
    User([User Interface]) --> Frontend[React 19 + TypeScript + Vite 6]
    Frontend --> Monaco[Monaco Editor]
    Frontend --> AIStore[Zustand Stores]
    Frontend --> TauriAPI[@tauri-apps/api v2]
    
    TauriAPI --> RustBackend[Tauri v2 Rust Core]
    RustBackend --> AxumProxy[Axum HTTP Proxy / Streaming]
    RustBackend --> GitEngine[Git2 Crate]
    RustBackend --> ShellFS[Native FS & Shell Commands]
    RustBackend --> YtDlpBin[Bundled yt-dlp Executable]
    
    AIStore --> RemoteLLM[Cloud APIs: Gemini / OpenAI / Mistral]
    AIStore --> LocalLLM[Ollama Local Engine]
```

### **Core Technologies**
| Component | Technology |
| :--- | :--- |
| **Desktop Framework** | [Tauri v2](https://tauri.app/) (Rust 1.88+) |
| **Frontend Framework** | [React 19](https://react.dev/) + [TypeScript 5.7](https://www.typescriptlang.org/) |
| **Build Tool & Bundler** | [Vite 6](https://vitejs.dev/) |
| **Code Editor** | [Monaco Editor](https://microsoft.github.io/monaco-editor/) |
| **State Management** | [Zustand 5](https://zustand-demo.pmnd.rs/) |
| **AI Framework** | [LangChain JS](https://js.langchain.com/) & [LangGraph](https://langchain-ai.github.io/langgraphjs/) |
| **Styling & UI** | Tailwind CSS + Framer Motion + Lucide Icons + Sonner |
| **Backend Services** | Tokio, Axum, Git2, Reqwest, Zip, Notify |

---

## 📁 Directory Structure

```
ANNT/
├── .cargo/                 # Cargo configuration
├── .gitignore              # Git ignore rules
├── AANT.bat                # Windows dev launch script
├── AANT_builder.bat        # Windows build launch script
├── package.json            # Node.js dependencies & scripts
├── tsconfig.json           # TypeScript configuration
├── vite.config.ts          # Vite frontend configuration
├── src-tauri/              # Tauri Rust Backend
│   ├── Cargo.toml          # Rust dependencies manifest
│   ├── tauri.conf.json     # Tauri app configuration & permissions
│   ├── capabilities/       # Tauri v2 security capabilities
│   └── src/
│       ├── main.rs         # Entry point
│       ├── lib.rs          # Main Tauri handler registration
│       ├── dev_commands.rs # Dev server management
│       ├── fs_commands.rs  # Filesystem operations
│       ├── git_commands.rs # Native Git integration
│       ├── proxy_commands.rs # Axum LLM proxy server
│       ├── resume_commands.rs
│       ├── sheet_commands.rs
│       ├── word_commands.rs
│       └── ytdlp_commands.rs
└── src/
    └── renderer/
        └── src/
            ├── App.tsx     # Main React application component
            ├── components/ # Shared UI components (layout, auth, common)
            ├── features/   # 25+ specialized functional modules
            │   ├── ai-chat/
            │   ├── editor/
            │   ├── git/
            │   ├── rag/
            │   ├── ppt-maker/
            │   ├── sheet-maker/
            │   ├── downloader/
            │   ├── security/
            │   ├── analytics/
            │   └── ...
            ├── stores/     # Zustand global stores (AI, Auth, Settings, UI)
            └── utils/      # Platform, toast, and helper utilities
```

---

## ⚙️ Installation & Setup Guide

### 1. Prerequisites

Ensure your development machine has the following installed:

- **Node.js**: v18.0.0 or higher (v20+ recommended) — [Download Node.js](https://nodejs.org/)
- **Rust**: Rustup & Cargo v1.88+ — [Install Rust](https://www.rust-lang.org/tools/install)
- **C++ Build Tools & Dependencies**:
  - **Windows**: [Visual Studio Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/) (select "Desktop development with C++").
  - **macOS**: Xcode Command Line Tools (`xcode-select --install`).
  - **Linux (Ubuntu/Debian)**:
    ```bash
    sudo apt update
    sudo apt install -y libwebkit2gtk-4.1-dev build-essential curl wget libssl-dev libgtk-3-dev libayatana-appindicator3-dev librsvg2-dev
    ```

---

### 2. Clone & Install Dependencies

```bash
# Clone the repository
git clone https://github.com/YOUR_USERNAME/ANNT.git

# Navigate into the project folder
cd ANNT

# Install Node.js dependencies
npm install
```

---

### 3. Running in Development Mode

To launch ANNT in desktop development mode (with Hot Module Replacement for React & Rust live compilation):

```bash
npm run dev
```

> **Windows Quick Start**: You can also double-click `AANT.bat` in the project root to start the dev environment.

If you only want to run the Vite web frontend:
```bash
npm run dev:vite
```

---

### 4. Building for Production

To compile the native standalone application bundle (Executable installer for Windows `.msi`/`.exe`, macOS `.dmg`/`.app`, or Linux `.AppImage`/`.deb`):

```bash
npm run build
```

> **Windows Quick Start**: You can also double-click `AANT_builder.bat` to build the release binary.

The compiled installers will be placed inside:
`src-tauri/target/release/bundle/`

---

### 5. Android Build Instructions

ANNT supports mobile execution on Android via Tauri Mobile:

```bash
# Initialize Android project configuration
npm run android:init

# Launch on Android Emulator or connected USB device
npm run android:dev

# Build release APK / AAB package
npm run android:build
```

---

## 📤 How to Push to GitHub (Step-by-Step)

Follow these steps to publish your ANNT project to a GitHub repository:

### Step 1: Initialize Git Local Repository (If not done)
Open your terminal in the `ANNT` root directory:
```bash
git init
```

### Step 2: Configure Git User Info
```bash
git config user.name "Your Name"
git config user.email "your.email@example.com"
```

### Step 3: Create a New Repository on GitHub
1. Go to [GitHub New Repository](https://github.com/new).
2. Name your repository `ANNT` (or your preferred name).
3. Keep it **Public** or **Private**.
4. **Do NOT** initialize with a `README.md`, `.gitignore`, or license (as we already have them).
5. Click **Create repository**.

### Step 4: Add Remote Origin
Copy your repository URL from GitHub and run:
```bash
git remote add origin https://github.com/YOUR_USERNAME/ANNT.git
```

If you prefer SSH:
```bash
git remote add origin git@github.com:YOUR_USERNAME/ANNT.git
```

### Step 5: Check Ignored Files & Stage Code
Check that node_modules, build outputs, and `.env` files are ignored:
```bash
git status
```

Stage all files:
```bash
git add .
```

### Step 6: Commit Changes
```bash
git commit -m "feat: initial commit for ANNT Advanced All in One Tool"
```

### Step 7: Rename Default Branch & Push
```bash
# Ensure branch name is main
git branch -M main

# Push code to GitHub
git push -u origin main
```

> 💡 **Tip for Authentication**: If prompted for credentials when pushing via HTTPS, use a **Personal Access Token (PAT)** generated from GitHub Settings -> Developer Settings -> Personal Access Tokens, or install the [GitHub CLI (`gh`)](https://cli.github.com/) and run `gh auth login`.

---

## 🔑 Configuration & Environment Variables

ANNT works in **Serverless Mode** out of the box (storing data locally). For full AI capabilities, configure your API keys in the app settings or via a `.env` file in the project root:

```env
# AI Service Provider Keys
VITE_GEMINI_API_KEY=your_google_gemini_api_key
VITE_OPENAI_API_KEY=your_openai_api_key
VITE_MISTRAL_API_KEY=your_mistral_api_key

# Local Ollama URL (Default: http://localhost:11434)
VITE_OLLAMA_HOST=http://localhost:11434
```

---

## 📜 License & Authors

- **Author**: Nexus Team / Sayed
- **Identifier**: `com.sayed2174.ide`
- **License**: Distributed under the [MIT License](LICENSE).

---

<p center="align">
  Crafted with ❤️ by Nexus Team using Tauri & React
</p>
